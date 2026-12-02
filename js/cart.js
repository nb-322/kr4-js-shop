'use strict';

const Cart = (() => {
    const key = 'shopproject-kr4-cart';
    let items = [];
    let promo = '';
    let persistenceAvailable = true;
    try {
        const saved = JSON.parse(localStorage.getItem(key));
        if (saved && Array.isArray(saved.items)) {
            // Содержимое localStorage тоже недоверенное: проверяем типы, наличие и лимиты.
            const seen = new Set();
            items = saved.items.filter((item) => {
                if (!item || !Number.isInteger(item.id) || !findProduct(item.id)?.isAvailable ||
                    !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99 || seen.has(item.id)) return false;
                seen.add(item.id);
                return true;
            }).map(({ id, quantity }) => ({ id, quantity }));
            promo = saved.promo === 'STUDENT10' ? saved.promo : '';
        }
    } catch { persistenceAvailable = false; }

    function totals() {
        const subtotal = items.reduce((sum, item) => sum + findProduct(item.id).price * item.quantity, 0);
        const discount = promo === 'STUDENT10' ? Math.round(subtotal * 0.1) : 0;
        return { subtotal, discount, total: subtotal - discount };
    }
    function update() {
        try { localStorage.setItem(key, JSON.stringify({ items, promo })); persistenceAvailable = true; }
        catch { persistenceAvailable = false; }
        document.dispatchEvent(new CustomEvent('cart:change'));
    }
    return {
        getItems: () => items.map((item) => ({ ...item })),
        totals,
        getPromo: () => promo,
        canPersist: () => persistenceAvailable,
        count: () => items.reduce((sum, item) => sum + item.quantity, 0),
        add(id) {
            const product = findProduct(id);
            if (!product?.isAvailable) return false;
            const item = items.find((entry) => entry.id === product.id);
            if (item?.quantity === 99) return false;
            if (item) item.quantity += 1;
            else items.push({ id: product.id, quantity: 1 });
            update();
            return true;
        },
        change(id, delta) {
            const item = items.find((entry) => entry.id === Number(id));
            if (!item) return;
            item.quantity = Math.min(99, item.quantity + delta);
            items = items.filter((entry) => entry.quantity > 0);
            update();
        },
        remove(id) { items = items.filter((item) => item.id !== Number(id)); update(); },
        clear() { items = []; promo = ''; update(); },
        setPromo(value) { promo = value.trim().toUpperCase() === 'STUDENT10' ? 'STUDENT10' : ''; update(); return !!promo; }
    };
})();

function initCart() {
    const container = document.querySelector('#cart-items');
    function render() {
        document.querySelectorAll('[data-cart-count]').forEach((counter) => { counter.textContent = Cart.count(); });
        if (!container) return;
        const items = Cart.getItems();
        document.querySelector('#cart-empty').hidden = items.length > 0;
        document.querySelector('#cart-summary').hidden = items.length === 0;
        container.replaceChildren();
        for (const item of items) {
            const product = findProduct(item.id);
            const row = element('article', 'cart-row');
            row.append(element('h2', '', product.title), element('p', '', `${money(product.price)} × ${item.quantity} = ${money(product.price * item.quantity)}`));
            const actions = element('div', 'cart-actions');
            for (const [label, action, accessible] of [['−', 'decrease', 'Уменьшить количество'], ['+', 'increase', 'Увеличить количество'], ['Удалить', 'remove', 'Удалить']]) {
                const button = element('button', 'button button--secondary', label);
                button.type = 'button';
                button.dataset.action = action;
                button.dataset.id = item.id;
                button.setAttribute('aria-label', `${accessible}: ${product.title}`);
                button.disabled = action === 'increase' && item.quantity === 99;
                actions.append(button);
            }
            row.append(actions);
            container.append(row);
        }
        const totals = Cart.totals();
        document.querySelector('#cart-subtotal').textContent = `Товары: ${money(totals.subtotal)}`;
        document.querySelector('#cart-discount').textContent = `Скидка: ${money(totals.discount)}`;
        document.querySelector('#cart-total').textContent = `Итого: ${money(totals.total)}`;
    }
    render();
    document.addEventListener('cart:change', render);
    if (!container) return;
    // Делегирование событий: один обработчик обслуживает все строки корзины.
    container.addEventListener('click', (event) => {
        const button = event.target.closest('button[data-action]');
        if (!button) return;
        if (button.dataset.action === 'remove') Cart.remove(button.dataset.id);
        else Cart.change(button.dataset.id, button.dataset.action === 'increase' ? 1 : -1);
        // Восстанавливаем фокус после перерисовки строки.
        const target = container.querySelector(`[data-id="${Number(button.dataset.id)}"][data-action="${button.dataset.action}"]`);
        (target || container.querySelector('button') || document.querySelector('#cart-empty a')).focus();
    });
    document.querySelector('#clear-cart').addEventListener('click', () => { Cart.clear(); document.querySelector('#cart-empty a').focus(); });
    const promoInput = document.querySelector('#promo-code');
    promoInput.value = Cart.getPromo();
    document.querySelector('#promo-form').addEventListener('submit', (event) => {
        event.preventDefault();
        document.querySelector('#promo-status').textContent = Cart.setPromo(promoInput.value)
            ? 'Применена скидка 10%.' : 'Промокод не найден. Попробуйте STUDENT10. Скидка снята.';
    });
}
