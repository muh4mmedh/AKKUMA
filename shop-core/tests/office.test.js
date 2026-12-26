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
