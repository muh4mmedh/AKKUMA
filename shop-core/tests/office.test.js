/* Rules the back office relies on. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, stockMismatch, due, monthly } from '../store.js';
import { seed } from '../seed.js';

const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); } }; };
const config = {
  id: 'office', version: 1, currency: 'Rs', codes: { order: 'A', grn: 'GRN', credit: 'CN', adjust: 'ADJ', repair: 'REP', sku: 'T' }, counters: { order: 10400, grn: 80, credit: 20, adjust: 5, repair: 2041 },
  categories: [{ id: 'lap', name: 'Laptops' }, { id: 'acc', name: 'Accessories' }],
  products: [
    { id: 'air', name: 'Air 14', cat: 'lap', price: 229000, stock: 14, pop: 90 }, { id: 'mouse', name: 'Mouse', cat: 'acc', price: 8900, stock: 20, pop: 80 }, { id: 'kb', name: 'Keyboard', cat: 'acc', price: 12900, stock: 12, pop: 70 },
  ],
  collections: [{ id: 'desk', name: 'Desk', ids: ['mouse', 'kb'] }, { id: 'spare', name: 'Spare', ids: ['kb'] }],
  discounts: [{ id: 'd1', name: 'Desk week', kind: 'collection', collection: 'desk', type: 'percent', value: 10, days: 5 }], suppliers: ['One Ltd'], repairs: [],
  users: [{ id: 'o', name: 'Olu', role: 'owner', active: true }, { id: 'm', name: 'Mia', role: 'manager', active: true }, { id: 'c', name: 'Cas', role: 'cashier', active: true }, { id: 's', name: 'Sam', role: 'stock', active: true }],
  settings: {}, stores: [{ hours: [null, [570, 1200], [570, 1200], [570, 1200], [570, 1200], [570, 1200], [570, 1200]] }],
};
const shop = () => createStore(config, memory());

test('returning part of an unpaid invoice takes it off the bill instead of paying money out', () => {
  const st = shop(), o = st.act('sell', { lines: [{ id: 'air', qty: 2 }], pay: 'account', customer: { name: 'Acme' } });
  assert.equal(due(o), 458000);
  const r = st.act('takeReturn', { no: o.no, items: [{ line: 0, qty: 1, restock: true }], refund: 'cash', reason: 'Changed their mind' });
  assert.equal(r.total, 229000); assert.equal(r.offBill, 229000); assert.equal(r.paidBack, 0);
  assert.equal(due(st.get().orders[0]), 229000);
  st.act('takePayment', { no: o.no, method: 'bank' });
  assert.equal(st.get().orders[0].paid, 229000); assert.equal(due(st.get().orders[0]), 0);
  assert.throws(() => st.act('takePayment', { no: o.no }), /already paid/);
  const last = st.act('takeReturn', { no: o.no, items: [{ line: 0, qty: 1, restock: true }], refund: 'bank', reason: 'Faulty' });
  assert.equal(last.paidBack, 229000); assert.equal(last.offBill, 0); assert.equal(due(st.get().orders[0]), 0);
  assert.deepEqual(stockMismatch(st.get()), []);
});

test('returning everything on an unpaid invoice leaves nothing to pay', () => {
  const st = shop(), o = st.act('sell', { lines: [{ id: 'kb', qty: 1 }], pay: 'account', customer: { name: 'Acme' } });
  st.act('takeReturn', { no: o.no, items: [{ line: 0, qty: 1, restock: true }], refund: 'cash', reason: 'Faulty' });
  assert.equal(due(st.get().orders[0]), 0); assert.throws(() => st.act('takePayment', { no: o.no }), /nothing left to pay|already paid/);
});

test('an order that has not reached the customer is cancelled, not returned', () => {
  const st = shop(), o = st.act('placeOrder', { lines: [{ id: 'mouse', qty: 1 }], customer: { name: 'N P', phone: '0771234567' }, delivery: { method: 'pickup' }, pay: { method: 'card' } });
  assert.throws(() => st.act('takeReturn', { no: o.no, items: [{ line: 0, qty: 1 }], refund: 'card', reason: 'x' }), /Cancel/);
});

test('two products never share a code, also when one is edited', () => {
  const st = shop(), { air, mouse } = st.get().products;
  assert.throws(() => st.act('saveProduct', { id: 'air', sku: mouse.sku }), e => e.field === 'sku');
  assert.throws(() => st.act('saveProduct', { id: 'air', sku: ` ${mouse.sku.toLowerCase()} ` }), e => e.field === 'sku');
  assert.equal(st.act('saveProduct', { id: 'air', sku: '  ' }).sku, air.sku, 'an empty box keeps the old code');
  assert.equal(st.act('saveProduct', { id: 'air', sku: 'NEW-1' }).sku, 'NEW-1');
});

test('editing a product does not let someone change the stock without that right', () => {
  const st = shop(); st.act('setRight', { role: 'stock', right: 'stock', on: false }); st.signIn('s');
  assert.throws(() => st.act('saveProduct', { id: 'mouse', stock: 5 }), /stock/);
  assert.equal(st.act('saveProduct', { id: 'mouse', stock: 20, desc: 'Quiet' }).desc, 'Quiet');
  st.signIn('m'); st.act('saveProduct', { id: 'mouse', stock: 5 }); assert.equal(st.get().products.mouse.stock, 5); assert.deepEqual(stockMismatch(st.get()), []);
});

test('a collection with a discount on it cannot be removed', () => {
  const st = shop(); assert.throws(() => st.act('removeCollection', { id: 'desk' }), /Desk week/);
  st.act('removeCollection', { id: 'spare' }); assert.deepEqual(st.get().collections.map(c => c.id), ['desk']);
  st.act('removeDiscount', { id: 'd1' }); st.act('removeCollection', { id: 'desk' }); assert.equal(st.get().collections.length, 0);
});

test('many prices change together and land on tidy numbers', () => {
  const st = shop(), r = st.act('changePrices', { ids: ['air', 'mouse', 'kb'], percent: 3, to: 100 });
  assert.equal(r.length, 3); const p = st.get().products;
  assert.deepEqual([p.air.price, p.mouse.price, p.kb.price], [235900, 9200, 13300]);
  assert.match(st.get().log[0].text, /3 prices up 3%/);
  assert.throws(() => st.act('changePrices', { ids: [], percent: 3, to: 100 }), /Choose/);
  assert.throws(() => st.act('changePrices', { ids: ['air'], percent: 0, to: 100 }), /percent/);
  assert.throws(() => st.act('changePrices', { ids: ['air'], percent: -95, to: 100 }), /percent/);
  st.signIn('s'); assert.throws(() => st.act('changePrices', { ids: ['air'], percent: 3, to: 100 }), /right/);
});

test('turning someone off keeps them out, and the last owner stays', () => {
  const st = shop(); st.act('saveUser', { id: 'c', name: 'Cas', role: 'cashier', active: false });
  assert.throws(() => st.act('saveUser', { id: 'o', name: 'Olu', role: 'owner', active: false }), /owner/);
  assert.throws(() => st.act('saveUser', { id: 'o', name: 'Olu', role: 'manager', active: true }), /owner/);
});

test('sample returns say where the money went', () => {
  const s = seed(config, Date.parse('2026-12-26T09:00:00Z'));
  assert.ok(s.returns.every(r => r.offBill + r.paidBack === r.total)); assert.ok(s.orders.every(o => due(o) >= 0));
});

test('a way to pay that is switched off cannot be used, and one always stays on', () => {
  const st = shop(), order = { lines: [{ id: 'mouse', qty: 1 }], customer: { name: 'N P', phone: '0771234567' }, delivery: { method: 'pickup' }, pay: { method: 'cod' } };
  st.act('saveSettings', { ways: ['card'] }); assert.throws(() => st.act('placeOrder', order), e => e.field === 'pay');
  assert.throws(() => st.act('saveSettings', { ways: [] }), /at least one/i);
  st.act('saveSettings', { ways: ['card', 'cod'] }); assert.equal(st.act('placeOrder', order).pay, 'cod');
  assert.equal(monthly(30000, st.get().settings), true); assert.equal(monthly(29999, st.get().settings), false);
  st.act('saveSettings', { ways: ['cod'] }); assert.equal(monthly(500000, st.get().settings), false);   // no card, no monthly payments
});
test('settings refuse numbers that make no sense', () => {
  const st = shop(); assert.throws(() => st.act('saveSettings', { vat: 80 }), e => e.field === 'vat'); assert.throws(() => st.act('saveSettings', { feeNear: -1 }), e => e.field === 'feeNear');
  assert.equal(st.act('saveSettings', { vat: 0, freeOver: 0 }).vat, 0);
});

/* What a form hears when the store refuses: the boxes to fix, in the order they stand on the page. */
const refused = f => { try { f(); } catch (e) { if (e.name !== 'Problem') throw e; return e; } return assert.fail('it went through'); };
const boxes = (name, payload) => Object.keys(refused(() => shop().act(name, payload)).fields);

test('a form hears about every mistake at once, from the top of the page down', () => {
  assert.deepEqual(boxes('placeOrder', { lines: [{ id: 'mouse', qty: 1 }], customer: { name: ' ', phone: '12', email: 'nope' }, delivery: { method: 'courier', address: '' }, pay: { method: 'barter' } }), ['name', 'phone', 'email', 'address', 'pay']);
  assert.deepEqual(boxes('bookRepair', { item: '', customer: '', phone: '' }), ['item', 'customer', 'phone']);
  assert.deepEqual(boxes('addRepair', { item: ' ', customer: '' }), ['item', 'customer']);
  assert.deepEqual(boxes('saveProduct', { name: '', price: null, stock: -1, cat: 'none', sku: shop().get().products.air.sku }), ['name', 'price', 'stock', 'cat', 'sku']);
  assert.deepEqual(boxes('saveDiscount', { name: '', kind: 'product', ids: [], type: 'percent', value: 0, from: 9, to: 5 }), ['ids', 'value', 'name', 'to']);
  assert.deepEqual(boxes('saveDiscount', { name: '', kind: 'bundle', items: [], type: 'price', value: 0 }), ['items', 'value', 'name']);
  assert.deepEqual(boxes('saveCollection', { name: '', ids: [] }), ['ids', 'name']);
  assert.deepEqual(boxes('receive', { supplier: '', lines: [] }), ['supplier', 'form']);
  assert.deepEqual(boxes('saveUser', { name: '', role: 'nobody' }), ['name', 'role']);
});

test('the first mistake is the one the short message names, and a box gets one message', () => {
  const e = refused(() => shop().act('saveDiscount', { name: 'x', kind: 'product', ids: ['air'], type: 'percent', value: 95 }));
  assert.equal(e.field, 'value'); assert.equal(e.message, 'Keep the discount at 90% or less.'); assert.deepEqual(e.fields, { value: e.message });
});

test('a refusal that belongs to no box is told apart from the boxes', () => {
  const st = shop(); st.act('saveProduct', { id: 'air', stock: 1 });
  const e = refused(() => st.act('placeOrder', { lines: [{ id: 'air', qty: 2 }], customer: { name: '', phone: '0771234567' }, delivery: { method: 'pickup' }, pay: { method: 'card' } }));
  assert.deepEqual(e.fields, { name: 'Enter your name.', form: 'Only 1 of Air 14 left in stock.' });
  st.signIn('c'); assert.deepEqual(Object.keys(refused(() => st.act('saveUser', { name: 'A', role: 'cashier' })).fields), ['form']);
});

test('the website speaks to the visitor, the back office speaks about the customer', () => {
  const web = refused(() => shop().act('bookRepair', {})).fields, desk = refused(() => shop().act('addRepair', {})).fields;
  assert.equal(web.customer, 'Enter your name.'); assert.equal(desk.customer, 'Enter the customer name.');
  assert.match(web.item, /you/); assert.match(desk.item, /they/);
});

test('a discount asks for its number in the words of its kind', () => {
  const say = (kind, type) => refused(() => shop().act('saveDiscount', { name: 'x', kind, ids: ['air'], items: [{ id: 'air', qty: 2 }], type, value: 0 })).fields.value;
  assert.equal(say('product', 'percent'), 'Enter how much to take off.'); assert.equal(say('product', 'price'), 'Enter the new price.'); assert.equal(say('bundle', 'price'), 'Enter a price for the set.');
});

test('a new product cannot start with less than nothing on the shelf', () => {
  assert.equal(refused(() => shop().act('saveProduct', { name: 'Hub', price: 10, cat: 'acc', stock: -3 })).field, 'stock');
});
