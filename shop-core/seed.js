/* Builds the demo's starting point: the catalogue from <shop>/data.js plus about a month of made-up trading,
   dated back from today so the back office always looks alive. The same day always gives the same numbers. */
import { actions, DEFAULT_ROLES } from './store.js';
import { dayStart, DAY, colombo } from './format.js';
import { sum } from './pricing.js';

/* Made-up customers. The phone numbers cannot be dialled. A shop may bring its own `firms`. */
const PEOPLE = ['Nimal Perera', 'Fathima Rizwan', 'Kavindu Silva', 'Tharushi Fernando', 'Dinesh Kumaran', 'Ayesha Nazeer', 'Ruwan Jayasinghe', 'Priya Sivakumar', 'Hashan de Mel', 'Sanduni Wickrama', 'Imran Cader', 'Malsha Gunaratne', 'Arjun Selvam', 'Dilini Karunaratne', 'Shehan Peiris', 'Zainab Farook', 'Chamara Bandara', 'Nethmi Rajapaksha', 'Suresh Nadarajah', 'Amaya Senanayake', 'Yusuf Hameed', 'Piumi Dissanayake', 'Lahiru Weerasekara', 'Keerthana Raj'];
const FIRMS = ['Blue Lagoon Travels', 'Kandy Road Dental', 'Sagara Printers', 'Nila Accounting', 'Westgate Academy'];
const PLACES = [['Colombo', 'Temple Road, Colombo 05'], ['Colombo', 'Station Road, Dehiwala'], ['Gampaha', 'Church Street, Negombo'], ['Gampaha', 'Main Street, Kiribathgoda'], ['Kandy', 'Peradeniya Road, Kandy'], ['Galle', 'Lighthouse Street, Galle'], ['Jaffna', 'Hospital Road, Jaffna'], ['Kurunegala', 'Lake Road, Kurunegala'], ['Matara', 'Beach Road, Matara'], ['Kalutara', 'Old Road, Panadura'], ['Batticaloa', 'Bar Road, Batticaloa'], ['Anuradhapura', 'New Town, Anuradhapura']];

export const DISTRICTS = ['Ampara', 'Anuradhapura', 'Badulla', 'Batticaloa', 'Colombo', 'Galle', 'Gampaha', 'Hambantota', 'Jaffna', 'Kalutara', 'Kandy', 'Kegalle', 'Kilinochchi', 'Kurunegala', 'Mannar', 'Matale', 'Matara', 'Monaragala', 'Mullaitivu', 'Nuwara Eliya', 'Polonnaruwa', 'Puttalam', 'Ratnapura', 'Trincomalee', 'Vavuniya'];

const SETTINGS = { vat: 18, freeOver: 50000, nearDistricts: ['Colombo', 'Gampaha'], feeNear: 450, feeFar: 850, codLimit: 100000, erp: true, footer: 'Thank you. Please keep this receipt for your warranty.' };

function dice(text) {
  let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const next = () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  return { next, int: (a, b) => a + Math.floor(next() * (b - a + 1)), pick: a => a[Math.floor(next() * a.length)], chance: p => next() < p };
}

export function seed(config, now = Date.now()) {
  const today = dayStart(now), r = dice(config.id + today);
  const s = {
    version: config.version, seededAt: now, touched: false, currency: config.currency, codes: config.codes, counters: { ...config.counters },
    categories: structuredClone(config.categories), products: {}, collections: structuredClone(config.collections), discounts: [],
    orders: [], returns: [], grns: [], ledger: [], repairs: [], log: [], suppliers: [...config.suppliers],
    users: structuredClone(config.users), roles: structuredClone(DEFAULT_ROLES), signedIn: config.users[0].id, settings: { ...SETTINGS, bank: `Sample Bank, Colombo 03\n${config.name}\nAccount 000 123 4567`, ...config.settings },
  };
  const target = {};
  config.products.forEach((p, i) => {
    target[p.id] = p.stock ?? 6;
    s.products[p.id] = { line: '', desc: '', specs: [], uses: [], imgs: [], reorder: 2, pop: 50, cost: Math.round(p.price * .84 / 10) * 10, ...structuredClone(p), sku: p.sku || `${config.codes.sku}-${1001 + i}`, stock: 1e6, added: today - (90 - i) * DAY };
  });
  s.counters.sku = 1000 + config.products.length;
  s.discounts = config.discounts.map(({ days, ...d }) => ({ active: true, ...structuredClone(d), ...(days ? { from: today - 2 * DAY, to: today + days * DAY } : {}), ...(d.rolls ? { to: today + d.rolls * DAY } : {}) }));

  /* ---- a month of sales ---- */
  const stocked = Object.values(s.products).filter(p => !p.service && !p.hidden && !p.toOrder), goods = stocked.filter(p => !p.single);     // of a `single` there was only ever one, and it is still here
  const weight = goods.map(p => p.pop * (p.price < 20000 ? 2.4 : p.price < 80000 ? 1.4 : p.price < 250000 ? .8 : .4)), totalW = sum(weight);
  const pickItem = () => { let x = r.next() * totalW; for (let i = 0; i < goods.length; i++) if ((x -= weight[i]) < 0) return goods[i]; return goods[0]; };
  const sets = s.discounts.filter(d => d.kind === 'bundle');
  const basket = () => { if (sets.length && r.chance(.08)) return r.pick(sets).items.map(i => ({ ...i })); const n = r.chance(.62) ? 1 : r.chance(.7) ? 2 : 3, m = new Map(); for (let i = 0; i < n; i++) { const p = pickItem(); m.set(p.id, p.price < 15000 && r.chance(.15) ? 2 : 1); } return [...m].map(([id, qty]) => ({ id, qty })); };
  const person = () => { const name = r.pick(PEOPLE); return { name, phone: `07${r.int(0, 8)} 000 ${String(r.int(0, 9999)).padStart(4, '0')}`, email: `${name.toLowerCase().split(' ')[0]}@example.com` }; };
  const till = s.users.find(u => u.role === 'cashier')?.name || s.users[0].name, boss = s.users.find(u => u.role === 'manager')?.name || s.users[0].name;

  const plan = [];
  for (let d = 30; d >= 0; d--) {
    const start = today - d * DAY, wd = colombo(start).wd, hours = config.stores[0].hours[wd];
    const web = Math.round((config.pace?.web || 3) * (.6 + r.next() * .9)), pos = hours ? Math.round((config.pace?.pos || 4) * (wd === 6 ? 1.5 : wd === 0 ? .6 : 1) * (.6 + r.next() * .8)) : 0;
    for (let i = 0; i < web; i++) plan.push([start + r.int(20, 1420) * 6e4, 'web']);
    for (let i = 0; i < pos; i++) plan.push([start + r.int(hours[0] + 10, hours[1] - 10) * 6e4, 'pos']);
  }
  /* Whatever the hour, the morning's orders have already come in. */
  for (const m of [16, 47, 95, 170]) if (now - m * 6e4 > today) plan.push([now - m * 6e4, 'web']);
  plan.filter(([at]) => at < now - 5 * 6e4).sort((a, b) => a[0] - b[0]).forEach(([at, where]) => {
    const made = config.toMake?.(r), lines = made || basket(), age = (now - at) / DAY, slow = made ? 17 * 24 : 0;      // hours on the bench first
    if (where === 'pos') {
      const firm = !made && r.chance(.06), pay = firm ? 'account' : r.chance(.55) ? 'cash' : 'card';
      const o = actions.sell(s, { lines, pay, tendered: 1e9, by: till, at, customer: firm ? { name: r.pick(config.firms || FIRMS), phone: '011 000 0000' } : made || r.chance(.4) ? person() : {} });
      if (pay === 'cash') o.tendered = Math.ceil(o.total / 5000) * 5000;
      if (firm && age > 12) { o.paid = o.total; o.paidAt = at + 9 * DAY; o.paidBy = 'bank'; }
      return;
    }
    const pickup = r.chance(.22), [district, road] = r.pick(PLACES), value = sum(lines, l => s.products[l.id].price * l.qty + (l.extra || 0));
    const pay = value < 90000 && r.chance(.4) ? 'cod' : r.chance(.66) ? 'card' : r.chance(.5) ? 'split' : 'bank';
    const o = actions.placeOrder(s, { at, lines, customer: person(), pay: { method: pay, ref: pay === 'card' ? 'Visa ending 4242' : '' }, delivery: pickup ? { method: 'pickup', store: 0 } : { method: 'courier', district, address: `No. ${r.int(3, 180)}, ${road}` } });
    const step = (status, h, by) => { if (at + h * 36e5 < now) { o.status = status; o.steps.push({ s: status, at: Math.round(at + h * 36e5), by }); } };
    if (r.chance(.03) && age > 2) { o.lines.forEach(l => s.ledger.push({ at: at + 36e5, id: l.id, qty: l.qty, type: 'cancel', ref: o.no, by: boss, note: 'Order cancelled' })); o.status = 'cancelled'; o.refunded = o.paid; o.steps.push({ s: 'cancelled', at: at + 36e5, by: boss }); return; }
    if (pay === 'bank' && age > .6) { o.paid = o.total; o.paidAt = at + 5 * 36e5; o.paidBy = 'bank'; }
    if (pay !== 'bank' || o.paid) { step('packed', slow + 5 + r.next() * 5, boss); if (!pickup && o.status === 'packed') step('sent', slow + 14 + r.next() * 8, boss); if (o.status !== 'new') step('done', slow + (pickup ? 28 : 46 + r.next() * 16), pickup ? till : 'Courier'); }
    if (o.status === 'done') o.paid = o.total;
  });

  /* ---- a few returns ---- */
  const past = s.orders.filter(o => o.status === 'done' && now - o.at > 4 * DAY && now - o.at < 24 * DAY && o.lines[0].list < 90000 && !o.lines[0].group);
  [['Changed their mind', true], ['Faulty', false], ['Wrong item bought', true]].map(([reason, restock], i) => ({ reason, restock, o: past[Math.floor(past.length * (i + .5) / 3)], days: 2 + i })).filter(x => x.o)
    .map(x => ({ ...x, at: x.o.at + x.days * DAY })).sort((a, b) => a.at - b.at).forEach(({ o, reason, restock, at }) => {
      if (!o.returned) actions.takeReturn(s, { no: o.no, items: [{ line: 0, qty: 1, restock }], refund: o.pay === 'cash' ? 'cash' : 'card', reason, by: boss, at });
    });
  s.returns.sort((a, b) => b.at - a.at);

  /* ---- goods received, sized so that every balance works out ---- */
  const soldAfter = (id, at) => -sum(s.ledger.filter(e => e.id === id && e.at > at), e => e.qty);
  config.suppliers.slice(0, 5).map((supplier, i) => [supplier, i]).reverse().forEach(([supplier, i]) => {
    const at = today - (3 + i * 5) * DAY + (10 * 60 + r.int(0, 200)) * 6e4, lines = [];
    for (const p of stocked.filter((p, k) => (config.from ? config.from(p) : k % 5) === i)) {
      const max = target[p.id] + soldAfter(p.id, at), qty = Math.min(max, r.int(2, 10));
      if (qty > 0 && lines.length < 7) lines.push({ id: p.id, sku: p.sku, name: p.name, qty, cost: p.cost, before: p.cost, after: p.cost });
    }
    if (!lines.length || at > now) return;
    const no = `${config.codes.grn}-${String(++s.counters.grn).padStart(4, '0')}`;
    s.grns.push({ no, at, supplier, ref: `${supplier.slice(0, 2).toUpperCase()}${r.int(1000, 9999)}`, lines, total: sum(lines, l => l.qty * l.cost), by: s.users.find(u => u.role === 'stock')?.name || boss });
    lines.forEach(l => s.ledger.push({ at, id: l.id, qty: l.qty, type: 'grn', ref: no, by: s.users.find(u => u.role === 'stock')?.name || boss, note: supplier }));
  });
  s.grns.sort((a, b) => b.at - a.at);

  /* ---- opening stock, then running balances ---- */
  const first = today - 31 * DAY;
  for (const p of Object.values(s.products)) {
    if (p.service) { p.stock = 0; continue; }
    const moved = sum(s.ledger.filter(e => e.id === p.id), e => e.qty);
    s.ledger.push({ at: first, id: p.id, qty: target[p.id] - moved, type: 'opening', ref: '', by: s.users[0].name, note: 'Opening stock' });
    p.stock = target[p.id];
  }
  s.ledger.sort((a, b) => a.at - b.at);
  const bal = {}; for (const e of s.ledger) e.bal = bal[e.id] = (bal[e.id] || 0) + e.qty;

  /* Jobs that came with an order: the older the order, the further along the bench. Then every job gets its number by date. */
  const DAYS = [0, 1, 3, 7, 15];
  for (const j of s.repairs) {
    const o = s.orders.find(o => o.no === j.order), age = (now - j.at) / DAY;
    for (let i = 1; i < 5; i++) if (age > DAYS[i]) { j.step = i; j.notes.unshift({ at: j.at + DAYS[i] * DAY, by: boss, text: config.benchNotes[i - 1] }); }
    j.done = o.channel === 'web' ? !['new', 'packed'].includes(o.status) : age > 19;
  }
  const jobs = s.repairs;
  s.repairs = config.repairs.map(({ days, ...x }) => ({ quote: 0, phone: '077 000 0000', ...x, at: now - days * DAY, notes: x.notes.map(([ago, text], i) => ({ at: now - ago * DAY, by: i % 2 ? till : boss, text })) }));
  if (config.toMake) s.repairs = [...jobs, ...s.repairs].sort((a, b) => a.at - b.at).map((r, i, l) => ({ ...r, no: `${config.codes.repair}-${String(s.counters.repair - l.length + 1 + i).padStart(4, '0')}` })).reverse();
  s.log.sort((a, b) => b.at - a.at); s.log.length = Math.min(s.log.length, 60);
  s.touched = false;                      // building the month is not a visitor's change
  return s;
}
