'use strict';

function createProductCard(product) {
    const card = element('article', 'product-card');
    card.classList.toggle('product-card--out-of-stock', !product.isAvailable);
    if (product.badge) card.append(element('span', 'product-card__badge', product.badge));
    card.append(element('h3', 'product-card__title', product.title),
        element('p', 'product-card__description', categoryNames[product.category]),
        element('p', 'product-card__description', product.description),
        element('p', 'product-card__price', money(product.price)),
        element('p', '', product.isAvailable ? 'В наличии' : 'Нет в наличии'));
    const details = element('a', 'button button--secondary', 'Подробнее');
    details.href = `product.html?id=${product.id}`;
    const add = element('button', 'button button--primary', 'В корзину');
    add.type = 'button';
    add.dataset.addCart = product.id;
    add.disabled = !product.isAvailable;
    const order = element('button', 'button button--secondary', 'Быстрая заявка');
    order.type = 'button';
    order.dataset.order = product.id;
    order.disabled = !product.isAvailable;
    const actions = element('div', 'product-card__actions');
    actions.append(details, add, order);
    card.append(actions);
    return card;
}

function initCatalog() {
    const popular = document.querySelector('#popular-grid');
    if (popular) popular.replaceChildren(...products.slice(0, 3).map(createProductCard));
    const form = document.querySelector('#catalog-filters');
    if (!form) return;
    const grid = document.querySelector('#catalog-grid');
    function render() {
        const search = form.elements.search.value.trim().toLocaleLowerCase('ru');
        const category = form.elements.category.value;
        const min = Number(form.elements['price-from'].value) || 0;
        const maxText = form.elements['price-to'].value;
        const max = maxText === '' ? Infinity : Number(maxText);
        const filtered = products.filter((product) => product.title.toLocaleLowerCase('ru').includes(search)
            && (category === 'all' || product.category === category) && product.price >= min && product.price <= max);
        // sort меняет массив, поэтому сортируем копию результата фильтрации.
        const sorted = [...filtered];
        const comparators = { 'price-asc': (a, b) => a.price - b.price, 'price-desc': (a, b) => b.price - a.price, title: (a, b) => a.title.localeCompare(b.title, 'ru') };
        if (comparators[form.elements.sort.value]) sorted.sort(comparators[form.elements.sort.value]);
        grid.replaceChildren(...sorted.map(createProductCard));
        document.querySelector('#catalog-status').textContent = `Найдено товаров: ${sorted.length} из ${products.length}`;
        document.querySelector('#catalog-empty').hidden = sorted.length > 0;
    }
    form.addEventListener('submit', (event) => event.preventDefault());
    form.addEventListener('input', render);
    form.addEventListener('change', render);
    // reset срабатывает до восстановления значений полей браузером.
    form.addEventListener('reset', () => setTimeout(render, 0));
    document.querySelector('#reset-catalog').addEventListener('click', () => { form.reset(); form.elements.search.focus(); });
    render();
}
