/* Pricing rules shared by every shop: the storefront, the POS and the back office all call these.
   Nothing here touches the page or storage, so it can be tested on its own (see tests/). */

export const sum = (list, f = x => x) => list.reduce((t, x) => t + f(x), 0);
export const round = (n, to = 10) => Math.round(n / to) * to;

export const isLive = (d, now = Date.now()) =>
  d.active !== false && (!d.from || now >= d.from) && (!d.to || now < d.to);

/* Does a product or collection offer cover this product? */
export function covers(d, p, db) {
  if (d.kind === 'product') return d.ids.includes(p.id);
  if (d.kind === 'collection') {
    const c = db.collections.find(c => c.id === d.collection);
    return !!c && c.ids.includes(p.id);
  }
  return false;
}

/* Price after one offer. Never below zero, never above the normal price. */
export function cut(price, d) {
  const after = d.type === 'percent' ? round(price * (1 - d.value / 100))
    : d.type === 'amount' ? price - d.value
    : d.value;
  return Math.max(0, Math.min(price, after));
}

/* The best single offer on a product. Offers never stack: the customer gets the largest saving. */
export function offer(p, db, now = Date.now()) {
  let best = { price: p.price, saving: 0, by: null };
  for (const d of db.discounts) {
    if (d.kind === 'bundle' || !isLive(d, now) || !covers(d, p, db)) continue;
    const price = cut(p.price, d);
    if (p.price - price > best.saving) best = { price, saving: p.price - price, by: d };
  }
  return best;
}

/* What a bundle costs, and whether it beats buying the items separately on today's offers. */
export function bundleOffer(b, db, now = Date.now()) {
  const items = b.items.map(i => ({ ...i, p: db.products[i.id] }));
  if (!items.length || items.some(i => !i.p || i.p.hidden)) return null;
  const list = sum(items, i => i.p.price * i.qty);
  const separate = sum(items, i => offer(i.p, db, now).price * i.qty);
  const price = cut(list, b);
  return { items, list, separate, price, saving: list - price, beats: price < separate };
}

/* Split a whole-rupee total by weight so that the parts always add up exactly. */
export function share(total, weights) {
  const all = sum(weights);
  let left = total;
  return weights.map((w, i) => {
    if (i === weights.length - 1) return left;
    const part = all ? Math.round(total * w / all) : 0;
    left -= part;
    return part;
  });
}

/* Price a cart.
   lines: [{ id, qty, extra?, note?, group? }]   extra = paid options on top of the product price
   opts:  { now, fee, manual: { type: 'percent' | 'amount', value } }
   Each unit is charged once: as part of a bundle if that is cheaper, otherwise at its best single offer. */
export function priceCart(lines, db, { now = Date.now(), fee = 0, manual = null } = {}) {
  const rows = [];
  for (const l of lines) {
    const p = db.products[l.id];
    if (!p || !(l.qty > 0)) continue;
    const o = offer(p, db, now), extra = l.extra || 0;
    rows.push({ ...l, p, extra, list: p.price + extra, unit: o.price + extra, by: o.by, left: l.qty, amount: 0, tags: [] });
  }

  const bundles = [];
  const candidates = db.discounts
    .filter(d => d.kind === 'bundle' && isLive(d, now))
    .map(b => ({ b, o: bundleOffer(b, db, now) }))
    .filter(x => x.o && x.o.beats)
    .sort((x, y) => (y.o.separate - y.o.price) - (x.o.separate - x.o.price));

  for (const { b, o } of candidates) {
    const free = id => sum(rows.filter(r => r.id === id), r => r.left);
    const times = Math.min(...b.items.map(i => Math.floor(free(i.id) / i.qty)));
    if (!(times > 0)) continue;
    const takes = [];
    for (const i of o.items) {
      let need = i.qty * times;
      for (const r of rows) {
        if (r.id !== i.id || !r.left || !need) continue;
        const n = Math.min(r.left, need);
        takes.push({ r, n, weight: i.p.price * n });
        r.left -= n; need -= n;
      }
    }
    const parts = share(o.price * times, takes.map(t => t.weight));
    takes.forEach((t, i) => {
      t.r.amount += parts[i] + t.r.extra * t.n;
      const tag = t.r.tags.find(x => x.id === b.id);
      if (tag) tag.qty += t.n; else t.r.tags.push({ id: b.id, name: b.name, kind: 'bundle', qty: t.n });
    });
    bundles.push({ id: b.id, name: b.name, times, saving: (o.list - o.price) * times });
  }

  for (const r of rows) {
    if (!r.left) continue;
    r.amount += r.unit * r.left;
    if (r.by) r.tags.push({ id: r.by.id, name: r.by.name, kind: r.by.kind, qty: r.left });
  }

  const goods = sum(rows, r => r.amount);
  let off = 0;
  if (manual && manual.value > 0 && goods > 0) {
    off = Math.min(goods, manual.type === 'percent' ? Math.round(goods * Math.min(100, manual.value) / 100) : Math.round(manual.value));
    share(off, rows.map(r => r.amount)).forEach((x, i) => { rows[i].amount -= x; });
  }

  const out = rows.map(({ left, by, ...r }) => ({ ...r, gross: r.list * r.qty, saving: r.list * r.qty - r.amount }));
  const gross = sum(out, r => r.gross), subtotal = sum(out, r => r.amount);
  return { lines: out, bundles, gross, subtotal, saving: gross - subtotal, manual: off, fee, total: subtotal + fee, count: sum(out, r => r.qty) };
}

/* VAT inside a price that already includes it. */
export const vatInside = (total, rate) => rate > 0 ? Math.round(total * rate / (100 + rate)) : 0;

/* Delivery charge for a basket. Collecting is free; so is delivery over the shop's limit. */
export const freeFor = (subtotal, settings) => settings.freeOver > 0 && subtotal >= settings.freeOver;
export function deliveryFee(subtotal, { method, district }, settings) {
  if (method === 'pickup' || !subtotal) return 0;
  if (freeFor(subtotal, settings)) return 0;
  return settings.nearDistricts.includes(district) ? settings.feeNear : settings.feeFar;
}

/* Bundles that need just a little more to unlock, for a hint in the cart. */
export function almostBundles(lines, db, now = Date.now()) {
  const has = id => sum(lines.filter(l => l.id === id), l => l.qty);
  return db.discounts
    .filter(d => d.kind === 'bundle' && isLive(d, now))
    .map(b => ({ b, o: bundleOffer(b, db, now), missing: b.items.filter(i => has(i.id) < i.qty) }))
    .filter(x => x.o && x.o.beats && x.missing.length === 1 && x.missing.length < x.b.items.length)
    .map(x => ({ bundle: x.b, missing: db.products[x.missing[0].id], saving: x.o.separate - x.o.price }));
}
