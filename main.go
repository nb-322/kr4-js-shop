package main

import (
	"context"
	"crypto/rand"
	"embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"io/fs"
	"log"
	"mime"
	"net/http"
	"net/mail"
	"net/url"
	"os"
	"os/signal"
	"path"
	"path/filepath"
	"regexp"
	"strings"
	"syscall"
	"time"
	"unicode/utf8"
)

// В бинарник попадают только публичные ресурсы; .git, код сервера и заявки не раздаются.
//
//go:embed *.html css/*.css js/*.js images/*.svg vendor/bootstrap/css/*.css vendor/bootstrap/js/*.js services.json
var public embed.FS

type Service struct {
	ID          int    `json:"id"`
	Slug        string `json:"slug"`
	Title       string `json:"title"`
	Category    string `json:"category"`
	Price       int    `json:"price"`
	IsAvailable bool   `json:"isAvailable"`
	Description string `json:"description"`
	Badge       string `json:"badge"`
	Image       string `json:"image"`
}
type Item struct {
	ServiceID int `json:"serviceId"`
	Quantity  int `json:"quantity"`
}
type OrderInput struct {
	Agreement      bool   `json:"agreement"`
	Name           string `json:"name"`
	Phone          string `json:"phone"`
	Email          string `json:"email"`
	Device         string `json:"device"`
	Delivery       string `json:"delivery"`
	Comment        string `json:"comment"`
	Items          []Item `json:"items"`
	Promo          string `json:"promo"`
	FaceitDiscount int    `json:"faceitDiscount"`
	FaceitProfile  string `json:"faceitProfile"`
}
type Receipt struct {
	ID          string    `json:"id"`
	CreatedAt   time.Time `json:"createdAt"`
	Subtotal    int       `json:"subtotal"`
	Discount    int       `json:"discount"`
	Total       int       `json:"total"`
	Status      string    `json:"status"`
	Provisional bool      `json:"provisional"`
}
type OrderLine struct {
	ServiceID int    `json:"serviceId"`
	Title     string `json:"title"`
	Price     int    `json:"price"`
	Quantity  int    `json:"quantity"`
}
type Order struct {
	Receipt
	Customer OrderInput  `json:"customer"`
	Lines    []OrderLine `json:"lines"`
}
type app struct {
	services []Service
	byID     map[int]Service
	dataDir  string
}

func newApp(dataDir string) (*app, error) {
	data, err := public.ReadFile("services.json")
	if err != nil {
		return nil, err
	}
	a := &app{dataDir: dataDir, byID: make(map[int]Service)}
	if err = json.Unmarshal(data, &a.services); err != nil {
		return nil, err
	}
	for _, s := range a.services {
		if s.ID <= 0 || s.Price < 0 || a.byID[s.ID].ID != 0 {
			return nil, errors.New("invalid service catalog")
		}
		a.byID[s.ID] = s
	}
	return a, nil
}
func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}
func fail(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"error": message})
}

var phonePattern = regexp.MustCompile(`^[+0-9 ()-]+$`)
var profilePath = regexp.MustCompile(`^/(?:[a-z]{2}/)?players/[^/]+/?$`)

// Итоги считаются по серверным ценам. Клиент передаёт только id и количество.
func (a *app) validate(input *OrderInput) ([]OrderLine, int, int, error) {
	if !input.Agreement {
		return nil, 0, 0, errors.New("Нужно согласие на обработку данных.")
	}
	input.Name = strings.TrimSpace(input.Name)
	input.Email = strings.TrimSpace(input.Email)
	input.Phone = strings.TrimSpace(input.Phone)
	input.Promo = strings.ToUpper(strings.TrimSpace(input.Promo))
	if n := utf8.RuneCountInString(input.Name); n < 2 || n > 100 {
		return nil, 0, 0, errors.New("Имя должно содержать от 2 до 100 символов.")
	}
	address, err := mail.ParseAddress(input.Email)
	if err != nil || address.Address != input.Email || len(input.Email) > 254 || !strings.Contains(strings.SplitN(input.Email, "@", 2)[1], ".") {
		return nil, 0, 0, errors.New("Введите корректный e-mail.")
	}
	digits := strings.Map(func(r rune) rune {
		if r >= '0' && r <= '9' {
			return r
		}
		return -1
	}, input.Phone)
	if len(input.Phone) > 30 || !phonePattern.MatchString(input.Phone) || !(len(digits) == 10 || (len(digits) == 11 && (digits[0] == '7' || digits[0] == '8'))) {
		return nil, 0, 0, errors.New("Введите российский номер телефона.")
	}
	if len(digits) == 10 {
		digits = "7" + digits
	} else {
		digits = "7" + digits[1:]
	}
	input.Phone = "+" + digits
	if utf8.RuneCountInString(input.Device) > 200 || utf8.RuneCountInString(input.Comment) > 4000 {
		return nil, 0, 0, errors.New("Слишком длинное описание устройства или задачи.")
	}
	if input.Delivery != "Привезу сам" && input.Delivery != "Вызвать курьера" && input.Delivery != "Выезд мастера" {
		return nil, 0, 0, errors.New("Выберите способ передачи техники.")
	}
	if len(input.Items) < 1 || len(input.Items) > len(a.services) {
		return nil, 0, 0, errors.New("Выберите от 1 до 11 услуг.")
	}
	lines := make([]OrderLine, 0, len(input.Items))
	seen := map[int]bool{}
	subtotal := 0
	for _, item := range input.Items {
		service, ok := a.byID[item.ServiceID]
		if !ok || !service.IsAvailable || item.Quantity < 1 || item.Quantity > 99 || seen[item.ServiceID] {
			return nil, 0, 0, errors.New("Некорректная услуга или количество.")
		}
		seen[item.ServiceID] = true
		lines = append(lines, OrderLine{service.ID, service.Title, service.Price, item.Quantity})
		subtotal += service.Price * item.Quantity
	}
	if input.Promo != "" && input.Promo != "STUDENT10" {
		return nil, 0, 0, errors.New("Промокод не найден.")
	}
	percent := 0
	if input.Promo == "STUDENT10" {
		percent = 10
	}
	if input.FaceitDiscount != 0 {
		d := input.FaceitDiscount
		if input.Promo != "" || len(lines) != 1 || a.byID[lines[0].ServiceID].Slug != "esports" || lines[0].Quantity != 1 || (d != 5 && d != 10 && d != 15 && d != 20) {
			return nil, 0, 0, errors.New("Скидки FACEIT и промокод не суммируются; FACEIT действует на одиночный апгрейд ПК.")
		}
		profile, err := url.Parse(input.FaceitProfile)
		if err != nil || (profile.Scheme != "https" && profile.Scheme != "http") || (profile.Host != "faceit.com" && profile.Host != "www.faceit.com") || profile.User != nil || !profilePath.MatchString(profile.Path) {
			return nil, 0, 0, errors.New("Укажите профиль игрока FACEIT.")
		}
		percent = d // Уровень пока заявлен пользователем; скидка и цена предварительные.
	}
	return lines, subtotal, (subtotal*percent + 50) / 100, nil
}
func (a *app) save(order Order) error {
	if err := os.MkdirAll(a.dataDir, 0700); err != nil {
		return err
	}
	file, err := os.CreateTemp(a.dataDir, ".order-*.tmp")
	if err != nil {
		return err
	}
	defer os.Remove(file.Name())
	if err = json.NewEncoder(file).Encode(order); err != nil {
		file.Close()
		return err
	}
	if err = file.Sync(); err != nil {
		file.Close()
		return err
	}
	if err = file.Close(); err != nil {
		return err
	}
	return os.Rename(file.Name(), filepath.Join(a.dataDir, order.ID+".json"))
}
func (a *app) createOrder(w http.ResponseWriter, r *http.Request) {
	if origin := r.Header.Get("Origin"); origin != "" {
		u, err := url.Parse(origin)
		scheme := "http"
		if r.TLS != nil {
			scheme = "https"
		}
		if err != nil || u.Host != r.Host || u.Scheme != scheme {
			fail(w, 403, "Заявка должна отправляться с этого сайта.")
			return
		}
	}
	kind, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if kind != "application/json" {
		fail(w, 415, "Ожидается application/json.")
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, 32<<10)
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	var input OrderInput
	if err := decoder.Decode(&input); err != nil {
		var limit *http.MaxBytesError
		if errors.As(err, &limit) {
			fail(w, 413, "Заявка слишком большая.")
		} else {
			fail(w, 400, "Некорректный JSON или неизвестные поля.")
		}
		return
	}
	if err := decoder.Decode(new(any)); err != io.EOF {
		fail(w, 400, "Ожидается один JSON-объект.")
		return
	}
	lines, subtotal, discount, err := a.validate(&input)
	if err != nil {
		fail(w, 422, err.Error())
		return
	}
	random := make([]byte, 16)
	if _, err = rand.Read(random); err != nil {
		fail(w, 500, "Не удалось создать заявку.")
		return
	}
	receipt := Receipt{hex.EncodeToString(random), time.Now().UTC(), subtotal, discount, subtotal - discount, "received", true}
	if err = a.save(Order{receipt, input, lines}); err != nil {
		log.Printf("order storage failed: %v", err)
		fail(w, 500, "Не удалось сохранить заявку. Попробуйте ещё раз.")
		return
	}
	writeJSON(w, 201, receipt)
}
func (a *app) handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, 200, map[string]string{"status": "ok", "service": "mr-cyborg"})
	})
	mux.HandleFunc("GET /api/services", func(w http.ResponseWriter, r *http.Request) { writeJSON(w, 200, a.services) })
	mux.HandleFunc("POST /api/orders", a.createOrder)
	mux.HandleFunc("/api/", func(w http.ResponseWriter, r *http.Request) { fail(w, 404, "API-маршрут не найден.") })
	static := http.FileServer(http.FS(public))
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			w.Header().Set("Allow", "GET, HEAD")
			http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
			return
		}
		name := strings.TrimPrefix(path.Clean(r.URL.Path), "/")
		if name == "" || name == "." {
			name = "index.html"
		}
		info, err := fs.Stat(public, name)
		if err != nil || info.IsDir() {
			http.NotFound(w, r)
			return
		}
		static.ServeHTTP(w, r)
	})
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "same-origin")
		mux.ServeHTTP(w, r)
	})
}
func main() {
	addr := flag.String("addr", "127.0.0.1:8080", "HTTP address")
	dataDir := flag.String("data", "data/orders", "private directory for orders")
	flag.Parse()
	a, err := newApp(*dataDir)
	if err != nil {
		log.Fatal(err)
	}
	server := &http.Server{Addr: *addr, Handler: a.handler(), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 10 * time.Second, WriteTimeout: 15 * time.Second, IdleTimeout: 60 * time.Second}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	go func() {
		<-ctx.Done()
		shutdown, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_ = server.Shutdown(shutdown)
	}()
	fmt.Printf("MR CYBORG: http://%s\n", *addr)
	if err = server.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}
}
