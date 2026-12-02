'use strict';

function initModal() {
    let dialog = document.querySelector('#order-dialog');
    // На внутренних страницах показываем краткое окно с переходом к форме.
    if (!dialog) {
        dialog = element('dialog', 'order-dialog');
        dialog.id = 'quick-dialog';
        dialog.setAttribute('aria-labelledby', 'quick-title');
        const title = element('h2', '', 'Быстрая заявка');
        title.id = 'quick-title';
        const description = element('p');
        description.id = 'quick-description';
        const link = element('a', 'button button--primary', 'Заполнить заявку');
        link.id = 'quick-link';
        const close = element('button', 'button button--secondary', 'Закрыть');
        close.type = 'button';
        close.dataset.closeDialog = '';
        dialog.append(title, description, link, close);
        document.body.append(dialog);
    }
    document.addEventListener('click', (event) => {
        const button = event.target.closest('[data-order]');
        if (button) {
            const product = findProduct(button.dataset.order);
            if (!product?.isAvailable) return;
            const input = dialog.querySelector('#selected-product');
            if (input) {
                input.value = product.id;
                dialog.querySelector('h2').textContent = `Заявка: ${product.title}`;
                const success = document.querySelector('#success-message');
                if (success) success.hidden = true;
            } else {
                dialog.querySelector('#quick-description').textContent = `${product.title} — ${money(product.price)}`;
                dialog.querySelector('#quick-link').href = `order.html?product=${product.id}`;
            }
            dialog.showModal();
        }
        if (event.target.closest('#close-order-dialog, [data-close-dialog]')) dialog.close();
    });
    dialog.addEventListener('click', (event) => { if (event.target === dialog) { const rect = dialog.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close(); } });
}
