/* The shop's data and everything that can happen to it.
   Every action runs on a copy: if anything is wrong it throws a Problem and nothing changes.
   Stock only ever moves through the ledger, so stock on hand always equals the sum of its movements. */
import { priceCart, offer, sum, vatInside, deliveryFee } from './pricing.js';
import { seed } from './seed.js';
import { dayStart, plural } from './format.js';

/* Why something could not be done. `fields` has the message for each box of the form; what belongs to no box is under `form`. */
export class Problem extends Error { constructor(message, field, fields = { [field || 'form']: message }) { super(message); Object.assign(this, { name: 'Problem', field, fields }); } }
const need = (ok, message, field) => { if (!ok) throw new Problem(message, field); };
/* The boxes of one form, in the order they stand on the page, so that every mistake is told at once. */
function check(...boxes) {
  const bad = boxes.filter(([ok]) => !ok), fields = {}; if (!bad.length) return;
  for (const [, message, field = 'form'] of bad) fields[field] ??= message;
  throw new Problem(bad[0][1], bad[0][2], fields);
}
const phoneBox = phone => [/^(\+?94|0)\d{9}$/.test((phone || '').replace(/[\s-]/g, '')), 'Enter a Sri Lankan phone number, for example 077 123 4567.', 'phone'];

export const RIGHTS = [
  ['sell', 'Sell at the counter (POS)', 'Sales'],
  ['discount', 'Give a discount by hand', 'Sales'],
  ['orders', 'Handle online orders', 'Sales'],
  ['invoices', 'See invoices and take payments', 'Sales'],
  ['returns', 'Process returns and refunds', 'Sales'],
  ['repairs', 'Update repair jobs', 'Sales'],
  ['products', 'Edit products, photos and categories', 'Catalogue'],
  ['prices', 'Change prices and discounts', 'Catalogue'],
  ['stock', 'Receive goods and adjust stock', 'Stock'],
  ['cost', 'See cost prices and profit', 'Reports'],
  ['reports', 'See sales figures', 'Reports'],
  ['users', 'Manage users, rights and settings', 'Admin'],
];
const all = RIGHTS.map(r => r[0]);
export const DEFAULT_ROLES = {
  owner: { name: 'Owner', rights: all, locked: true },
  manager: { name: 'Manager', rights: all.filter(r => r !== 'users') },
  cashier: { name: 'Cashier', rights: ['sell', 'orders', 'invoices', 'repairs'] },
  stock: { name: 'Stock keeper', rights: ['products', 'stock'] },
};

export const ORDER_STEPS = {
  courier: [['new', 'Received'], ['packed', 'Packed'], ['sent', 'With the courier'], ['done', 'Delivered']],
  pickup: [['new', 'Received'], ['packed', 'Ready to collect'], ['done', 'Collected']],
};
export const PAY = { card: 'Card', cod: 'Cash on delivery', bank: 'Bank transfer', split: 'Pay in 3', cash: 'Cash', account: 'On account' };
export const WAYS = ['card', 'split', 'cod', 'bank'];           // ways to pay on the website
export const waysOf = settings => settings.ways || WAYS;
export const monthly = (amount, settings) => amount >= 30000 && waysOf(settings).includes('card');   // banks split card payments from this size
export const REPAIR_STEPS = ['Received', 'Diagnosed', 'Waiting for parts', 'Repairing', 'Ready to collect'];

/* What a shop calls things. A shop of another trade puts its own in `words` (nila-gems does); whatever it leaves out reads as it does here.
   `made` is true when something in the order still has to be made. */
const WORDS = {
  cart: 'cart', shelves: ['See all products', '#/shop'], set: 'Your PC build', parts: n => `${plural(n, 'part')}, show the list`, unset: 'Remove this build',
  courier: (made, free) => `Island-wide, 1 to 3 days${free ? ', free' : ''}`, pickup: () => 'Free, usually ready in 2 hours', arrives: () => 'in 1 to 3 days',
  track: 'Track an order or a repair', steps: REPAIR_STEPS, cost: 'Repair cost', bench: ['Repairs', 'wrench', 'Customers follow each job on the shop’s tracking page.'], mayBench: 'Update repair jobs', collected: '',
  book: 'Book in a repair', fault: 'What is wrong with it?', quote: 'Price for the repair', costs: 'The repair is', ready: ['repair to collect', 'repairs to collect'], used: 'Used in a repair', making: 'On the bench', follow: 'Follow job', begun: 'We have started on it.',
  brand: 'Brand', promise: 'Warranty', promised: '1 year', example: 'Ryzen 5, 16GB, 15.6 inch', spec: ['Memory', '16GB DDR5'], low: () => 2, rows: () => [], buy: ['Buy something in the shop', 'Your order prints on the till roll here.', '../#/shop'], among: ['from', 'every brand'], dearer: 'For when the dollar moves, or a supplier sends a new list.',
};
export const words = cfg => ({ ...WORDS, ...cfg?.words });
export const rightsOf = cfg => RIGHTS.map(r => r[0] === 'repairs' ? [r[0], words(cfg).mayBench, r[2]] : r);

/* Jobs on the bench that came with an order: a stone and the ring it goes into. The order is packed when they are ready. */
export const jobsOf = (s, o) => s.repairs.filter(r => r.order === o.no);
export const onBench = (s, o) => o.channel === 'web' && o.status === 'new' && jobsOf(s, o).some(r => r.step < 4);
export const packs = (s, r) => !!r.order && s.orders.find(o => o.no === r.order)?.channel === 'web';      // finished by packing its order, not by handing it over

/* Some browsers block storage. The demo then keeps its data in memory for this tab. */
function safeStorage() {
  try { const s = globalThis.localStorage; s.setItem('shop-demo:test', '1'); s.removeItem('shop-demo:test'); return s; }
  catch { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); } }; }
}
const store = safeStorage();

/* ---------- helpers that change a draft ---------- */
function nextNo(s, kind) { s.counters[kind] = (s.counters[kind] || 0) + 1; return `${s.codes[kind]}-${String(s.counters[kind]).padStart(4, '0')}`; }
const invoiceFor = no => `INV-${no.split('-').pop()}`;     // same digits as the order, so the two are easy to match

function move(s, id, qty, type, ref, by, note, at = Date.now()) {
  const p = s.products[id];
  if (!p || p.service || !qty) return;
  p.stock += qty;
  s.ledger.push({ at, id, qty, type, ref, by, note, bal: p.stock });
}

function note(s, by, text, at = Date.now()) { s.log.unshift({ at, by, text }); if (s.log.length > 200) s.log.length = 200; }

/* Lines as they are kept on an order: plain data that never changes when the catalogue does. */
export const freeze = lines => lines.map(l => ({
  id: l.id, sku: l.p.sku, name: l.p.name, note: l.note || '', group: l.group || '', qty: l.qty,
  list: l.list, amount: l.amount, cost: (l.p.cost || 0) + Math.round((l.extra || 0) * .82), offers: l.tags.map(t => t.name), by: l.tags.map(t => t.id), back: 0,
}));

/* What stops these lines from being sold, if anything. */
function shortOf(s, lines) {
  const want = {};
  for (const l of lines) want[l.id] = (want[l.id] || 0) + l.qty;
  for (const [id, qty] of Object.entries(want)) {
    const p = s.products[id];
    if (!p.service && !p.toOrder && p.stock < qty) return p.stock > 0 ? `Only ${p.stock} of ${p.name} left in stock.` : `${p.name} has just sold out.`;
  }
  return '';
}

/* What still has to be made goes to the bench by itself, with the number of its order. */
function toBench(s, lines, o, by) {
  for (const l of lines) if (l.p.bench) {
    const lead = lines.find(x => x.lead && x.group && x.group === l.group);
    s.repairs.unshift({ no: nextNo(s, 'repair'), at: o.at, customer: o.customer.name, phone: o.customer.phone || '', item: l.groupName || l.p.name, fault: [lead?.p.name, l.p.name, l.note].filter(Boolean).join(', '), step: 0, quote: 0, order: o.no, about: lead?.id || l.id, notes: [{ at: o.at, by, text: `Ordered with ${o.channel === 'web' ? o.no : o.inv}` }] });
  }
}
/* An order that moves takes its jobs along. */
function benchFollows(s, o, by, at) {
  for (const r of jobsOf(s, o)) {
    if (o.status !== 'cancelled' && r.step < 4) { r.step = 4; r.notes.unshift({ at, by, text: 'Finished and handed to packing' }); }
    if (o.status !== 'packed') r.done = true;
  }
}

/* ---------- actions ---------- */
export const actions = {
  /* Checkout on the website. */
  placeOrder(s, { lines, customer, delivery, pay, at = Date.now() }) {
    const quote = priceCart(lines, s, { now: at });
    need(quote.lines.length, 'Your cart is empty.');
    const fee = deliveryFee(quote.subtotal, delivery, s.settings), total = quote.subtotal + fee, short = shortOf(s, quote.lines);
    check(
      [customer?.name?.trim(), 'Enter your name.', 'name'],
      phoneBox(customer?.phone),
      [!customer?.email || /^\S+@\S+\.\S+$/.test(customer.email), 'Check the email address.', 'email'],
      [delivery.method !== 'courier' || delivery.address?.trim(), 'Enter the delivery address.', 'address'],
      [waysOf(s.settings).includes(pay.method), 'Choose another way to pay.', 'pay'],
      [pay.method !== 'cod' || total <= s.settings.codLimit, `Cash on delivery is for orders up to ${s.currency}\u00a0${s.settings.codLimit.toLocaleString('en-US')}.`, 'pay'],
      [!short, short],
    );
    const paid = pay.method === 'card' || pay.method === 'split';
    const no = nextNo(s, 'order');
    const o = {
      no, inv: invoiceFor(no), at, channel: 'web', customer: { ...customer, name: customer.name.trim() }, delivery, lines: freeze(quote.lines),
      gross: quote.gross, saving: quote.saving, fee, total, vat: vatInside(total, s.settings.vat),
      pay: pay.method, paid: paid ? total : 0, ref: pay.ref || '', status: 'new', steps: [{ s: 'new', at, by: 'Website' }],
    };
    o.lines.forEach(l => move(s, l.id, -l.qty, 'sale', no, 'Website', '', at));
    s.orders.unshift(o); s.touched = true;
    note(s, 'Website', `New order ${no} from ${o.customer.name}`, at); toBench(s, quote.lines, o, 'Website');
    return o;
  },

  /* A sale at the counter. */
  sell(s, { lines, customer = {}, pay, manual = null, tendered = 0, by, at = Date.now() }) {
    const quote = priceCart(lines, s, { now: at, manual });
    need(quote.lines.length, 'Add something to the sale first.');
    const total = quote.total, short = shortOf(s, quote.lines); need(!short, short);
    if (pay === 'cash') need(tendered >= total, 'The cash received is less than the total.', 'tendered');
    if (pay === 'account') need(customer.name?.trim(), 'Add the customer name to sell on account.', 'name');
    const no = nextNo(s, 'order');
    const o = {
      no, inv: invoiceFor(no), at, channel: 'pos', customer: { ...customer, name: customer.name?.trim() || 'Walk-in customer' }, delivery: { method: 'pickup' },
      lines: freeze(quote.lines), gross: quote.gross, saving: quote.saving, manual: quote.manual, fee: 0, total, vat: vatInside(total, s.settings.vat),
      pay, paid: pay === 'account' ? 0 : total, tendered: pay === 'cash' ? tendered : 0, status: 'done', steps: [{ s: 'done', at, by }], by,
      due: pay === 'account' ? at + 30 * 864e5 : null,
    };
    o.lines.forEach(l => move(s, l.id, -l.qty, 'sale', no, by, '', at));
    s.orders.unshift(o); s.touched = true;
    note(s, by, `Sold ${o.inv} at the counter`, at); toBench(s, quote.lines, o, by);
    return o;
  },

  setOrderStatus(s, { no, status, by, at = Date.now() }) {
    const o = s.orders.find(o => o.no === no); need(o, 'That order no longer exists.');
    need(o.status !== 'cancelled', 'This order was cancelled.');
    o.status = status; o.steps.push({ s: status, at, by }); benchFollows(s, o, by, at);
    if (status === 'done' && o.pay === 'cod') o.paid = o.total - (o.returned || 0);
    note(s, by, `${o.no} marked ${(ORDER_STEPS[o.delivery.method].find(x => x[0] === status) || ['', status])[1].toLowerCase()}`, at);
    s.touched = true; return o;
  },

  cancelOrder(s, { no, by, at = Date.now() }) {
    const o = s.orders.find(o => o.no === no); need(o, 'That order no longer exists.');
    need(o.status !== 'cancelled', 'This order is already cancelled.');
    need(o.status !== 'done', 'This order is finished. Use a sales return instead.');
    o.lines.forEach(l => move(s, l.id, l.qty, 'cancel', no, by, 'Order cancelled', at));
    o.status = 'cancelled'; o.refunded = o.paid; o.steps.push({ s: 'cancelled', at, by }); benchFollows(s, o, by, at);
    note(s, by, `Cancelled ${no} and put the items back in stock`, at);
    s.touched = true; return o;
  },

  takePayment(s, { no, by, method = 'bank', at = Date.now() }) {
    const o = s.orders.find(o => o.no === no); need(o, 'That invoice no longer exists.');
    need(due(o) > 0, 'This invoice is already paid.');
    o.paid += due(o); o.paidAt = at; o.paidBy = method;
    note(s, by, `Payment received for ${o.inv}`, at);
    s.touched = true; return o;
  },

  /* A sales return: refund what was really paid, and put good items back on the shelf.
     On an invoice that is still open the return comes off the bill first, and only the rest is paid back. */
  takeReturn(s, { no, items, refund, reason, by, at = Date.now() }) {
    const o = s.orders.find(o => o.no === no); need(o, 'That invoice no longer exists.');
    need(o.status !== 'cancelled', 'This order was cancelled, so there is nothing to return.');
    need(o.status === 'done', 'The customer does not have this order yet. Cancel it instead.');
    const chosen = items.filter(i => i.qty > 0); need(chosen.length, 'Choose at least one item to return.');
    const cn = nextNo(s, 'credit'), lines = [];
    for (const i of chosen) {
      const l = o.lines[i.line]; need(l, 'That item is not on this invoice.');
      need(i.qty <= l.qty - l.back, `Only ${l.qty - l.back} of ${l.name} can still be returned.`);
      const amount = paidFor(l, l.back + i.qty) - paidFor(l, l.back);
      l.back += i.qty;
      if (i.restock) move(s, l.id, i.qty, 'return', cn, by, reason, at);
      lines.push({ id: l.id, sku: l.sku, name: l.name, qty: i.qty, amount, restock: !!i.restock });
    }
    const total = sum(lines, l => l.amount), offBill = Math.min(due(o), total);
    const r = { no: cn, at, order: o.no, inv: o.inv, customer: o.customer.name, lines, total, offBill, paidBack: total - offBill, refund, reason, by };
    o.returned = (o.returned || 0) + total;
    s.returns.unshift(r); s.touched = true;
    note(s, by, `Return ${cn} against ${o.inv}`, at);
    return r;
  },

  /* Goods received note: stock goes up and the average cost is worked out again. */
  receive(s, { supplier, ref, lines, by, at = Date.now() }) {
    const ok = lines.filter(l => l.id && l.qty > 0);
    check([supplier?.trim(), 'Choose a supplier.', 'supplier'], [ok.length, 'Add at least one item with a quantity.'], [ok.every(l => s.products[l.id]), 'One of the products no longer exists.'], [ok.every(l => l.cost >= 0), 'Check the cost prices.']);
    const no = nextNo(s, 'grn');
    const kept = ok.map(l => {
      const p = s.products[l.id], on = Math.max(0, p.stock);
      const before = p.cost;
      p.cost = Math.round((on * (p.cost || 0) + l.qty * l.cost) / (on + l.qty));
      move(s, l.id, l.qty, 'grn', no, by, supplier, at);
      return { id: l.id, sku: p.sku, name: p.name, qty: l.qty, cost: l.cost, before, after: p.cost };
    });
    if (!s.suppliers.includes(supplier.trim())) s.suppliers.push(supplier.trim());
    const g = { no, at, supplier: supplier.trim(), ref: ref || '', lines: kept, total: sum(kept, l => l.qty * l.cost), by };
    s.grns.unshift(g); s.touched = true;
    note(s, by, `Received ${sum(kept, l => l.qty)} items from ${g.supplier} (${no})`, at);
    return g;
  },

  adjust(s, { id, qty, reason, text = '', by, at = Date.now() }) {
    const p = s.products[id]; need(p, 'Choose a product.', 'id');
    need(Number.isInteger(qty) && qty !== 0, 'Enter how many to add or take away.', 'qty');
    need(p.stock + qty >= 0, `There are only ${p.stock} in stock.`, 'qty');
    const no = nextNo(s, 'adjust');
    move(s, id, qty, 'adjust', no, by, text ? `${reason}: ${text}` : reason, at);
    note(s, by, `${qty > 0 ? 'Added' : 'Took out'} ${Math.abs(qty)} of ${p.name} (${reason.toLowerCase()})`, at);
    s.touched = true; return p;
  },

  saveProduct(s, { id, by, at = Date.now(), ...patch }) {
    const old = id ? s.products[id] : null;
    const p = { ...(old || {}), ...patch }; p.sku = (p.sku || '').trim() || old?.sku || '';
    check(
      [p.name?.trim(), 'Give the product a name.', 'name'],
      [Number.isFinite(p.price) && p.price >= 0, 'Enter a price.', 'price'],
      [!(patch.stock < 0), 'Stock cannot be below zero.', 'stock'],
      [s.categories.some(c => c.id === p.cat), 'Choose a category.', 'cat'],
      [!p.sku || !Object.values(s.products).some(x => x.id !== id && x.sku.toLowerCase() === p.sku.toLowerCase()), 'Another product already uses that item code.', 'sku'],
    );
    p.name = p.name.trim(); p.price = Math.round(p.price);
    if (old) {
      const stock = patch.stock; p.stock = old.stock;
      if (old.price !== p.price) note(s, by, `Changed ${p.name} from ${s.currency}\u00a0${old.price.toLocaleString('en-US')} to ${s.currency}\u00a0${p.price.toLocaleString('en-US')}`, at);
      else note(s, by, `Edited ${p.name}`, at);
      s.products[id] = p;
      if (Number.isInteger(stock) && stock !== old.stock) move(s, id, stock - old.stock, 'adjust', nextNo(s, 'adjust'), by, 'Stock count', at);
    } else {
      const base = p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
      let key = base, n = 2; while (s.products[key]) key = `${base}-${n++}`;
      const open = Math.max(0, Math.round(p.stock || 0));
      s.products[key] = { specs: [], uses: [], desc: '', line: '', cost: 0, reorder: 2, pop: 50, imgs: [], ...p, id: key, sku: p.sku || nextNo(s, 'sku'), stock: 0, added: at };
      move(s, key, open, 'opening', '', by, 'New product', at);
      note(s, by, `Added ${p.name}`, at);
      s.touched = true; return s.products[key];
    }
    s.touched = true; return s.products[id];
  },

  /* The dollar moved: change many prices at once and land on tidy numbers. */
  changePrices(s, { ids, percent, to = 100, by, at = Date.now() }) {
    const list = (ids || []).map(id => s.products[id]).filter(Boolean); need(list.length, 'Choose at least one product.', 'ids');
    need(percent && percent >= -50 && percent <= 100, 'Enter a percent between -50 and 100.', 'percent');
    const out = list.map(p => { const was = p.price; p.price = newPrice(was, percent, to); return { id: p.id, was, price: p.price }; });
    note(s, by, `${list.length} ${list.length === 1 ? 'price' : 'prices'} ${percent > 0 ? 'up' : 'down'} ${Math.abs(percent)}%`, at);
    s.touched = true; return out;
  },

  /* Puts exact prices back, for the Undo button. */
  setPrices(s, { prices, by, at = Date.now() }) {
    const ids = Object.keys(prices).filter(id => s.products[id]); ids.forEach(id => { s.products[id].price = Math.round(prices[id]); });
    note(s, by, `Put ${ids.length} ${ids.length === 1 ? 'price' : 'prices'} back`, at); s.touched = true; return ids.length;
  },

  removeProduct(s, { id, by }) {
    const p = s.products[id]; need(p, 'That product no longer exists.');
    p.hidden = true; note(s, by, `Took ${p.name} off the website`); s.touched = true; return p;
  },

  saveCategory(s, { id, name, img, by }) {
    need(name?.trim(), 'Give the category a name.', 'name');
    need(!s.categories.some(c => c.id !== id && c.name.toLowerCase() === name.trim().toLowerCase()), 'There is already a category with that name.', 'name');
    if (id) { const c = s.categories.find(c => c.id === id); need(c, 'That category no longer exists.'); c.name = name.trim(); if (img !== undefined) c.img = img; note(s, by, `Edited the ${c.name} category`); s.touched = true; return c; }
    const key = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const c = { id: s.categories.some(c => c.id === key) ? `${key}-${s.categories.length}` : key, name: name.trim(), img: img || '' }; s.categories.push(c); note(s, by, `Added the ${c.name} category`); s.touched = true; return c;
  },
  moveCategory(s, { id, by, step }) {
    const i = s.categories.findIndex(c => c.id === id), j = i + step;
    if (i < 0 || j < 0 || j >= s.categories.length) return null;
    [s.categories[i], s.categories[j]] = [s.categories[j], s.categories[i]]; s.touched = true; return true;
  },
  removeCategory(s, { id, by }) {
    const n = Object.values(s.products).filter(p => p.cat === id).length;
    need(!n, `Move the ${n} ${n === 1 ? 'product' : 'products'} in this category first.`);
    const c = s.categories.find(c => c.id === id); s.categories = s.categories.filter(c => c.id !== id); note(s, by, `Removed the ${c?.name} category`); s.touched = true; return true;
  },

  saveCollection(s, { id, name, blurb = '', ids = [], img, by }) {
    check([ids.length, 'Add at least one product.', 'ids'], [name?.trim(), 'Give the collection a name.', 'name']);
    const old = s.collections.find(c => c.id === id);
    if (old) { Object.assign(old, { name: name.trim(), blurb, ids }, img !== undefined && { img }); note(s, by, `Edited the ${old.name} collection`); s.touched = true; return old; }
    const c = { id: `col-${Date.now().toString(36)}`, name: name.trim(), blurb, ids, img: img || '' }; s.collections.push(c); note(s, by, `Added the ${c.name} collection`); s.touched = true; return c;
  },

  removeCollection(s, { id, by }) {
    const c = s.collections.find(c => c.id === id); need(c, 'That collection no longer exists.');
    const d = s.discounts.find(d => d.kind === 'collection' && d.collection === id); need(!d, `The ${d?.name} discount uses this collection. Delete the discount first.`);
    s.collections = s.collections.filter(x => x !== c); note(s, by, `Removed the ${c.name} collection`); s.touched = true; return true;
  },

  saveDiscount(s, { id, by, ...d }) {
    check(
      [d.kind !== 'product' || d.ids?.length, 'Choose at least one product.', 'ids'],
      [d.kind !== 'collection' || s.collections.some(c => c.id === d.collection), 'Choose a collection.', 'collection'],
      [d.kind !== 'bundle' || (d.items || []).reduce((n, i) => n + i.qty, 0) >= 2, 'A bundle needs at least two items.', 'items'],
      [d.value > 0, d.type !== 'price' ? 'Enter how much to take off.' : d.kind === 'bundle' ? 'Enter a price for the set.' : 'Enter the new price.', 'value'],
      [d.type !== 'percent' || d.value <= 90, 'Keep the discount at 90% or less.', 'value'],
      [d.name?.trim(), 'Give the discount a name.', 'name'],
      [!d.from || !d.to || d.to > d.from, 'The end date must be after the start date.', 'to'],
    );
    const old = s.discounts.find(x => x.id === id);
    if (old) { Object.assign(old, d, { name: d.name.trim() }); note(s, by, `Edited the ${old.name} discount`); s.touched = true; return old; }
    const n = { active: true, ...d, id: `d-${Date.now().toString(36)}${s.discounts.length}`, name: d.name.trim() }; s.discounts.unshift(n); note(s, by, `Added the ${n.name} discount`); s.touched = true; return n;
  },
  toggleDiscount(s, { id, by }) { const d = s.discounts.find(d => d.id === id); need(d, 'That discount no longer exists.'); d.active = d.active === false; note(s, by, `Turned ${d.active ? 'on' : 'off'} the ${d.name} discount`); s.touched = true; return d; },
  removeDiscount(s, { id, by }) { const d = s.discounts.find(d => d.id === id); s.discounts = s.discounts.filter(d => d.id !== id); note(s, by, `Deleted the ${d?.name} discount`); s.touched = true; return true; },

  addRepair(s, { customer, phone, item, fault, by, at = Date.now() }) {
    check([item?.trim(), 'Enter what they brought in.', 'item'], [customer?.trim(), 'Enter the customer name.', 'customer']);
    const r = { no: nextNo(s, 'repair'), at, customer: customer.trim(), phone: phone || '', item: item.trim(), fault: fault || '', step: 0, quote: 0, notes: [{ at, by, text: 'Booked in' }] };
    s.repairs.unshift(r); note(s, by, `Booked in ${r.no} for ${r.customer}`, at); s.touched = true; return r;
  },
  /* The same, from the website: any visitor may do it. */
  bookRepair(s, x) {
    check([x.item?.trim(), 'Tell us what you are bringing.', 'item'], [x.customer?.trim(), 'Enter your name.', 'customer'], phoneBox(x.phone));
    return actions.addRepair(s, { ...x, by: 'Website' });
  },
  updateRepair(s, { no, step, text, quote, done, by, at = Date.now() }, cfg) {
    const r = s.repairs.find(r => r.no === no), { steps, collected } = words(cfg); need(r, 'That repair no longer exists.');
    if (done) { r.done = true; r.notes.unshift({ at, by, text: collected }); note(s, by, `${no}: ${collected.toLowerCase()}`, at); }
    else if (step !== undefined && step !== r.step) { r.step = step; r.notes.unshift({ at, by, text: text || steps[step] }); note(s, by, `${no}: ${steps[step].toLowerCase()}`, at); }
    else if (text) r.notes.unshift({ at, by, text });
    if (quote !== undefined) r.quote = quote;
    s.touched = true; return r;
  },

  setRight(s, { role, right, on, by }, cfg) {
    const r = s.roles[role]; need(r, 'That role no longer exists.'); need(!r.locked, 'The owner always has every right.');
    r.rights = on ? [...new Set([...r.rights, right])] : r.rights.filter(x => x !== right);
    note(s, by, `${on ? 'Allowed' : 'Stopped'} ${r.name.toLowerCase()}s: ${rightsOf(cfg).find(x => x[0] === right)[1].toLowerCase()}`); s.touched = true; return r;
  },
  saveUser(s, { id, name, role, active = true, by }) {
    check([name?.trim(), 'Enter a name.', 'name'], [s.roles[role], 'Choose a role.', 'role']);
    const u = s.users.find(u => u.id === id);
    if (u) { need(!(u.role === 'owner' && (role !== 'owner' || !active) && s.users.filter(x => x.role === 'owner' && x.active).length === 1), 'Keep at least one owner.', 'role'); Object.assign(u, { name: name.trim(), role, active }); s.touched = true; return u; }
    const n = { id: `u-${Date.now().toString(36)}`, name: name.trim(), role, active: true }; s.users.push(n); note(s, by, `Added ${n.name} as ${s.roles[role].name.toLowerCase()}`); s.touched = true; return n;
  },
  saveSettings(s, { by, ...patch }) {
    if (patch.vat !== undefined) need(patch.vat >= 0 && patch.vat <= 50, 'Enter a VAT rate between 0 and 50.', 'vat');
    for (const k of ['freeOver', 'feeNear', 'feeFar', 'codLimit']) if (patch[k] !== undefined) need(Number.isFinite(patch[k]) && patch[k] >= 0, 'Enter an amount, or 0.', k);
    if (patch.ways) need(patch.ways.length, 'Leave at least one way to pay switched on.', 'ways');
    Object.assign(s.settings, patch); note(s, by, 'Changed the shop settings'); s.touched = true; return s.settings;
  },
};

/* Which right each action needs. The website's own checkout needs none. */
const GUARD = {
  sell: 'sell', setOrderStatus: 'orders', cancelOrder: 'orders', takePayment: 'invoices', takeReturn: 'returns', receive: 'stock', adjust: 'stock',
  changePrices: 'prices', setPrices: 'prices', removeCollection: 'prices', saveProduct: 'products', removeProduct: 'products', saveCategory: 'products', moveCategory: 'products', removeCategory: 'products', saveCollection: 'prices',
  saveDiscount: 'prices', toggleDiscount: 'prices', removeDiscount: 'prices', addRepair: 'repairs', updateRepair: 'repairs', setRight: 'users', saveUser: 'users', saveSettings: 'users',
};

/* What a customer still has to pay. Things they returned no longer count. */
export const due = o => o.status === 'cancelled' ? 0 : Math.max(0, o.total - (o.returned || 0) - o.paid);
export const newPrice = (price, percent, to = 100) => Math.max(to, Math.round(price * (1 + percent / 100) / to) * to);

/* What the first n units of a line cost, so that returning units one by one still adds up exactly. */
export const paidFor = (l, n) => Math.round(l.amount * n / l.qty);

/* Stock on hand must equal the sum of its ledger entries. Used by the tests. */
export function stockMismatch(s) {
  const t = {}; for (const e of s.ledger) t[e.id] = (t[e.id] || 0) + e.qty;
  return Object.values(s.products).filter(p => !p.service && (t[p.id] || 0) !== p.stock).map(p => ({ id: p.id, stock: p.stock, ledger: t[p.id] || 0 }));
}

/* Offers such as "today only" start again each day, so the demo always has some. */
function roll(s, now = Date.now()) {
  for (const d of s.discounts) if (d.rolls && d.to && now >= d.to) d.to = dayStart(now) + d.rolls * 864e5;
  return s;
}

/* ---------- the live store ---------- */
export function createStore(config, storage = store) {
  const KEY = `shop-demo:${config.id}`, subs = new Set();
  const fresh = () => seed(config);
  const read = () => {
    try {
      const s = JSON.parse(storage.getItem(KEY));
      if (!s || s.version !== config.version) return null;
      if (!s.touched && dayStart(s.seededAt) !== dayStart()) return null;    // untouched demo from another day: keep its dates fresh
      return roll(s);
    } catch { return null; }
  };
  let state = read() || fresh();
  const save = () => { try { storage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; } };
  const tell = () => subs.forEach(f => f(state));

  const api = {
    config,
    get: () => state,
    sub(f) { subs.add(f); return () => subs.delete(f); },
    user: () => state.users.find(u => u.id === state.signedIn) || state.users[0],
    can(right) { const u = api.user(); return !!state.roles[u.role]?.rights.includes(right); },
    signIn(id) { state = { ...state, signedIn: id }; save(); tell(); },
    act(name, payload = {}) {
      const guard = GUARD[name], u = api.user();
      if (guard && !api.can(guard)) throw new Problem(`${u.name} is signed in as ${state.roles[u.role].name.toLowerCase()} and does not have the right to do this.`);
      if (name === 'saveProduct' && payload.id && payload.price !== undefined && payload.price !== state.products[payload.id]?.price && !api.can('prices'))
        throw new Problem(`${u.name} can edit products but not prices.`);
      if (name === 'saveProduct' && payload.id && Number.isInteger(payload.stock) && payload.stock !== state.products[payload.id]?.stock && !api.can('stock'))
        throw new Problem(`${u.name} can edit products but not the stock.`);
      if (name === 'sell' && payload.manual?.value > 0 && !api.can('discount')) throw new Problem(`${u.name} does not have the right to give a discount by hand.`);
      state = read() || state;                                   // another tab may have changed something since
      const draft = structuredClone(state), result = actions[name](draft, guard ? { by: u.name, ...payload } : payload, config);
      const before = state; state = draft;
      if (!save()) { state = before; save(); throw new Problem('This browser has run out of room for the demo. Try a smaller photo, or reset the demo.'); }
      tell();
      return structuredClone(result);
    },
    /* The same checks as act(), without keeping the result. */
    tryOut(name, payload) { return actions[name](structuredClone(read() || state), payload); },
    reset() { try { storage.removeItem(KEY); } catch { /* private mode */ } state = fresh(); save(); tell(); },
    offer: p => offer(p, state),
  };
  if (typeof addEventListener === 'function') addEventListener('storage', e => {
    if (e.key !== KEY && e.key !== null) return;
    const s = read(); if (s) { state = s; tell(); }
  });
  /* The product editor shows this shop beside the form and sends what is being typed. It is drawn, never saved. */
  if (typeof window === 'object' && window.parent !== window) addEventListener('message', e => {
    const p = e.source === window.parent && e.origin === location.origin && e.data?.draft; if (!p) return;
    state = { ...state, products: { ...state.products, [p.id]: { ...state.products[p.id], ...p } } }; tell();
  });
  return api;
}

/* ---------- small per-visitor lists: cart, wish list, compare ---------- */
export function createList(key, storage = store, empty = []) {
  const subs = new Set(); let v; const read = () => { try { return JSON.parse(storage.getItem(key)) ?? empty; } catch { return empty; } };
  v = read();
  const set = next => { v = typeof next === 'function' ? next(v) : next; try { storage.setItem(key, JSON.stringify(v)); } catch { /* full or private */ } subs.forEach(f => f(v)); };
  if (typeof addEventListener === 'function') addEventListener('storage', e => { if (e.key === key) { v = read(); subs.forEach(f => f(v)); } });
  return { get: () => v, set, sub(f) { subs.add(f); return () => subs.delete(f); } };
}
export function createCart(config, storage = store) {
  const list = createList(`shop-demo:${config.id}:cart`, storage);
  let n = 0; const key = () => `${Date.now().toString(36)}${(n++).toString(36)}`;
  return {
    ...list,
    add(line) {
      list.set(c => {
        const same = !line.group && c.find(l => l.id === line.id && !l.group && (l.note || '') === (line.note || '') && (l.extra || 0) === (line.extra || 0));
        return same ? c.map(l => l === same ? { ...l, qty: l.qty + (line.qty || 1) } : l) : [...c, { qty: 1, ...line, key: key() }];
      });
    },
    addAll(lines) { lines.forEach(l => this.add(l)); },
    qty(k, q) { list.set(c => q > 0 ? c.map(l => l.key === k ? { ...l, qty: q } : l) : c.filter(l => l.key !== k)); },
    remove(k) { list.set(c => c.filter(l => l.key !== k)); },
    removeGroup(g) { list.set(c => c.filter(l => l.group !== g)); },
    clear() { list.set([]); },
    count: () => sum(list.get(), l => l.group ? (l.lead ? 1 : 0) : l.qty),
  };
}
