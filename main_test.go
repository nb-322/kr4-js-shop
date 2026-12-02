package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
)

func validInput() OrderInput {
	return OrderInput{Agreement: true, Name: "Никита", Phone: "900 000-00-00", Email: "test@example.ru", Delivery: "Привезу сам", Items: []Item{{1, 2}}, Promo: "STUDENT10"}
}
func post(a *app, body string) *httptest.ResponseRecorder {
	req := httptest.NewRequest("POST", "http://localhost/api/orders", strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	a.handler().ServeHTTP(rec, req)
	return rec
}
func encoded(input OrderInput) string { data, _ := json.Marshal(input); return string(data) }
func TestCreateOrderPersistsServerEstimate(t *testing.T) {
	a, err := newApp(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	res := post(a, encoded(validInput()))
	if res.Code != 201 {
		t.Fatalf("%d %s", res.Code, res.Body)
	}
	var receipt Receipt
	if err = json.Unmarshal(res.Body.Bytes(), &receipt); err != nil {
		t.Fatal(err)
	}
	if receipt.Total != 6300 || receipt.Subtotal != 7000 || receipt.Discount != 700 || !receipt.Provisional || len(receipt.ID) != 32 {
		t.Fatalf("unexpected receipt: %+v", receipt)
	}
	bytes, err := os.ReadFile(filepath.Join(a.dataDir, receipt.ID+".json"))
	if err != nil {
		t.Fatal(err)
	}
	var saved Order
	if err = json.Unmarshal(bytes, &saved); err != nil {
		t.Fatal(err)
	}
	if saved.Customer.Phone != "+79000000000" || len(saved.Lines) != 1 || saved.Lines[0].Price != 3500 {
		t.Fatalf("bad persisted order: %+v", saved)
	}
	info, _ := os.Stat(filepath.Join(a.dataDir, receipt.ID+".json"))
	if info.Mode().Perm()&0077 != 0 {
		t.Fatal("order file must be private")
	}
	if strings.Contains(res.Body.String(), "test@example.ru") {
		t.Fatal("receipt should not echo private contact details")
	}
}
func TestRejectInvalidOrder(t *testing.T) {
	cases := map[string]func(*OrderInput){
		"consent":           func(i *OrderInput) { i.Agreement = false },
		"blank name":        func(i *OrderInput) { i.Name = "  " },
		"email":             func(i *OrderInput) { i.Email = "bad" },
		"phone letters":     func(i *OrderInput) { i.Phone = "abc9000000000" },
		"empty items":       func(i *OrderInput) { i.Items = nil },
		"unknown service":   func(i *OrderInput) { i.Items[0].ServiceID = 999 },
		"negative quantity": func(i *OrderInput) { i.Items[0].Quantity = -1 },
		"quantity limit":    func(i *OrderInput) { i.Items[0].Quantity = 100 },
		"duplicate":         func(i *OrderInput) { i.Items = append(i.Items, i.Items[0]) },
		"unknown promo":     func(i *OrderInput) { i.Promo = "FREE" },
		"long comment":      func(i *OrderInput) { i.Comment = strings.Repeat("x", 4001) },
		"delivery":          func(i *OrderInput) { i.Delivery = "other" },
	}
	for name, change := range cases {
		t.Run(name, func(t *testing.T) {
			a, _ := newApp(t.TempDir())
			input := validInput()
			change(&input)
			res := post(a, encoded(input))
			if res.Code != 422 {
				t.Fatalf("%d %s", res.Code, res.Body)
			}
			files, _ := os.ReadDir(a.dataDir)
			if len(files) != 0 {
				t.Fatal("invalid order was persisted")
			}
		})
	}
}
func TestJSONBoundaryAndOrigin(t *testing.T) {
	a, _ := newApp(t.TempDir())
	for _, body := range []string{`{`, encoded(validInput()) + ` {}`, strings.Replace(encoded(validInput()), `"agreement":true`, `"agreement":true,"total":1`, 1)} {
		if res := post(a, body); res.Code != 400 {
			t.Fatalf("unexpected code %d", res.Code)
		}
	}
	huge := validInput()
	huge.Comment = strings.Repeat("x", 40<<10)
	if res := post(a, encoded(huge)); res.Code != 413 {
		t.Fatalf("large request %d", res.Code)
	}
	req := httptest.NewRequest("POST", "http://localhost/api/orders", strings.NewReader(encoded(validInput())))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Origin", "https://other.example")
	rec := httptest.NewRecorder()
	a.handler().ServeHTTP(rec, req)
	if rec.Code != 403 {
		t.Fatalf("origin: %d", rec.Code)
	}
}
func TestFaceitEstimateAndNoStacking(t *testing.T) {
	a, _ := newApp(t.TempDir())
	input := validInput()
	input.Items = []Item{{7, 1}}
	input.Promo = ""
	input.FaceitDiscount = 20
	input.FaceitProfile = "https://www.faceit.com/en/players/test"
	_, sum, discount, err := a.validate(&input)
	if err != nil || sum != 4000 || discount != 800 {
		t.Fatalf("%d %d %v", sum, discount, err)
	}
	input.Promo = "STUDENT10"
	if _, _, _, err = a.validate(&input); err == nil {
		t.Fatal("stacked discounts accepted")
	}
	input.Promo = ""
	input.FaceitProfile = "https://faceit.com.evil.example/en/players/test"
	if _, _, _, err = a.validate(&input); err == nil {
		t.Fatal("foreign profile accepted")
	}
}
func TestStorageFailureDoesNotReturnSuccess(t *testing.T) {
	blocker := filepath.Join(t.TempDir(), "file")
	if err := os.WriteFile(blocker, []byte("x"), 0600); err != nil {
		t.Fatal(err)
	}
	a, _ := newApp(blocker)
	if res := post(a, encoded(validInput())); res.Code != 500 {
		t.Fatalf("failed save returned %d", res.Code)
	}
}
func TestPublicRoutesDoNotExposePrivateFiles(t *testing.T) {
	a, _ := newApp(t.TempDir())
	for _, url := range []string{"/", "/catalog.html", "/js/api.js", "/api/health", "/api/services"} {
		rec := httptest.NewRecorder()
		a.handler().ServeHTTP(rec, httptest.NewRequest("GET", url, nil))
		if rec.Code != 200 {
			t.Fatalf("%s: %d", url, rec.Code)
		}
	}
	for _, url := range []string{"/.git/config", "/main.go", "/data/orders/test.json", "/js/", "/api/orders"} {
		rec := httptest.NewRecorder()
		a.handler().ServeHTTP(rec, httptest.NewRequest("GET", url, nil))
		if rec.Code != 404 && rec.Code != 405 {
			t.Fatalf("private %s: %d", url, rec.Code)
		}
	}
}
func TestConcurrentOrders(t *testing.T) {
	a, _ := newApp(t.TempDir())
	var wg sync.WaitGroup
	failures := make(chan string, 20)
	for i := 0; i < 20; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			res := post(a, encoded(validInput()))
			if res.Code != http.StatusCreated {
				failures <- fmt.Sprintf("%d", res.Code)
			}
		}()
	}
	wg.Wait()
	close(failures)
	for failure := range failures {
		t.Error(failure)
	}
	files, _ := os.ReadDir(a.dataDir)
	if len(files) != 20 {
		t.Fatalf("saved %d orders", len(files))
	}
	for _, file := range files {
		var order Order
		bytes, _ := os.ReadFile(filepath.Join(a.dataDir, file.Name()))
		if err := json.Unmarshal(bytes, &order); err != nil {
			t.Fatal(err)
		}
	}
}
