const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function load(saved = null, unavailable = false) {
  let persisted = saved;
  const context = vm.createContext({
    Intl,
    document: { dispatchEvent() {} },
    CustomEvent: class {},
    localStorage: {
      getItem() {
        if (unavailable) throw Error('denied');
        return persisted;
      },
      setItem(key, value) {
        if (unavailable) throw Error('denied');
        persisted = value;
      },
    },
  });
  const root = path.join(__dirname, '..', 'js');
  vm.runInContext(
    fs.readFileSync(path.join(root, 'data.js'), 'utf8') +
      '\n' +
      fs.readFileSync(path.join(root, 'cart.js'), 'utf8'),
    context,
  );
  return {
    run: (source) => vm.runInContext(source, context),
    saved: () => persisted,
  };
}

test('сумма, количество, промокод и удаление', () => {
  const { run } = load();
  run('Cart.add(1); Cart.add(1); Cart.add(4); Cart.setPromo(" student10 ")');
  assert.equal(run('Cart.count()'), 3);
  assert.equal(run('Cart.totals().subtotal'), 11000);
  assert.equal(run('Cart.totals().discount'), 1100);
  assert.equal(run('Cart.totals().total'), 9900);
  run('Cart.remove(1)');
  assert.equal(run('Cart.totals().total'), 3600);
  run('Cart.change(4, -1)');
  assert.equal(run('Cart.count()'), 0);
});
test('неизвестный и недоступный товар не добавляются, лимит 99', () => {
  const { run } = load();
  run('products.find((product) => product.id === 6).isAvailable = false');
  assert.equal(run('Cart.add(6)'), false);
  assert.equal(run('Cart.add(999)'), false);
  run('for(let i = 0; i < 110; i++) Cart.add(1)');
  assert.equal(run('Cart.count()'), 99);
  assert.equal(run('Cart.add(1)'), false);
});
test('состояние восстанавливается после загрузки', () => {
  const first = load();
  first.run('Cart.add(2); Cart.setPromo("STUDENT10")');
  const second = load(first.saved());
  assert.equal(second.run('Cart.count()'), 1);
  assert.equal(second.run('Cart.totals().total'), 1980);
});
test('повреждённые записи, дубликаты и подменённые цены отбрасываются', () => {
  const { run } = load(
    JSON.stringify({
      items: [
        null,
        { id: 1, quantity: 2, price: 1 },
        { id: 1, quantity: 1 },
        { id: 998, quantity: 1 },
        { id: 2, quantity: -4 },
        { id: 3, quantity: 1.5 },
        { id: 4, quantity: 100 },
        { id: 999, quantity: 1 },
      ],
      promo: '<script>',
    }),
  );
  assert.equal(run('Cart.count()'), 2);
  assert.equal(run('Cart.totals().total'), 7000);
  assert.equal(run('Cart.getPromo()'), '');
});
test('ошибка JSON и недоступный localStorage не ломают корзину', () => {
  assert.equal(load('{broken').run('Cart.count()'), 0);
  const { run } = load(null, true);
  run('Cart.add(1)');
  assert.equal(run('Cart.count()'), 1);
  assert.equal(run('Cart.canPersist()'), false);
});
test('неверный промокод снимает скидку, очистка сбрасывает состояние', () => {
  const { run } = load();
  run('Cart.add(1); Cart.setPromo("STUDENT10"); Cart.setPromo("BAD")');
  assert.equal(run('Cart.totals().total'), 3500);
  run('Cart.clear()');
  assert.equal(run('Cart.count()'), 0);
  assert.equal(run('Cart.getPromo()'), '');
});

// API и статическая версия используют один исходный каталог.
test('статический каталог совпадает с services.json', () => {
  const { run } = load();
  const source = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'services.json'), 'utf8'));
  assert.deepEqual(JSON.parse(run('JSON.stringify(products)')), source);
});
