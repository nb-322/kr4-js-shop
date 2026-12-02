'use strict';

function createProductCard(product) {
  const column = element('div', 'col-12 col-md-6');
  const card = element('article', 'card h-100 service-card kr4-service-card');
  const image = element('img', 'card-img-top');
  image.src = `images/${product.image}.svg`;
  image.alt = product.title;
  image.width = 480;
  image.height = 310;
  image.loading = 'lazy';
  const body = element('div', 'card-body d-flex flex-column');
  const heading = element('div', 'd-flex justify-content-between align-items-start gap-2 mb-3');
  const title = element('h3', 'h5 mb-0');
  const link = element('a', 'text-decoration-none text-dark', product.title);
  link.href = `service-${product.slug}.html`;
  title.append(link);
  heading.append(title);
  if (product.badge) heading.append(element('span', 'badge bg-info text-dark', product.badge));
  const actions = element('div', 'd-flex flex-wrap gap-2 mt-auto');
  const add = element('button', 'btn btn-primary flex-grow-1', 'В корзину');
  add.type = 'button';
  add.dataset.addCart = product.id;
  add.disabled = !product.isAvailable;
  const quick = element('button', 'btn btn-outline-secondary', 'Подробнее');
  quick.type = 'button';
  quick.dataset.order = product.id;
  actions.append(add, quick);
  body.append(
    element('p', 'eyebrow small mb-2', categoryNames[product.category]),
    heading,
    element('p', 'text-muted mb-4', product.description),
    element('p', 'fw-bold fs-5', `от ${money(product.price)}`),
    actions,
  );
  card.append(image, body);
  column.append(card);
  return column;
}

function selectCatalogProducts(source, options) {
  const search = options.search.trim().toLocaleLowerCase('ru').replaceAll('ё', 'е');
  const filtered = source.filter(
    (product) =>
      product.title.toLocaleLowerCase('ru').replaceAll('ё', 'е').includes(search) &&
      (options.category === 'all' || options.category === product.category) &&
      product.price >= options.min &&
      product.price <= options.max,
  );
  const sorted = [...filtered];
  const compare = {
    'price-asc': (a, b) => a.price - b.price,
    'price-desc': (a, b) => b.price - a.price,
    title: (a, b) => a.title.localeCompare(b.title, 'ru'),
  };
  if (compare[options.sort]) sorted.sort(compare[options.sort]);
  return sorted;
}

function initCatalog() {
  const form = document.querySelector('#catalog-filters');
  if (!form) return;
  const defaultCategory =
    document.querySelector('[data-default-category]')?.dataset.defaultCategory || 'all';
  form.elements.category.value = defaultCategory;
  for (const option of form.elements.category.options)
    option.defaultSelected = option.value === defaultCategory;
  function render() {
    const sorted = selectCatalogProducts(products, {
      search: form.elements.search.value,
      category: form.elements.category.value,
      min: Number(form.elements['price-from'].value) || 0,
      max:
        form.elements['price-to'].value === '' ? Infinity : Number(form.elements['price-to'].value),
      sort: form.elements.sort.value,
    });
    document.querySelector('#catalog-grid').replaceChildren(...sorted.map(createProductCard));
    document.querySelector('#catalog-status').textContent =
      `Найдено: ${sorted.length} из ${products.length}`;
    document.querySelector('#catalog-empty').hidden = sorted.length > 0;
  }
  document.addEventListener('services:loaded', render);
  form.addEventListener('input', render);
  form.addEventListener('change', render);
  form.addEventListener('submit', (event) => event.preventDefault());
  form.addEventListener('reset', () => setTimeout(render, 0));
  document.querySelector('#reset-catalog').addEventListener('click', () => {
    form.reset();
    form.elements.category.value = 'all';
    render();
    form.elements.search.focus();
  });
  render();
}
