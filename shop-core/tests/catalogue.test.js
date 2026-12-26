import { test } from 'node:test';
import assert from 'node:assert/strict';
import { search, filter, sort, nextDelivery, span, instalment, check, clash, repair, power, partsFor } from '../catalogue.js';

const P = (id, o) => ({ id, name: id, uses: [], specs: [], stock: 5, pop: 50, price: 1000, ...o });
const parts = [
  P('AM5 chip', { price: 118000, fit: { slot: 'cpu', socket: 'AM5', mem: 'DDR5', watts: 65 } }), P('Big AM5 chip', { price: 229000, fit: { slot: 'cpu', socket: 'AM5', mem: 'DDR5', watts: 170 } }), P('AM4 chip', { price: 42000, fit: { slot: 'cpu', socket: 'AM4', mem: 'DDR4', watts: 65 } }),
  P('AM5 board', { price: 139000, fit: { slot: 'board', socket: 'AM5', mem: 'DDR5' } }), P('AM4 board', { price: 27000, fit: { slot: 'board', socket: 'AM4', mem: 'DDR4' } }),
  P('DDR5', { price: 64000, fit: { slot: 'ram', mem: 'DDR5' } }), P('DDR4', { price: 17000, fit: { slot: 'ram', mem: 'DDR4' } }),
  P('Card', { price: 465000, fit: { slot: 'gpu', watts: 360 } }), P('Small card', { price: 78000, fit: { slot: 'gpu', watts: 200 } }),
  P('Small cooler', { price: 14000, fit: { slot: 'cooler', cools: 150 } }), P('Big cooler', { price: 52000, fit: { slot: 'cooler', cools: 300 } }),
  P('650', { price: 23000, fit: { slot: 'psu', power: 650 } }), P('850', { price: 43000, fit: { slot: 'psu', power: 850 } }), P('850 sold out', { price: 24000, stock: 0, fit: { slot: 'psu', power: 850 } }),
];
const db = { products: Object.fromEntries(parts.map(p => [p.id, p])), collections: [], discounts: [] }, g = id => db.products[id];

test('search puts names that start with the words first, and looks inside the details', () => {
  const list = [P('Desk lamp for HP', { pop: 99 }), P('HP 14 laptop'), P('Mouse', { specs: [['Works with', 'HP']] })];
  assert.deepEqual(search(list, 'hp').map(p => p.name), ['HP 14 laptop', 'Desk lamp for HP', 'Mouse']);
  assert.deepEqual(search(list, '  '), []);
});
test('filters combine, and price uses today’s offer', () => {
  const list = [P('a', { cat: 'x', brand: 'HP', uses: ['study'], price: 1000 }), P('b', { cat: 'x', brand: 'Dell', uses: ['work'], price: 900, stock: 0 }), P('c', { cat: 'y', brand: 'HP', uses: ['study'] })];
  const d = { products: {}, collections: [], discounts: [{ id: 'o', kind: 'product', ids: ['a'], type: 'percent', value: 20 }] };
  assert.deepEqual(filter(list, d, { cat: 'x', max: 850 }).map(p => p.id), ['a']);
  assert.deepEqual(filter(list, d, { brands: ['HP', 'Dell'], stock: true }).map(p => p.id), ['a', 'c']);
  assert.deepEqual(filter(list, d, { sale: true }).map(p => p.id), ['a']);
  assert.deepEqual(sort(list, d, 'low').map(p => p.id), ['a', 'b', 'c']);
  assert.equal(sort(list, d).at(-1).id, 'b', 'sold out goes last');
});
test('delivery promise respects the 3 pm cut-off and Sundays (Colombo time)', () => {
  const sl = s => Date.parse(s + '+05:30');
  assert.deepEqual((({ left, day }) => ({ left, day }))(nextDelivery(sl('2026-12-22T13:30:00'))), { left: 90, day: 'tomorrow' });       // Tuesday
  assert.deepEqual((({ left, day }) => ({ left, day }))(nextDelivery(sl('2026-12-22T15:00:00'))), { left: null, day: 'on Thursday' });
  assert.deepEqual((({ left, day }) => ({ left, day }))(nextDelivery(sl('2026-12-26T10:00:00'))), { left: 300, day: 'on Monday' });       // Saturday
  assert.deepEqual((({ left, day }) => ({ left, day }))(nextDelivery(sl('2026-12-27T10:00:00'))), { left: null, day: 'on Tuesday' });     // Sunday
  assert.equal(span(125), '2 h 5 min'); assert.equal(span(40), '40 min');
});
test('instalments never add up to less than the price', () => { for (const price of [9900, 239000, 1150000]) for (const plan of [[3, 0], [6, 0], [12, 6], [24, 11]]) assert.ok(instalment(price, plan) * plan[0] >= price); });
test('the builder spots a wrong socket, memory type, cooler and power supply', () => {
  const good = { cpu: g('AM5 chip'), board: g('AM5 board'), ram: g('DDR5'), gpu: g('Small card'), cooler: g('Small cooler'), psu: g('650') };
  assert.deepEqual(check(good), []);
  assert.deepEqual(check({ ...good, cpu: g('AM4 chip') }).map(i => i.slot), ['board']);
  assert.deepEqual(check({ ...good, ram: g('DDR4') }).map(i => i.slot), ['ram']);
  assert.deepEqual(check({ ...good, cpu: g('Big AM5 chip') }).map(i => i.slot), ['cooler']);
  assert.deepEqual(check({ ...good, gpu: g('Card') }).map(i => i.slot), ['psu']);
  assert.equal(power({ ...good, gpu: g('Card') }).need, 700);
});
test('a part is only blamed for problems it causes itself', () => {
  const broken = { cpu: g('AM5 chip'), board: g('AM4 board'), ram: g('DDR4'), gpu: g('Small card'), cooler: g('Small cooler'), psu: g('650') };
  assert.equal(clash(broken, 'cooler', g('Big cooler')), '');
  assert.match(clash(broken, 'ram', g('DDR5')), /DDR4/);
  assert.equal(clash(broken, 'cpu', g('AM4 chip')), '');
});
test('“fix it” always ends with a build that works, using parts in stock', () => {
  for (const cpu of partsFor(db, 'cpu')) for (const board of partsFor(db, 'board')) for (const ram of partsFor(db, 'ram')) for (const gpu of partsFor(db, 'gpu')) for (const cooler of partsFor(db, 'cooler')) for (const psu of partsFor(db, 'psu')) {
    const b = repair({ cpu, board, ram, gpu, cooler, psu }, db);
    assert.deepEqual(check(b), []); assert.equal(b.cpu, cpu, 'the processor you chose stays'); assert.equal(b.gpu, gpu, 'so does the graphics card');
    if (b.psu !== psu) assert.ok(b.psu.stock > 0);
  }
});

test('every photo in every shop has a credit, and every credit has its photo', async () => {
  const { readFileSync, readdirSync } = await import('node:fs'), root = new URL('../../', import.meta.url);
  for (const shop of ['arcfield', 'lumora', 'orbyte']) {
    const rows = readFileSync(new URL(`${shop}-computers/CREDITS.md`, root), 'utf8').split('\n').map(l => l.match(/^\| (.+?) \| (.+?) \| (https:\S+) \|$/)).filter(Boolean);
    const named = new Set(rows.flatMap(r => [...r[1].matchAll(/`([^`]+)`/g)].map(m => m[1]))), all = readdirSync(new URL(`${shop}-computers/assets/`, root)), files = all.filter(f => !f.includes('@s'));
    assert.deepEqual(files.filter(f => f.endsWith('.webp') && !all.includes(f.replace('.webp', '@s.webp'))), [], `${shop}: small copies`);
    assert.deepEqual(files.filter(f => !named.has(f)), [], shop); assert.deepEqual([...named].filter(f => !files.includes(f)), [], shop); assert.ok(rows.every(r => r[2].trim()), shop);
  }
});
