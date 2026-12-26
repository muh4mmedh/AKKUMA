import test from 'node:test';
import assert from 'node:assert/strict';
import { offer, bundleOffer, priceCart, share, vatInside, deliveryFee, freeFor, almostBundles, isLive, sum } from '../pricing.js';

const now = Date.parse('2026-12-26T06:00:00Z');
const db = (discounts = []) => ({
  products: {
    lap: { id: 'lap', price: 200000 }, bag: { id: 'bag', price: 8000 }, mou: { id: 'mou', price: 12000 }, gpu: { id: 'gpu', price: 149990 },
  },
  collections: [{ id: 'campus', name: 'Back to campus', ids: ['lap', 'bag'] }],
  discounts,
});
const P10 = { id: 'p10', name: 'Laptop week', kind: 'product', ids: ['lap'], type: 'percent', value: 10 };
const C5 = { id: 'c5', name: 'Campus', kind: 'collection', collection: 'campus', type: 'percent', value: 5 };
const B = { id: 'b', name: 'Desk set', kind: 'bundle', items: [{ id: 'lap', qty: 1 }, { id: 'bag', qty: 1 }, { id: 'mou', qty: 1 }], type: 'price', value: 190000 };

test('no offers: normal price', () => {
  const d = db();
  assert.equal(offer(d.products.lap, d, now).price, 200000);
  const c = priceCart([{ id: 'lap', qty: 2 }], d, { now });
  assert.equal(c.total, 400000); assert.equal(c.saving, 0);
});

test('product, collection and amount offers', () => {
  assert.equal(offer(db([P10]).products.lap, db([P10]), now).price, 180000);
  assert.equal(offer(db([C5]).products.bag, db([C5]), now).price, 7600);
  const A = { id: 'a', kind: 'product', ids: ['mou'], type: 'amount', value: 1500 };
  assert.equal(offer(db([A]).products.mou, db([A]), now).price, 10500);
});

test('offers never stack: the largest saving wins', () => {
  const d = db([C5, P10]);
  const o = offer(d.products.lap, d, now);
  assert.equal(o.price, 180000); assert.equal(o.by.id, 'p10');
});

test('dates and the on/off switch are respected', () => {
  assert.equal(isLive({ from: now + 1 }, now), false);
  assert.equal(isLive({ to: now }, now), false);
  assert.equal(isLive({ from: now, to: now + 1 }, now), true);
  const d = db([{ ...P10, active: false }]);
  assert.equal(offer(d.products.lap, d, now).price, 200000);
});

test('an offer can never raise a price or go below zero', () => {
  const up = { id: 'x', kind: 'product', ids: ['bag'], type: 'price', value: 9000 };
  assert.equal(offer(db([up]).products.bag, db([up]), now).price, 8000);
  const deep = { id: 'x', kind: 'product', ids: ['bag'], type: 'amount', value: 90000 };
  assert.equal(offer(db([deep]).products.bag, db([deep]), now).price, 0);
});

test('a bundle applies once every item is in the cart', () => {
  const d = db([B]);
  const part = priceCart([{ id: 'lap', qty: 1 }, { id: 'bag', qty: 1 }], d, { now });
  assert.equal(part.total, 208000);
  const full = priceCart([{ id: 'lap', qty: 1 }, { id: 'bag', qty: 1 }, { id: 'mou', qty: 1 }], d, { now });
  assert.equal(full.total, 190000); assert.equal(full.saving, 30000); assert.equal(full.bundles[0].times, 1);
});

test('a bundle repeats, and left-over items use their single offer', () => {
  const d = db([B, P10]);
  const c = priceCart([{ id: 'lap', qty: 3 }, { id: 'bag', qty: 2 }, { id: 'mou', qty: 2 }], d, { now });
  assert.equal(c.bundles[0].times, 2);
  assert.equal(c.total, 190000 * 2 + 180000);
});

test('a bundle is ignored when separate offers are cheaper', () => {
  const big = { ...P10, value: 30 };                       // laptop alone falls to 140,000
  const d = db([B, big]);
  assert.equal(bundleOffer(B, d, now).beats, false);
  const c = priceCart([{ id: 'lap', qty: 1 }, { id: 'bag', qty: 1 }, { id: 'mou', qty: 1 }], d, { now });
  assert.equal(c.bundles.length, 0); assert.equal(c.total, 160000);
});

test('bundle price is split across lines and always adds up', () => {
  const odd = { ...B, value: 189999 };
  const c = priceCart([{ id: 'lap', qty: 1 }, { id: 'bag', qty: 1 }, { id: 'mou', qty: 1 }], db([odd]), { now });
  assert.equal(sum(c.lines, l => l.amount), 189999);
  assert.ok(c.lines.every(l => Number.isInteger(l.amount) && l.amount >= 0 && l.amount <= l.gross));
});

test('the same product on two lines still completes one bundle', () => {
  const two = { ...B, items: [{ id: 'mou', qty: 2 }, { id: 'bag', qty: 1 }], value: 28000 };
  const c = priceCart([{ id: 'mou', qty: 1 }, { id: 'bag', qty: 1 }, { id: 'mou', qty: 1, group: 'pc' }], db([two]), { now });
  assert.equal(c.total, 28000);
});

test('paid options are added after the offer, never discounted', () => {
  const c = priceCart([{ id: 'lap', qty: 2, extra: 5000 }], db([P10]), { now });
  assert.equal(c.total, (180000 + 5000) * 2);
});

test('a manual discount is shared across the lines', () => {
  const lines = [{ id: 'lap', qty: 1 }, { id: 'bag', qty: 1 }];
  const pct = priceCart(lines, db(), { now, manual: { type: 'percent', value: 10 } });
  assert.equal(pct.total, 187200); assert.equal(pct.manual, 20800);
  const rs = priceCart(lines, db(), { now, manual: { type: 'amount', value: 999999 } });
  assert.equal(rs.total, 0);
  assert.equal(sum(pct.lines, l => l.amount), 187200);
});

test('unknown products and empty quantities are skipped', () => {
  const c = priceCart([{ id: 'gone', qty: 1 }, { id: 'bag', qty: 0 }, { id: 'bag', qty: 1 }], db(), { now });
  assert.equal(c.lines.length, 1); assert.equal(c.total, 8000);
});

test('share always adds up, even with awkward weights', () => {
  for (const [t, w] of [[100, [1, 1, 1]], [7, [3, 0, 9, 1]], [0, [1, 2]], [99999, [199, 23, 57, 1]], [5, [0, 0]]])
    assert.equal(sum(share(t, w)), t);
});

test('VAT is taken from inside the price', () => {
  assert.equal(vatInside(118000, 18), 18000); assert.equal(vatInside(5000, 0), 0);
});

test('delivery: near, far, free over the limit, free to collect', () => {
  const s = { freeOver: 50000, nearDistricts: ['Colombo'], feeNear: 450, feeFar: 850 };
  assert.equal(deliveryFee(9000, { method: 'courier', district: 'Colombo' }, s), 450);
  assert.equal(deliveryFee(9000, { method: 'courier', district: 'Jaffna' }, s), 850);
  assert.equal(deliveryFee(50000, { method: 'courier', district: 'Jaffna' }, s), 0);
  assert.equal(deliveryFee(9000, { method: 'pickup' }, s), 0);
  assert.equal(deliveryFee(0, { method: 'courier', district: 'Jaffna' }, s), 0);
  const always = { ...s, freeOver: 0 };                                              // 0 means the shop always charges
  assert.equal(deliveryFee(900000, { method: 'courier', district: 'Jaffna' }, always), 850);
  assert.equal(freeFor(900000, always), false); assert.equal(freeFor(50000, s), true); assert.equal(freeFor(49999, s), false);
});

test('the cart hints when one more item completes a bundle', () => {
  const h = almostBundles([{ id: 'lap', qty: 1 }, { id: 'bag', qty: 1 }], db([B]), now);
  assert.equal(h.length, 1); assert.equal(h[0].missing.id, 'mou'); assert.equal(h[0].saving, 30000);
  assert.equal(almostBundles([], db([B]), now).length, 0);
});

test('random carts: totals are whole rupees, never above list price, and lines add up', () => {
  let s = 7; const r = n => (s = s * 16807 % 2147483647) % n;
  for (let k = 0; k < 400; k++) {
    const d = db([
      { ...B, value: 150000 + r(80000) }, { ...P10, value: r(40) }, { ...C5, value: r(25) },
      { id: 'b2', name: 'Pair', kind: 'bundle', items: [{ id: 'gpu', qty: 1 }, { id: 'mou', qty: 1 }], type: 'percent', value: r(30) },
    ]);
    const lines = ['lap', 'bag', 'mou', 'gpu', 'mou'].map(id => ({ id, qty: r(4) }));
    const c = priceCart(lines, d, { now, fee: r(2) * 450, manual: r(3) ? null : { type: 'percent', value: r(15) } });
    const single = sum(c.lines, l => offer(l.p, d, now).price * l.qty);
    assert.ok(Number.isInteger(c.total));
    assert.equal(sum(c.lines, l => l.amount), c.subtotal);
    assert.ok(c.subtotal <= single, 'never dearer than separate offers');
    assert.ok(c.lines.every(l => l.amount >= 0));
  }
});
