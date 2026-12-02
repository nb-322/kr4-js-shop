'use strict';

initCart();
initCatalog();
initModal();

// Популярные услуги на главной также берём из единого массива.
const popular =
  document.querySelector('.hero-section') &&
  document.querySelector('.service-card')?.closest('.row');
if (popular)
  popular.replaceChildren(
    ...products.slice(0, 3).map((product) => {
      const card = createProductCard(product);
      card.className = 'col-12 col-md-6 col-lg-4';
      return card;
    }),
  );
const notice = element('div', 'shop-notice');
notice.setAttribute('role', 'status');
notice.hidden = true;
document.body.append(notice);
let noticeTimer;
document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-add-cart]');
  if (!button) return;
  const product = findProduct(button.dataset.addCart);
  const added = Cart.add(button.dataset.addCart);
  notice.replaceChildren(
    element(
      'p',
      'mb-2',
      added
        ? `${product.title} — добавлено в заявку.${Cart.canPersist() ? '' : ' Хранилище недоступно: выбранное останется только на этой странице.'}`
        : 'Не удалось добавить услугу: проверьте наличие или лимит количества.',
    ),
  );
  const link = element('a', '', 'Перейти к корзине →');
  link.href = 'cart.html';
  const close = element('button', 'notice-close', '×');
  close.type = 'button';
  close.setAttribute('aria-label', 'Закрыть уведомление');
  close.addEventListener('click', () => {
    notice.hidden = true;
  });
  notice.append(link, close);
  notice.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    notice.hidden = true;
  }, 5000);
});
// При возврате назад из кеша браузера синхронизируем корзину с хранилищем.
window.addEventListener('pageshow', (event) => {
  if (event.persisted) location.reload();
});
