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
  for (const shop of ['arcfield-computers', 'lumora-computers', 'orbyte-computers', 'nila-gems']) {
    const rows = readFileSync(new URL(`${shop}/CREDITS.md`, root), 'utf8').split('\n').map(l => l.match(/^\| (.+?) \| (.+?) \| (https:\S+) \|$/)).filter(Boolean);
    const named = new Set(rows.flatMap(r => [...r[1].matchAll(/`([^`]+)`/g)].map(m => m[1]))), all = readdirSync(new URL(`${shop}/assets/`, root)), files = all.filter(f => !f.includes('@s'));
    assert.deepEqual(files.filter(f => f.endsWith('.webp') && !all.includes(f.replace('.webp', '@s.webp'))), [], `${shop}: small copies`);
    assert.deepEqual(files.filter(f => !named.has(f)), [], shop); assert.deepEqual([...named].filter(f => !files.includes(f)), [], shop); assert.ok(rows.every(r => r[2].trim()), shop);
  }
});

/* ---------- nila-gems: pictures and stones ---------- */
/* The size of a WebP file, from its first bytes. */
const webp = b => { const kind = b.toString('latin1', 12, 16); return kind === 'VP8X' ? [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1] : kind === 'VP8L' ? [(b.readUInt32LE(21) & 0x3fff) + 1, (b.readUInt32LE(21) >> 14 & 0x3fff) + 1] : [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]; };
test('Nila tells the browser the true width of every photograph, and its true shape', async () => {
  const { readFileSync, readdirSync } = await import('node:fs'), dir = new URL('../../nila-gems/assets/', import.meta.url), { default: cfg, WIDE } = await import('../../nila-gems/data.js'), size = n => webp(readFileSync(new URL(`${n}.webp`, dir)));
  const stones = new Set(cfg.products.filter(p => p.cat === 'stones').flatMap(p => [p.img])), light = /^(hand|light-|icon)/, wrong = [];
  for (const f of readdirSync(dir).filter(f => f.endsWith('.webp') && !f.includes('@s'))) { const n = f.slice(0, -5); if (stones.has(n) || light.test(n)) continue; const [w, h] = size(n), told = WIDE[n] || (w >= h ? 1400 : 1400 * w / h); if (Math.abs(told - w) > w * .01) wrong.push(`${n} is ${w} wide, not ${Math.round(told)}`); }
  assert.deepEqual(wrong, []); assert.deepEqual(Object.keys(WIDE).filter(n => !readdirSync(dir).includes(`${n}.webp`)), [], 'no width for a photo that is gone');
  assert.deepEqual(cfg.products.filter(p => p.ar && p.img).filter(p => { const [w, h] = size(p.img); return Math.abs(p.ar - w / h) > .02; }).map(p => `${p.id}: ${p.ar}`), []);
});
test('every stone at Nila says what it is, in numbers that agree', async () => {
  const { default: cfg } = await import('../../nila-gems/data.js'), stones = cfg.products.filter(p => p.cat === 'stones'), say = (p, k) => p.specs.find(r => r[0] === k)?.[1]; assert.ok(stones.length > 30);
  for (const p of stones) { assert.equal(say(p, 'Weight'), `${p.ct.toFixed(2)} carats`, p.id); assert.equal(say(p, 'Size'), `${p.mm.join(' × ')} mm`, p.id); assert.equal(say(p, 'Colour').toLowerCase(), p.hue, p.id); assert.equal(say(p, 'Cut'), p.cut, p.id); assert.ok(p.mm[0] >= p.mm[1], `${p.id}: the longer side comes first`); assert.ok(p.name.includes(p.ct.toFixed(2)), p.id); assert.ok(p.price > p.cost && p.cost > 0, p.id); }
  assert.equal(new Set(cfg.products.map(p => p.id)).size, cfg.products.length); for (const c of cfg.collections) for (const id of c.ids || []) assert.ok(cfg.products.some(p => p.id === id), `${c.id}: ${id}`);
});
