const { JSDOM, VirtualConsole, ResourceLoader } = require('jsdom');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const root = require('node:path').join(__dirname, '..');
class Local extends ResourceLoader {
  fetch(url, options) {
    if (url.startsWith('file:')) return super.fetch(url, options);
    return null;
  }
}
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function open(page, saved) {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => errors.push(e.message));
  const dom = await JSDOM.fromFile(`${root}/${page.split('?')[0]}`, {
    url: `file://${root}/${page}`,
    runScripts: 'dangerously',
    resources: new Local(),
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(w) {
      w.ResizeObserver = class {
        observe() {}
        disconnect() {}
      };
      w.HTMLCanvasElement.prototype.getContext = () =>
        new Proxy(
          {},
          {
            get: (_, key) =>
              key === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {},
          },
        );
      w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
      w.scrollTo = () => {};
      w.URL.createObjectURL = () => 'blob:test';
      w.URL.revokeObjectURL = () => {};
      w.HTMLDialogElement.prototype.showModal = function () {
        this.open = true;
      };
      w.HTMLDialogElement.prototype.close = function () {
        this.open = false;
      };
      const store = new Map(saved ? Object.entries(saved) : []);
      Object.defineProperty(w, 'localStorage', {
        value: {
          getItem: (k) => store.get(k) ?? null,
          setItem: (k, v) => store.set(k, String(v)),
          removeItem: (k) => store.delete(k),
        },
      });
      Object.defineProperty(w, 'sessionStorage', { value: { getItem: () => null, setItem() {} } });
    },
  });
  await new Promise((resolve) => dom.window.addEventListener('load', resolve, { once: true }));
  return { dom, w: dom.window, d: dom.window.document, errors };
}
require('node:test').test(
  'Все страницы MR CYBORG и сценарии каталога, корзины, заявки',
  async () => {
    for (const name of fs
      .readdirSync(root)
      .filter((x) => x.endsWith('.html') && x !== 'product.html')) {
      const t = await open(name);
      assert.deepEqual(t.errors, [], name);
      console.log('Page scripts OK:', name);
      t.dom.window.close();
    }
    const t = await open('catalog.html');
    const { w, d } = t;
    const form = d.querySelector('#catalog-filters');
    assert.equal(d.querySelectorAll('#catalog-grid article').length, 11);
    form.elements.search.value = 'экран';
    form.dispatchEvent(new w.Event('input', { bubbles: true }));
    assert.equal(d.querySelectorAll('#catalog-grid article').length, 1);
    form.elements.search.value = 'неттакойуслуги';
    form.dispatchEvent(new w.Event('input'));
    assert.equal(d.querySelector('#catalog-empty').hidden, false);
    d.querySelector('#reset-catalog').click();
    await pause(10);
    assert.equal(d.querySelectorAll('#catalog-grid article').length, 11);
    form.elements.category.value = 'phone';
    form.elements.sort.value = 'price-asc';
    form.dispatchEvent(new w.Event('change'));
    assert.equal(d.querySelectorAll('#catalog-grid article').length, 4);
    assert.match(d.querySelector('#catalog-grid h3').textContent, /разъёма/);
    d.querySelector('[data-add-cart]').click();
    assert.equal(d.querySelector('[data-cart-count]').textContent, '1');
    d.querySelector('[data-order]').click();
    assert.equal(d.querySelector('#quick-dialog').open, true);
    t.dom.window.close();
    console.log('Catalog filter/sort/empty/cart/modal OK');
    const saved = {
      'mr-cyborg-kr4-cart': JSON.stringify({ items: [{ id: 1, quantity: 2 }], promo: 'STUDENT10' }),
    };
    const b = await open('cart.html', saved);
    assert.match(b.d.querySelector('#cart-total').textContent, /6\s?300/);
    b.d.querySelector('[data-action=decrease]').click();
    assert.match(b.d.querySelector('#cart-total').textContent, /3\s?150/);
    b.d.querySelector('[data-action=remove]').click();
    assert.equal(b.d.querySelector('#cart-empty').hidden, false);
    b.dom.window.close();
    console.log('Basket totals/discount/deletion OK');
    const o = await open('order.html?cart=1', saved);
    const f = o.d.querySelector('#orderForm');
    f.dispatchEvent(new o.w.Event('submit', { cancelable: true }));
    assert.equal(f.querySelector('[aria-invalid=true]').id, 'order-name');
    f.elements.name.value = 'Тест';
    f.elements.email.value = 'test@example.ru';
    f.elements.phone.value = '9000000000';
    f.elements.agreement.checked = true;
    f.dispatchEvent(new o.w.Event('submit', { cancelable: true }));
    await pause(500);
    assert.equal(o.d.querySelector('#orderAlert').classList.contains('d-none'), false);
    assert.equal(o.d.querySelector('#orderAlert a').download, 'mr-cyborg-request.txt');
    assert.equal(o.d.querySelector('[data-cart-count]').textContent, '0');
    assert.equal(f.elements.name.value, '');
    assert.deepEqual(o.errors, []);
    o.dom.window.close();
    console.log('Order validation/success/download/clear OK');
    const online = await open('order.html?cart=1', saved);
    const onlineForm = online.d.querySelector('#orderForm');
    online.w.eval(
      "ServiceAPI.ready = Promise.resolve(true); ServiceAPI.createOrder = async () => { throw new Error('Сохранение недоступно'); }",
    );
    onlineForm.elements.name.value = 'Тест';
    onlineForm.elements.email.value = 'test@example.ru';
    onlineForm.elements.phone.value = '9000000000';
    onlineForm.elements.agreement.checked = true;
    onlineForm.dispatchEvent(new online.w.Event('submit', { cancelable: true }));
    await pause(10);
    assert.equal(onlineForm.elements.name.value, 'Тест');
    assert.equal(online.d.querySelector('[data-cart-count]').textContent, '2');
    assert.equal(onlineForm.querySelector('[type=submit]').disabled, false);
    assert.match(online.d.querySelector('#orderAlert').textContent, /Не удалось подтвердить/);
    online.w.eval("ServiceAPI.createOrder = async () => ({ id: 'test-order', total: 6300 });");
    onlineForm.dispatchEvent(new online.w.Event('submit', { cancelable: true }));
    await pause(10);
    assert.match(online.d.querySelector('#orderAlert').textContent, /test-order/);
    assert.equal(online.d.querySelector('[data-cart-count]').textContent, '0');
    assert.equal(onlineForm.elements.name.value, '');
    assert.deepEqual(online.errors, []);
    online.dom.window.close();

    const faceit = await open('order.html?service=esports');
    const esportsForm = faceit.d.querySelector('#orderForm');
    esportsForm.elements.rating.value = '20';
    esportsForm.elements.profile.value = 'https://example.com/players/test';
    esportsForm.dispatchEvent(new faceit.w.Event('change'));
    assert.equal(esportsForm.elements.profile.checkValidity(), false);
    esportsForm.elements.profile.value = 'https://www.faceit.com/en/players/test';
    esportsForm.dispatchEvent(new faceit.w.Event('input'));
    assert.equal(esportsForm.elements.profile.checkValidity(), true);
    assert.match(faceit.d.querySelector('#esports-estimate').textContent, /3\s?200/);
    assert.deepEqual(faceit.errors, []);
    faceit.dom.window.close();
  },
);
