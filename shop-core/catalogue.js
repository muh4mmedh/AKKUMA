/* Finding, filtering and advising: shared by the three storefronts, with no page code so it can be tested. */
import { offer, sum, round } from './pricing.js';
import { matches, colombo, dayStart, DAY, weekday } from './format.js';

export const haystack = p => [p.name, p.brand, p.line, p.sub, p.sku, ...(p.uses || []), ...(p.specs || []).map(x => x[1])].filter(Boolean).join(' ');

/* Search, best match first: names that start with the words, then names, then anything else in the details. */
export function search(list, q) {
  const text = q.trim().toLowerCase(); if (!text) return [];
  const score = p => { const n = p.name.toLowerCase(), b = (p.brand || '').toLowerCase(); return n.startsWith(text) ? 4 : b.startsWith(text) ? 3 : matches(n, text) ? 2 : matches(haystack(p), text) ? 1 : 0; };
  return list.map(p => ({ p, s: score(p) })).filter(x => x.s).sort((a, b) => b.s - a.s || b.p.pop - a.p.pop).map(x => x.p);
}

/* f: { cat, sub, brands: [], uses: [], max, stock, sale, q }  All conditions must hold; brands and uses are any-of. */
export function filter(list, db, f = {}) {
  let out = f.q ? search(list, f.q) : list;
  if (f.cat) out = out.filter(p => p.cat === f.cat);
  if (f.sub) out = out.filter(p => p.sub === f.sub);
  if (f.brands?.length) out = out.filter(p => f.brands.includes(p.brand));
  if (f.uses?.length) out = out.filter(p => f.uses.some(u => p.uses.includes(u)));
  if (f.max) out = out.filter(p => offer(p, db).price <= f.max);
  if (f.stock) out = out.filter(p => p.stock > 0);
  if (f.sale) out = out.filter(p => offer(p, db).saving > 0);
  return out;
}
export const SORTS = { popular: 'Most popular', low: 'Price, low to high', high: 'Price, high to low', new: 'Newest first', save: 'Biggest saving' };
export function sort(list, db, how = 'popular', keepOrder = false) {
  const price = p => offer(p, db).price;
  const by = { popular: (a, b) => (b.stock > 0 || !!b.toOrder) - (a.stock > 0 || !!a.toOrder) || b.pop - a.pop, low: (a, b) => price(a) - price(b), high: (a, b) => price(b) - price(a), new: (a, b) => b.added - a.added, save: (a, b) => offer(b, db).saving - offer(a, db).saving };
  return keepOrder && how === 'popular' ? list : [...list].sort(by[how] || by.popular);
}
/* Values and how many products have each, most common first. */
export function count(list, pick) {
  const m = new Map(); for (const p of list) for (const v of [].concat(pick(p) || [])) m.set(v, (m.get(v) || 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(b[0]));
}

/* ---------- delivery: orders before 3 pm, Monday to Saturday, go out the same day ---------- */
const CUT = 15 * 60;
export function nextDelivery(now = Date.now()) {
  const c = colombo(now), works = wd => wd !== 0;
  let out = dayStart(now), left = null;
  if (works(c.wd) && c.mins < CUT) left = CUT - c.mins; else { do out += DAY; while (!works(colombo(out).wd)); }
  let there = out + DAY; while (!works(colombo(there).wd)) there += DAY;
  const days = Math.round((there - dayStart(now)) / DAY);
  return { left, day: days === 1 ? 'tomorrow' : `on ${weekday(there)}`, at: there };
}
export const span = mins => mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins} min`;

/* ---------- card instalments: the bank's handling charge is added for the longer plans ---------- */
export const PLANS = [[3, 0], [6, 0], [12, 6], [24, 11]];
export const instalment = (price, [months, charge]) => Math.ceil(price * (1 + charge / 100) / months);

/* ---------- PC builder ---------- */
export const SLOTS = [['cpu', 'Processor'], ['board', 'Motherboard'], ['ram', 'Memory'], ['gpu', 'Graphics card'], ['ssd', 'Storage'], ['cooler', 'Cooler'], ['psu', 'Power supply'], ['case', 'Case']];
export const partsFor = (db, slot) => Object.values(db.products).filter(p => p.fit?.slot === slot && !p.hidden);

export function power(pick) {
  const draw = (pick.cpu?.fit.watts || 0) + (pick.gpu?.fit.watts || 0) + 80;
  return { draw, need: Math.ceil(draw * 1.3 / 50) * 50, have: pick.psu?.fit.power || 0 };
}
/* What is wrong with a build, and which slot to change. An empty list means it all fits. */
export function check(pick) {
  const { cpu, board, ram, gpu, cooler, psu } = pick, out = [], w = power(pick);
  if (cpu && board && cpu.fit.socket !== board.fit.socket) out.push({ slot: 'board', text: `The ${cpu.name} needs an ${cpu.fit.socket} board, and the ${board.name} is ${board.fit.socket}.` });
  if (board && ram && board.fit.mem !== ram.fit.mem) out.push({ slot: 'ram', text: `The ${board.name} takes ${board.fit.mem} memory, not ${ram.fit.mem}.` });
  if (cpu && cooler && cooler.fit.cools < cpu.fit.watts) out.push({ slot: 'cooler', text: `The ${cooler.brand ? cooler.name : cooler.name.toLowerCase()} is too small for a ${cpu.fit.watts}W processor.` });
  if (psu && w.have < w.need) out.push({ slot: 'psu', text: `This build needs a ${w.need}W power supply, and this one gives ${w.have}W.` });
  if (cpu && !gpu && cpu.fit.graphics === false) out.push({ slot: 'gpu', text: `The ${cpu.name} has no graphics of its own, so it needs a graphics card.` });
  return out;
}
/* Would this part cause a new problem in this build? Returns the reason, or an empty string. */
export function clash(pick, slot, p) {
  const before = new Set(check({ ...pick, [slot]: null }).map(i => i.text));
  return check({ ...pick, [slot]: p }).find(i => !before.has(i.text))?.text || '';
}
/* Swap whatever does not fit for the closest-priced part that does, until the build works. */
export function repair(pick, db) {
  let b = { ...pick };
  for (let n = 0; n < 8; n++) {
    const issue = check(b)[0]; if (!issue) return b;
    const now = b[issue.slot]?.price || 0;
    const fits = partsFor(db, issue.slot).filter(p => (p.stock > 0 || p.toOrder) && !check({ ...b, [issue.slot]: p }).some(i => i.slot === issue.slot));
    if (!fits.length) return b;
    b = { ...b, [issue.slot]: fits.sort((x, y) => Math.abs(x.price - now) - Math.abs(y.price - now))[0] };
  }
  return b;
}
export const buildPrice = (pick, db) => sum(Object.values(pick).filter(Boolean), p => offer(p, db).price);
export const nice = n => round(n, 100);
