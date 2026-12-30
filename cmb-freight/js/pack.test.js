import test from 'node:test';
import assert from 'node:assert/strict';
import { pack, choose, BOXES, volume } from './pack.js';
import { PORTS, seaMiles, airMiles } from './lanes.js';
const many = (n, l, w, h, kg, o = {}) => Array.from({ length: n }, () => ({ l, w, h, kg, ...o })), car = { top: false };
const LOADS = { cartons: many(300, .6, .4, .4, 12), pallets: many(21, 1.2, 1, 1.1, 450), mix: [...many(1, 4.5, 1.8, 1.5, 1300, car), ...many(60, .6, .4, .4, 12), ...many(8, .6, .6, .9, 210)], heavy: many(40, 1.2, 1, .9, 1400) };
for (const [name, load] of Object.entries(LOADS)) for (const id in BOXES) test(`${name} in ${BOXES[id].name}: inside, apart, supported, within the weight`, () => {
  const b = BOXES[id], { placed: P, left, kg } = pack(load, b), e = 1e-5; assert.equal(P.length + left.length, load.length); assert.ok(kg <= b.kg);
  P.forEach((p, i) => { assert.ok(p.x >= 0 && p.y >= 0 && p.z >= 0 && p.x + p.l <= b.L + e && p.y + p.h <= b.H + e && p.z + p.w <= b.W + e); let under = 0;
    P.forEach((q, j) => { if (i === j) return; const ox = Math.min(p.x + p.l, q.x + q.l) - Math.max(p.x, q.x), oz = Math.min(p.z + p.w, q.z + q.w) - Math.max(p.z, q.z), oy = Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y); assert.ok(!(ox > e && oy > e && oz > e), 'overlap'); if (ox > e && oz > e && Math.abs(q.y + q.h - p.y) < 1e-3) { assert.notEqual(q.top, false, 'nothing stands on a car'); under += ox * oz; } }); if (p.y > e) assert.ok(under >= p.l * p.w * .7 - e, 'floating'); });
});
test('takes the smallest container that holds everything', () => { assert.equal(choose(many(4, 1.2, 1, 1.1, 450)).id, '20'); assert.equal(choose(many(2, 4.5, 1.8, 1.5, 1300, car)).id, '40'); assert.ok(choose(many(3, 4.5, 1.8, 1.5, 1300, car)).left.length === 1); assert.equal(choose([]).placed.length, 0); });
test('lanes are longer than the straight line, and near published distances', () => { for (const p of PORTS) assert.ok(seaMiles(p) >= airMiles(p) - 1, p.place); const near = (n, d, k = .07) => assert.ok(Math.abs(seaMiles(PORTS.find(p => p.place === n)) / d - 1) < k, `${n} ${seaMiles(PORTS.find(p => p.place === n))}`); near('Singapore', 1570); near('Rotterdam', 6720); near('Mumbai', 890); near('Shanghai', 3740); });
