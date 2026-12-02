'use strict';

function initProduct() {
  const section = document.querySelector('.product');
  if (!section) return;
  const requested = new URLSearchParams(location.search).get('id');
  const product = findProduct(requested === null ? 1 : requested);
  if (!product) {
    section.replaceChildren(
      element('h1', '', 'Товар не найден'),
      element('p', '', 'Вернитесь в каталог и выберите товар.'),
    );
    const link = element('a', 'button button--primary', 'Открыть каталог');
    link.href = 'catalog.html';
    section.append(link);
    document.querySelector('.product-specs').hidden = true;
    return;
  }
  document.title = `${product.title} — ShopProject`;
  document.querySelector('.breadcrumbs__current').textContent = product.title;
  section.querySelector('.product__title').textContent = product.title;
  section.querySelector('.product__description').textContent = product.description;
  section.querySelector('.product__price').textContent = money(product.price);
  section.querySelector('.product__availability').textContent = product.isAvailable
    ? 'В наличии'
    : 'Нет в наличии';
  const image = section.querySelector('img');
  if (product.id !== 1) image.hidden = true;
  const info = section.querySelector('.product__info');
  const order = info.querySelector('a');
  order.remove();
  const add = element('button', 'button button--primary', 'В корзину');
  add.type = 'button';
  add.dataset.addCart = product.id;
  add.disabled = !product.isAvailable;
  const quick = element('button', 'button button--secondary', 'Быстрая заявка');
  quick.type = 'button';
  quick.dataset.order = product.id;
  quick.disabled = !product.isAvailable;
  info.append(add, quick);
  document.querySelector('.product-table__caption').textContent =
    `Характеристики: ${product.title}`;
  const tbody = document.querySelector('.product-table tbody');
  const specs =
    product.id === 1
      ? [
          ['Категория', categoryNames[product.category]],
          ['Подключение', 'Bluetooth 5.3, кабель 3.5 мм'],
          ['Время работы', 'До 30 часов'],
          ['Гарантия', '12 месяцев'],
        ]
      : [
          ['Категория', categoryNames[product.category]],
          ['Модель', product.title],
          ['Цена', money(product.price)],
          ['Наличие', product.isAvailable ? 'В наличии' : 'Нет в наличии'],
        ];
  tbody.replaceChildren(
    ...specs.map(([name, value]) => {
      const row = element('tr');
      const heading = element('th', '', name);
      heading.scope = 'row';
      row.append(heading, element('td', '', value));
      return row;
    }),
  );
}

initCart();
initCatalog();
initProduct();
initModal();
initValidation();

const notice = element('p', 'shop-notice');
notice.setAttribute('role', 'status');
notice.hidden = true;
document.body.append(notice);
let noticeTimer;
document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-add-cart]');
  if (!button) return;
  const product = findProduct(button.dataset.addCart);
  const added = Cart.add(button.dataset.addCart);
  notice.textContent = added
    ? `${product.title} — добавлен в корзину.${Cart.canPersist() ? '' : ' Хранилище недоступно: корзина сохранится только на этой странице.'}`
    : 'Достигнут лимит: 99 штук одного товара.';
  notice.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    notice.hidden = true;
  }, 4000);
});
