import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, createCart, stockMismatch, Problem, paidFor, words, rightsOf, onBench, packs, jobsOf } from '../store.js';
import { seed } from '../seed.js';
import { sum } from '../pricing.js';
import { DAY, dayStart, openState, hoursLines, clock, matches, colombo, lasting, midway, inside, whereTo } from '../format.js';

const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); }, m }; };
const hours = [null, [570, 1200], [570, 1200], [570, 1200], [570, 1200], [570, 1200], [570, 1200]];
const config = {
  id: 'test', version: 1, currency: 'Rs', codes: { order: 'A', grn: 'GRN', credit: 'CN', adjust: 'ADJ', repair: 'REP', sku: 'T' }, counters: { order: 10400, grn: 80, credit: 20, adjust: 5, repair: 2041 },
  categories: [{ id: 'lap', name: 'Laptops' }, { id: 'acc', name: 'Accessories' }],
  products: [
    { id: 'air', name: 'Air 14', cat: 'lap', price: 229000, stock: 4, pop: 90 }, { id: 'pro', name: 'Pro 16', cat: 'lap', price: 420000, stock: 1, pop: 40 },
    { id: 'mouse', name: 'Mouse', cat: 'acc', price: 8900, stock: 20, pop: 80 }, { id: 'bag', name: 'Bag', cat: 'acc', price: 6900, stock: 0, pop: 60 },
    { id: 'kb', name: 'Keyboard', cat: 'acc', price: 12900, stock: 12, pop: 70 }, { id: 'far', name: 'Order in', cat: 'acc', price: 50000, stock: 0, toOrder: true, pop: 5 },
    { id: 'asm', name: 'Assembly', cat: 'acc', price: 7500, service: true },
  ],
  collections: [{ id: 'desk', name: 'Desk', ids: ['mouse', 'kb'] }],
  discounts: [{ id: 'd1', name: 'Desk week', kind: 'collection', collection: 'desk', type: 'percent', value: 10, days: 5 }, { id: 'd2', name: 'Air and mouse', kind: 'bundle', items: [{ id: 'air', qty: 1 }, { id: 'mouse', qty: 1 }], type: 'price', value: 229900 }],
  suppliers: ['One Ltd', 'Two Ltd', 'Three Ltd'], repairs: [{ no: 'REP-2041', customer: 'N', item: 'Laptop', fault: 'Screen', step: 3, days: 4, notes: [[1, 'Fitting']] }],
  users: [{ id: 'o', name: 'Olu', role: 'owner', active: true }, { id: 'm', name: 'Mia', role: 'manager', active: true }, { id: 'c', name: 'Cas', role: 'cashier', active: true }, { id: 's', name: 'Sam', role: 'stock', active: true }],
  settings: {}, stores: [{ hours }],
};
const customer = { name: 'Nimal Perera', phone: '077 123 4567' }, courier = { method: 'courier', district: 'Kandy', address: 'No. 1, Lake Road' };
const shop = () => createStore(config, memory());

test('the sample month balances, at any hour of the day', () => {
  const base = Date.parse('2026-12-26T00:00:00Z');
  for (const h of [0, 1.2, 3.5, 7, 12, 18.4, 18.6, 21, 23.9]) {
    const now = base + h * 36e5, s = seed(config, now);
    assert.deepEqual(stockMismatch(s), []);
    assert.equal(s.products.air.stock, 4); assert.equal(s.products.bag.stock, 0);
    assert.ok(s.ledger.every(e => e.bal >= 0), 'stock never dips below zero');
    assert.ok(s.orders.length > 60, `${s.orders.length} orders`);
    assert.ok(s.orders.every(o => o.at < now && o.steps.every(x => x.at <= now)), 'nothing happens in the future');
    assert.ok(s.orders.every(o => sum(o.lines, l => l.amount) + o.fee === o.total));
    assert.equal(new Set(s.orders.map(o => o.no)).size, s.orders.length);
    assert.ok(s.returns.length >= 2 && s.grns.length >= 2);
    assert.equal(s.touched, false);
  }
});

test('the same day gives the same demo', () => {
  const now = Date.parse('2026-12-26T09:00:00Z');
  assert.deepEqual(seed(config, now), seed(config, now));
});

test('a website order takes stock, adds an invoice and shows VAT', () => {
  const st = shop(), before = st.get().products.air.stock;
  const o = st.act('placeOrder', { lines: [{ id: 'air', qty: 1 }], customer, delivery: courier, pay: { method: 'card', ref: 'x' } });
  assert.equal(st.get().products.air.stock, before - 1);
  assert.equal(o.total, 229000); assert.equal(o.paid, 229000); assert.equal(o.inv.split('-')[1], o.no.split('-')[1]);
  assert.equal(o.vat, Math.round(229000 * 18 / 118));
  assert.equal(st.get().orders[0].no, o.no); assert.deepEqual(stockMismatch(st.get()), []);
});

test('an order that cannot be filled changes nothing', () => {
  const st = shop(), before = JSON.stringify(st.get());
  assert.throws(() => st.act('placeOrder', { lines: [{ id: 'mouse', qty: 1 }, { id: 'pro', qty: 2 }], customer, delivery: courier, pay: { method: 'card' } }), /Only 1 of Pro 16/);
  assert.throws(() => st.act('placeOrder', { lines: [{ id: 'bag', qty: 1 }], customer, delivery: courier, pay: { method: 'card' } }), /sold out/);
  assert.equal(JSON.stringify(st.get()), before);
});

test('items we order in, and services, can be sold without stock', () => {
  const st = shop();
  const o = st.act('placeOrder', { lines: [{ id: 'far', qty: 1 }, { id: 'asm', qty: 1 }], customer, delivery: courier, pay: { method: 'card' } });
  assert.equal(o.total, 57500); assert.equal(st.get().products.asm.stock, 0); assert.equal(st.get().products.far.stock, -1);
});

test('checkout explains what is missing', () => {
  const st = shop(), go = (c, d = courier, m = 'card') => () => st.act('placeOrder', { lines: [{ id: 'mouse', qty: 1 }], customer: c, delivery: d, pay: { method: m } });
  assert.throws(go({ name: '', phone: '0771234567' }), e => e instanceof Problem && e.field === 'name');
  assert.throws(go({ name: 'A', phone: '12345' }), e => e.field === 'phone');
  assert.throws(go({ name: 'A', phone: '+94771234567', email: 'nope' }), e => e.field === 'email');
  assert.throws(go(customer, { method: 'courier', address: ' ' }), e => e.field === 'address');
  assert.throws(() => st.act('placeOrder', { lines: [{ id: 'air', qty: 1 }], customer, delivery: courier, pay: { method: 'cod' } }), /up to Rs\u00a0100,000/);
});

test('delivery is charged under the free limit only', () => {
  const st = shop();
  assert.equal(st.act('placeOrder', { lines: [{ id: 'mouse', qty: 1 }], customer, delivery: courier, pay: { method: 'card' } }).fee, 850);
  assert.equal(st.act('placeOrder', { lines: [{ id: 'mouse', qty: 1 }], customer, delivery: { method: 'pickup' }, pay: { method: 'card' } }).fee, 0);
});

test('cancelling puts stock back once', () => {
  const st = shop(), before = st.get().products.mouse.stock;
  const o = st.act('placeOrder', { lines: [{ id: 'mouse', qty: 3 }], customer, delivery: courier, pay: { method: 'card' } });
  st.act('cancelOrder', { no: o.no }); assert.equal(st.get().products.mouse.stock, before);
  assert.throws(() => st.act('cancelOrder', { no: o.no }), /already cancelled/);
  assert.deepEqual(stockMismatch(st.get()), []);
});

test('counter sale: change, account sales and manual discount', () => {
  const st = shop();
  assert.throws(() => st.act('sell', { lines: [{ id: 'kb', qty: 1 }], pay: 'cash', tendered: 100 }), /less than the total/);
  const o = st.act('sell', { lines: [{ id: 'kb', qty: 1 }], pay: 'cash', tendered: 15000 });
  assert.equal(o.total, 11610); assert.equal(o.customer.name, 'Walk-in customer'); assert.equal(o.status, 'done');
  assert.throws(() => st.act('sell', { lines: [{ id: 'kb', qty: 1 }], pay: 'account' }), /customer name/);
  const a = st.act('sell', { lines: [{ id: 'kb', qty: 1 }], pay: 'account', customer: { name: 'Firm' }, manual: { type: 'amount', value: 610 } });
  assert.equal(a.total, 11000); assert.equal(a.paid, 0);
  assert.equal(st.act('takePayment', { no: a.no }).paid, 11000);
  assert.throws(() => st.act('takePayment', { no: a.no }), /already paid/);
});

test('returns refund what was paid, item by item, and never more', () => {
  const st = shop();
  const o = st.act('sell', { lines: [{ id: 'air', qty: 1 }, { id: 'mouse', qty: 3 }], pay: 'card' });
  const mouse = o.lines.findIndex(l => l.id === 'mouse'), start = st.get().products.mouse.stock;
  const a = st.act('takeReturn', { no: o.no, items: [{ line: mouse, qty: 1, restock: true }], refund: 'cash', reason: 'Changed their mind' });
  const b = st.act('takeReturn', { no: o.no, items: [{ line: mouse, qty: 2, restock: false }], refund: 'cash', reason: 'Faulty' });
  assert.equal(a.total + b.total, o.lines[mouse].amount);
  assert.equal(st.get().products.mouse.stock, start + 1, 'faulty items stay out of stock');
  assert.throws(() => st.act('takeReturn', { no: o.no, items: [{ line: mouse, qty: 1 }], refund: 'cash' }), /Only 0/);
  assert.deepEqual(stockMismatch(st.get()), []);
  for (const l of [{ amount: 100, qty: 3 }, { amount: 7, qty: 5 }]) assert.equal(paidFor(l, l.qty), l.amount);
});

test('goods received raises stock and averages the cost', () => {
  const st = shop(), p = () => st.get().products.kb; const { stock, cost } = p();
  const g = st.act('receive', { supplier: 'New Supplier', ref: 'X1', lines: [{ id: 'kb', qty: 4, cost: cost + 1000 }, { id: 'air', qty: 0, cost: 1 }] });
  assert.equal(p().stock, stock + 4); assert.equal(p().cost, Math.round((stock * cost + 4 * (cost + 1000)) / (stock + 4)));
  assert.equal(g.lines.length, 1); assert.ok(st.get().suppliers.includes('New Supplier'));
  assert.throws(() => st.act('receive', { supplier: '', lines: [] }), /supplier/);
  assert.deepEqual(stockMismatch(st.get()), []);
});

test('stock adjustments cannot go below zero', () => {
  const st = shop();
  assert.throws(() => st.act('adjust', { id: 'pro', qty: -2, reason: 'Damaged' }), /only 1 in stock/);
  st.act('adjust', { id: 'pro', qty: -1, reason: 'Damaged' }); assert.equal(st.get().products.pro.stock, 0);
});

test('editing a product changes price, stock and the ledger together', () => {
  const st = shop();
  st.act('saveProduct', { id: 'air', price: 219000, stock: 9 });
  assert.equal(st.get().products.air.price, 219000); assert.equal(st.get().products.air.stock, 9); assert.equal(st.get().products.air.name, 'Air 14');
  assert.deepEqual(stockMismatch(st.get()), []);
  const n = st.act('saveProduct', { name: 'USB hub', price: 4500, cat: 'acc', stock: 5 });
  assert.equal(n.id, 'usb-hub'); assert.equal(st.act('saveProduct', { name: 'USB hub', price: 4500, cat: 'acc' }).id, 'usb-hub-2');
  assert.throws(() => st.act('saveProduct', { name: 'x', price: 1, cat: 'none' }), /category/);
  assert.throws(() => st.act('saveProduct', { name: 'x', price: 1, cat: 'acc', sku: n.sku }), /item code/);
  assert.deepEqual(stockMismatch(st.get()), []);
});

test('staff can only do what their role allows', () => {
  const st = shop(); st.signIn('c');
  st.act('sell', { lines: [{ id: 'mouse', qty: 1 }], pay: 'card' });
  assert.throws(() => st.act('sell', { lines: [{ id: 'mouse', qty: 1 }], pay: 'card', manual: { type: 'percent', value: 5 } }), /discount by hand/);
  assert.throws(() => st.act('saveProduct', { id: 'air', price: 1 }), /cashier/);
  assert.throws(() => st.act('setRight', { role: 'cashier', right: 'users', on: true }), /right/);
  st.signIn('s'); st.act('saveProduct', { id: 'air', desc: 'New words' });
  assert.throws(() => st.act('saveProduct', { id: 'air', price: 1 }), /not prices/);
  st.signIn('o'); st.act('setRight', { role: 'cashier', right: 'discount', on: true }); st.signIn('c');
  st.act('sell', { lines: [{ id: 'mouse', qty: 1 }], pay: 'card', manual: { type: 'percent', value: 5 } });
  st.signIn('o'); assert.throws(() => st.act('setRight', { role: 'owner', right: 'users', on: false }), /always/);
});

test('categories, collections and discounts are checked', () => {
  const st = shop();
  assert.throws(() => st.act('removeCategory', { id: 'lap' }), /Move the 2 products/);
  const c = st.act('saveCategory', { name: 'Cables' }); st.act('removeCategory', { id: c.id });
  assert.throws(() => st.act('saveCategory', { name: 'laptops' }), /already a category/);
  assert.throws(() => st.act('saveDiscount', { name: 'x', kind: 'product', ids: ['air'], type: 'percent', value: 95 }), /90%/);
  assert.throws(() => st.act('saveDiscount', { name: 'x', kind: 'bundle', items: [{ id: 'air', qty: 1 }], type: 'percent', value: 5 }), /two items/);
  const d = st.act('saveDiscount', { name: 'Air deal', kind: 'product', ids: ['air'], type: 'amount', value: 9000 });
  assert.equal(st.offer(st.get().products.air).price, 220000);
  st.act('toggleDiscount', { id: d.id }); assert.equal(st.offer(st.get().products.air).price, 229000);
});

test('data survives a reload, a reset starts again, and a blocked browser says so', () => {
  const mem = memory(), a = createStore(config, mem);
  a.act('saveProduct', { id: 'air', price: 200000 });
  assert.equal(createStore(config, mem).get().products.air.price, 200000);
  a.reset(); assert.equal(createStore(config, mem).get().products.air.price, 229000);
  const full = { ...memory(), setItem() { throw new Error('quota'); } }, f = createStore(config, full);
  assert.throws(() => f.act('saveProduct', { id: 'air', price: 1000 }), /run out of room/);
  assert.equal(f.get().products.air.price, 229000);
});

test('two tabs never overwrite each other', () => {
  const mem = memory(), a = createStore(config, mem), b = createStore(config, mem);
  a.act('saveProduct', { id: 'air', price: 201000 }); b.act('saveProduct', { id: 'kb', price: 10000 });
  const s = createStore(config, mem).get(); assert.equal(s.products.air.price, 201000); assert.equal(s.products.kb.price, 10000);
});

test('the cart merges the same item but keeps different options apart', () => {
  const c = createCart(config, memory());
  c.add({ id: 'air' }); c.add({ id: 'air', qty: 2 }); c.add({ id: 'air', note: '32GB', extra: 9000 });
  assert.equal(c.get().length, 2); assert.equal(c.get()[0].qty, 3); assert.equal(c.count(), 4);
  c.qty(c.get()[0].key, 0); assert.equal(c.get().length, 1);
});

test('opening hours in Colombo time', () => {
  const at = s => Date.parse(s + '+05:30');
  assert.equal(openState(hours, at('2026-12-25T10:00:00')).text, 'Open now, until 8 pm');
  assert.equal(openState(hours, at('2026-12-25T08:00:00')).text, 'Opens today at 9:30 am');
  assert.equal(openState(hours, at('2026-12-26T21:00:00')).text, 'Opens Monday at 9:30 am');
  assert.equal(openState(hours, at('2026-12-27T21:00:00')).text, 'Opens tomorrow at 9:30 am');
  assert.deepEqual(hoursLines(hours), [['Monday to Saturday', '9:30 am to 8 pm'], ['Sunday', 'Closed']]);
  assert.equal(clock(0), '12 am'); assert.equal(clock(720), '12 pm');
  assert.equal(colombo(at('2026-12-26T00:10:00')).d, 26); assert.equal(dayStart(at('2026-12-26T00:10:00')), at('2026-12-26T00:00:00'));
  assert.ok(matches('Gigabyte RTX 3070 Gaming', 'rtx giga')); assert.ok(!matches('Gigabyte RTX 3070', 'msi'));
});
test('in every shop the numbers on paper rise with the date, and the newest is on top', async () => {
  const no = x => +x.no.match(/\d+$/)[0];
  for (const name of ['arcfield-computers', 'lumora-computers', 'orbyte-computers', 'nila-gems']) for (const day of [0, 1, 2, 3]) {
    const cfg = (await import(`../../${name}/data.js`)).default, s = seed(cfg, Date.now() - day * DAY);
    for (const what of ['orders', 'returns', 'grns', 'repairs']) {
      const list = what === 'orders' ? s.orders.filter(o => o.channel === 'web') : s[what], old = [...list].sort((a, b) => a.at - b.at || no(a) - no(b));
      assert.ok(list.length > 1, `${name} has ${what}`); assert.deepEqual(old.map(no), old.map(no).sort((a, b) => a - b), `${name}, ${what}`);
      if (what !== 'repairs') assert.deepEqual(list.map(x => x.at), list.map(x => x.at).sort((a, b) => b - a), `${name}, ${what}, newest first`);
    }
    assert.ok(s.counters.repair >= Math.max(...s.repairs.map(no)), `${name}: the next repair gets a new number`);
  }
});

/* ---------- things that are made to order (nila-gems) ---------- */
const ring = { ...config, products: [...config.products, { id: 'ruby', name: 'Ruby, 1.10 ct', cat: 'acc', price: 300000, stock: 1, pop: 10 }, { id: 'halo', name: 'Halo setting', cat: 'acc', price: 90000, stock: 0, toOrder: true, bench: true, pop: 5 }] };
const madeRing = [{ id: 'ruby', qty: 1, group: 'g', groupName: 'Ruby in a halo', lead: true }, { id: 'halo', qty: 1, group: 'g', groupName: 'Ruby in a halo', note: 'Yellow gold, size M' }], atHome = { method: 'courier', district: 'Kandy', address: 'No. 1, Lake Road' };
const orderRing = () => { const st = createStore(ring, memory()), had = st.get().repairs.length, o = st.act('placeOrder', { lines: madeRing, customer, delivery: atHome, pay: { method: 'card' } }); return { st, had, no: o.no, job: () => jobsOf(st.get(), o)[0], order: () => st.get().orders.find(x => x.no === o.no) }; };
test('a ring ordered with its stone opens one job on the bench, under the name of the finished piece', () => {
  const { st, had, no, job, order } = orderRing(), r = job();
  assert.equal(st.get().repairs.length, had + 1); assert.equal(st.get().repairs[0].no, r.no, 'the newest job is on top');
  assert.deepEqual([r.item, r.fault, r.step, r.order, r.about, r.customer, r.phone], ['Ruby in a halo', 'Ruby, 1.10 ct, Halo setting, Yellow gold, size M', 0, no, 'ruby', customer.name, customer.phone]);
  assert.ok(onBench(st.get(), order())); assert.ok(packs(st.get(), r), 'it is finished by packing the order');
  const plain = shop(); plain.act('placeOrder', { lines: [{ id: 'air', qty: 1 }], customer, delivery: atHome, pay: { method: 'card' } }); assert.equal(plain.get().repairs.length, 1, 'an ordinary order opens no job');
});
test('the job goes where its order goes', () => {
  const a = orderRing(); a.st.act('setOrderStatus', { no: a.no, status: 'packed', by: 'Mia' }); assert.equal(a.job().step, 4); assert.ok(!a.job().done); assert.ok(!onBench(a.st.get(), a.order()));
  a.st.act('setOrderStatus', { no: a.no, status: 'sent', by: 'Mia' }); assert.equal(a.job().done, true, 'sent, so it has left the bench');
  const b = orderRing(); b.st.act('cancelOrder', { no: b.no, by: 'Mia' }); assert.equal(b.job().done, true); assert.equal(b.st.get().products.ruby.stock, 1, 'and the stone is back'); assert.deepEqual(stockMismatch(b.st.get()), []);
  const c = orderRing(); c.st.act('updateRepair', { no: c.job().no, step: 4, by: 'Mia' }); assert.ok(!onBench(c.st.get(), c.order()), 'ready, so it can be packed');
});
test('a ring sold at the counter is collected at the counter', () => {
  const st = createStore(ring, memory()), o = st.act('sell', { lines: madeRing, customer, pay: 'card', by: 'Cas' }), r = jobsOf(st.get(), o)[0];
  assert.ok(r); assert.ok(!packs(st.get(), r)); st.act('updateRepair', { no: r.no, step: 4, done: true, by: 'Cas' }); assert.equal(jobsOf(st.get(), o)[0].done, true);
});
test('a shop may use its own words, and what it leaves out reads as it always did', async () => {
  assert.equal(words({}).cart, 'cart'); assert.equal(words({ words: { cart: 'bag' } }).cart, 'bag'); assert.equal(words({ words: { cart: 'bag' } }).brand, 'Brand');
  const usual = words({}); for (const name of ['arcfield', 'lumora', 'orbyte']) assert.deepEqual(Object.entries(words((await import(`../../${name}-computers/data.js`)).default)).filter(([k, v]) => String(v) !== String(usual[k])), [], `${name} keeps the usual words`);
  const nila = (await import('../../nila-gems/data.js')).default; assert.deepEqual(Object.keys(nila.words).filter(k => !(k in usual)), [], 'no word that nobody reads'); assert.equal(words(nila).steps.length, 5);
  assert.equal(rightsOf(nila).find(r => r[0] === 'repairs')[1], words(nila).mayBench); assert.equal(rightsOf({}).length, rightsOf(nila).length);
});

test('words that change with where they stand', () => {
  assert.deepEqual(['1 year', '3 years', '6 months', 'Lifetime', ''].map(lasting), ['1-year', '3-year', '6-month', 'Lifetime', '']);
  assert.equal(midway('Yesterday, 7:08 pm'), 'yesterday, 7:08 pm'); assert.equal(midway('24 Dec, 7:08 pm'), '24 Dec, 7:08 pm');
  assert.deepEqual(['Laptops', 'Gaming and office PCs', 'PC parts', 'Wi-Fi and cameras'].map(inside), ['laptops', 'gaming and office PCs', 'PC parts', 'Wi-Fi and cameras']);
  const to = (address, district) => whereTo({ address, district });
  assert.equal(to('59 Hospital Road, Jaffna', 'Jaffna'), '59 Hospital Road, Jaffna'); assert.equal(to('12 Galle Road, Colombo 03', 'Colombo'), '12 Galle Road, Colombo 03');
  assert.equal(to('Main Street, Kiribathgoda', 'Gampaha'), 'Main Street, Kiribathgoda, Gampaha'); assert.equal(to('Old Kandy Road', 'Kandy'), 'Old Kandy Road, Kandy');
});
