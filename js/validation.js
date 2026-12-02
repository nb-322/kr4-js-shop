'use strict';

function initValidation() {
    const form = document.querySelector('#order-form');
    if (!form) return;
    const success = document.querySelector('#success-message');
    const selection = form.querySelector('#order-product');
    const params = new URLSearchParams(location.search);
    if (selection) {
        for (const product of products) {
            const option = element('option', '', `${product.title} — ${money(product.price)}${product.isAvailable ? '' : ' (нет в наличии)'}`);
            option.value = product.id;
            option.disabled = !product.isAvailable;
            selection.append(option);
        }
        if (params.get('cart') === '1' && Cart.count() > 0) {
            const option = element('option', '', 'Все товары из корзины');
            option.value = 'cart';
            selection.append(option);
            selection.value = 'cart';
        } else if (findProduct(params.get('product'))?.isAvailable) selection.value = params.get('product');
        const summary = document.querySelector('#order-summary');
        const updateSummary = () => {
            summary.textContent = selection.value === 'cart'
                ? `В корзине ${Cart.count()} шт. К оплате: ${money(Cart.totals().total)}.` : '';
        };
        selection.addEventListener('change', updateSummary);
        document.addEventListener('cart:change', updateSummary);
        updateSummary();
    }
    const fields = [...form.elements].filter((field) => field.matches('input:not([type=hidden]), select, textarea') && field.willValidate);
    const errors = new Map();
    for (const field of fields) {
        const error = element('small', 'form-error');
        error.id = `${field.id}-error`;
        field.closest('.order-form__field').append(error);
        field.setAttribute('aria-describedby', [field.getAttribute('aria-describedby'), error.id].filter(Boolean).join(' '));
        errors.set(field, error);
    }
    const status = element('p', 'form-error');
    status.setAttribute('role', 'status');
    form.prepend(status);
    let attempted = false;
    let busy = false;
    function errorFor(field) {
        const value = field.value.trim();
        if (field.type === 'checkbox') return field.required && !field.checked ? 'Нужно согласие на обработку данных.' : '';
        if (field.required && !value) return 'Заполните это поле.';
        if (field.name === 'name' && value.length < 2) return 'Введите имя длиной от 2 символов.';
        if (field.type === 'email' && (field.validity.typeMismatch || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))) return 'Введите e-mail, например name@example.ru.';
        if (field.type === 'tel' && (!/^[+\d\s()\-]+$/.test(value) || !/^[78]\d{10}$/.test(value.replace(/\D/g, '')))) return 'Введите российский номер из 11 цифр, начиная с +7 или 8.';
        if (field === selection && value === 'cart' && Cart.count() === 0) return 'Корзина пуста. Выберите товар.';
        if (field === selection && value !== 'cart' && !findProduct(value)?.isAvailable) return 'Выберите товар в наличии.';
        if (field.validity.badInput || field.validity.rangeUnderflow || field.validity.rangeOverflow) return 'Проверьте значение поля.';
        return '';
    }
    function validate(field) {
        const message = errorFor(field);
        errors.get(field).textContent = message;
        field.setAttribute('aria-invalid', String(!!message));
        return !message;
    }
    form.addEventListener('input', (event) => {
        if (success) success.hidden = true;
        if (attempted && errors.has(event.target)) validate(event.target);
        status.textContent = '';
    });
    form.addEventListener('change', (event) => { if (attempted && errors.has(event.target)) validate(event.target); });
    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (busy) return;
        attempted = true;
        if (success) success.hidden = true;
        const invalid = fields.filter((field) => !validate(field));
        if (invalid.length) {
            status.textContent = `Исправьте ошибки в форме: ${invalid.length}.`;
            invalid[0].focus();
            return;
        }
        busy = true;
        const name = form.elements.name.value.trim();
        const isCart = selection?.value === 'cart';
        const product = findProduct(selection?.value || form.elements['selected-product']?.value);
        const details = isCart ? `Корзина: ${Cart.count()} шт., ${money(Cart.totals().total)}.` : product ? `${product.title}, ${money(product.price)}.` : '';
        const controls = [...form.elements];
        const disabled = controls.map((control) => control.disabled);
        controls.forEach((control) => { control.disabled = true; });
        form.setAttribute('aria-busy', 'true');
        status.textContent = 'Подготавливаем заявку…';
        // Имитация запроса: сервер в КР4 не используется, персональные данные не сохраняются.
        await new Promise((resolve) => setTimeout(resolve, 600));
        controls.forEach((control, index) => { control.disabled = disabled[index]; });
        form.removeAttribute('aria-busy');
        busy = false;
        form.reset();
        attempted = false;
        fields.forEach((field) => { field.removeAttribute('aria-invalid'); errors.get(field).textContent = ''; });
        status.textContent = '';
        if (isCart) Cart.clear();
        if (selection) selection.dispatchEvent(new Event('change'));
        const dialog = form.closest('dialog');
        if (dialog?.open) dialog.close();
        success.textContent = `${name}, заявка подготовлена. ${details} Это учебная имитация: данные не отправлены на сервер.`;
        success.hidden = false;
        success.tabIndex = -1;
        success.focus();
    });
}
