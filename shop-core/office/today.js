/* Today: what was sold, what needs doing, and the till roll that prints as things happen. */
import { html, useState, useEffect, useRef, useSub, useEvery, useTitle, Icon, cx, go, calm, tied } from '../ui.js';
import { sum } from '../pricing.js';
import { due } from '../store.js';
import { num, compact, date, longDate, time, weekday, dayStart, DAY, colombo, openState, plural, when } from '../format.js';
import { office, useShop, can, money, Page, Seg, Pic, Table } from './parts.js';

const counts = o => o.status !== 'cancelled';
export const net = (s, from, to, pick = () => true) => sum(s.orders.filter(o => counts(o) && o.at >= from && o.at < to && pick(o)), o => o.total) - sum(s.returns.filter(r => r.at >= from && r.at < to && pick(s.orders.find(o => o.no === r.order) || {})), r => r.total);

/* What is waiting for somebody. Each line is a link to where it gets done. */
export function waiting(s) {
  const goods = Object.values(s.products).filter(p => !p.service && !p.hidden), erp = s.settings.erp;
  return {
    pack: s.orders.filter(o => o.status === 'new').length, sent: s.orders.filter(o => o.status === 'packed').length,
    low: goods.filter(p => !p.toOrder && p.stock > 0 && p.stock <= (p.reorder ?? 2)).length, out: goods.filter(p => !p.toOrder && p.stock <= 0).length,
    unpaid: erp ? s.orders.filter(o => due(o) > 0 && (o.pay === 'account' || o.pay === 'bank')).length : 0, ready: s.repairs.filter(r => r.step === 4).length,
  };
}

/* ---------- the till roll ---------- */
const DOC = /\b(INV-\d+|CN-\d+|GRN-\d+|[A-Z]{1,3}-\d{4,})\b/;
function amountOf(s, text) {
  const no = text.match(DOC)?.[1]; if (!no) return null;
  const o = s.orders.find(o => o.no === no || o.inv === no), r = s.returns.find(r => r.no === no), g = s.grns.find(g => g.no === no);
  if (/^Return/.test(text) && r) return [-r.total, `returns/${no}`]; if (/^Received/.test(text) && g) return [can('cost') ? g.total : null, `receive/${no}`];
  if (/^(New order|Sold)/.test(text) && o) return [o.total, o.channel === 'pos' ? `invoices/${o.inv}` : `orders/${o.no}`]; if (o) return [null, o.channel === 'pos' ? `invoices/${o.inv}` : `orders/${o.no}`]; return null;
}
export function Roll({ limit = 26 }) {
  const s = useShop(), { cfg } = office.shop, list = s.log.slice(0, limit), first = useRef(list[0]?.at || 0); useEvery(30000); let day = '';
  return html`<section class="roll" aria-label="Till roll"><header><b>${cfg.name}</b><span>${cfg.stores[0].address}</span><span>${cfg.stores[0].phone}</span></header>
    <ol aria-live="polite" aria-relevant="additions">${list.map(l => { const d = dayStart(l.at) === dayStart() ? '' : `${weekday(l.at)} ${date(l.at)}`, head = d !== day; day = d; const a = amountOf(s, l.text), body = html`<span><i>${time(l.at)}</i>${l.by}</span><p>${l.text}</p>${a?.[0] != null && html`<b>${a[0] < 0 ? '−' : ''}${num(Math.abs(a[0]))}</b>`}`;
      return html`${head && html`<li class="roll-d" key=${d}>${d}</li>`}<li key=${l.at + l.text} class=${cx(l.at > first.current && 'new')}>${a ? html`<a href=${`#/${a[1]}`}>${body}</a>` : html`<div>${body}</div>`}</li>`; })}</ol></section>`;
}

/* ---------- sales by day: one series, one colour ---------- */
const nice = max => { const e = 10 ** Math.floor(Math.log10(max || 1)), m = max / e; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * e; };
export function Days({ days = 30 }) {
  const s = useShop(), [who, setWho] = useState('all'), [table, setTable] = useState(false), [at, setAt] = useState(null), box = useRef(), today = dayStart();
  const pick = o => who === 'all' || o.channel === who, rows = Array.from({ length: days }, (_, i) => { const from = today - (days - 1 - i) * DAY; return { from, total: net(s, from, from + DAY, pick), n: s.orders.filter(o => counts(o) && o.at >= from && o.at < from + DAY && pick(o)).length }; });
  const top = nice(Math.max(...rows.map(r => r.total), 1)), ticks = [0, .5, 1].map(k => k * top), all = sum(rows, r => r.total), on = at === null ? null : rows[at];
  const keys = e => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (by) { e.preventDefault(); setAt(i => Math.max(0, Math.min(days - 1, (i ?? (by > 0 ? -1 : days)) + by))); } else if (e.key === 'Escape') setAt(null); };
  const move = e => { const r = box.current.getBoundingClientRect(); setAt(Math.max(0, Math.min(days - 1, Math.floor((e.clientX - r.left) / r.width * days)))); };
  return html`<section class="days"><header><div><h2>Sales, last ${days} days</h2><p>${money(all)} in all, ${money(all / days)} on a normal day</p></div><div class="days-a"><${Seg} label="Where it was sold" value=${who} onChange=${setWho} items=${[['all', 'Everything'], ['web', 'Website'], ['pos', 'Counter']]}/><button type="button" class="textbtn" onClick=${() => setTable(x => !x)}>${table ? 'Show as a chart' : 'Show as a table'}</button></div></header>
    ${table ? html`<div class="days-t" tabindex="0" role="region" aria-label="Sales by day"><${Table} label=${`Sales by day, ${who}`} keyOf=${r => r.from} limit=${days} rows=${[...rows].reverse()} cols=${[{ h: 'Day', v: r => `${weekday(r.from)} ${date(r.from)}` }, { h: 'Sales', n: true, v: r => num(r.n) }, { h: office.shop.cfg.currency, n: true, v: r => num(r.total) }]}/></div>`
    : html`<div class="plot"><ul class="plot-y" aria-hidden="true">${ticks.map(t => html`<li key=${t} style=${`bottom:${t / top * 100}%`}><span>${t ? compact(t) : 0}</span></li>`)}</ul>
      <div class="bars" ref=${box} tabindex="0" role="img" aria-label=${`Bar chart of sales for the last ${days} days. Use the left and right arrow keys to read each day.`} onPointerMove=${move} onPointerDown=${move} onPointerLeave=${() => setAt(null)} onBlur=${() => setAt(null)} onKeyDown=${keys}>${rows.map((r, i) => html`<i key=${r.from} class=${cx(i === days - 1 && 'now', at === i && 'on')} style=${`--v:${Math.max(0, r.total) / top}`}/>`)}
        ${on && html`<div class=${cx('tip', at > days * .6 && 'lft')} style=${`--x:${(at + .5) / days}`}><b>${money(on.total)}</b><span>${weekday(on.from)} ${date(on.from)}</span><span>${plural(on.n, 'sale')}</span></div>`}</div>
      <p class="plot-x" aria-hidden="true">${rows.map((r, i) => (days - 1 - i) % 7 === 0 ? html`<span key=${i} style=${`left:${(i + .5) / days * 100}%`}>${i === days - 1 ? 'Today' : date(r.from)}</span>` : null)}</p><p class="sr" role="status">${on ? `${weekday(on.from)} ${date(on.from)}, ${money(on.total)}, ${plural(on.n, 'sale')}` : ''}</p></div>`}</section>`;
}

/* ---------- things to try ---------- */
const TRY = [
  ['placeOrder', 'cart', 'Buy something in the shop', 'Your order prints on the till roll here.', () => ['../#/shop', true]],
  ['price', 'tag', 'Change a price', 'The shop shows it straight away.', () => ['#/products']],
  ['saveDiscount', 'percent', 'Make a bundle', 'Pick two things and a price for both.', () => ['#/offers/new?kind=bundle']],
  ['sell', 'store', 'Sell at the counter', 'Scan, take cash, print the receipt.', () => ['#/counter'], 'erp'],
  ['receive', 'in', 'Receive a delivery', 'Stock goes up and costs are averaged.', () => ['#/receive/new'], 'erp'],
  ['signIn', 'lock', 'Sign in as the cashier', 'See what each person is allowed to do.', () => null, 'erp'],
];
function Tries() {
  const s = useShop(), t = useSub(office.tried), bought = s.orders.some(o => o.channel === 'web' && o.at > s.seededAt), list = TRY.filter(x => !x[5] || s.settings.erp), done = x => t.includes(x[0]) || (x[0] === 'placeOrder' && bought), left = list.filter(x => !done(x)).length;
  if (t.includes('hide')) return null;
  return html`<section class="tries-b" aria-labelledby="try-h"><header><h2 id="try-h">${left ? 'Things to try' : 'You have tried everything'}</h2><button type="button" class="textbtn" onClick=${() => office.tried.set([...t, 'hide'])}>Hide this</button></header>
    <ul>${list.map(x => { const to = x[4](), ok = done(x), body = html`<${Icon} name=${ok ? 'ok' : x[1]} size=${26}/><b>${x[2]}</b><span>${x[3]}</span>${ok && html`<span class="sr">Done</span>`}`; return html`<li key=${x[0]} class=${cx(ok && 'done')}>${to ? html`<a href=${to[0]} target=${to[1] ? '_blank' : undefined} rel=${to[1] ? 'noopener' : undefined}>${body}</a>` : html`<button type="button" onClick=${() => office.switchTo()}>${body}</button>`}</li>`; })}</ul></section>`;
}

/* ---------- best sellers ---------- */
export function best(s, from, to = Infinity) {
  const m = new Map(); for (const o of s.orders) if (counts(o) && o.at >= from && o.at < to) for (const l of o.lines) { const x = m.get(l.id) || { id: l.id, name: l.name, qty: 0, amount: 0, cost: 0 }, k = l.qty - (l.back || 0); if (!k) continue; x.qty += k; x.amount += l.amount * k / l.qty; x.cost += l.cost * k; m.set(l.id, x); }
  return [...m.values()].sort((a, b) => b.amount - a.amount);
}
function Best() {
  const s = useShop(), list = best(s, dayStart() - 29 * DAY).filter(x => s.products[x.id] && !s.products[x.id].service).slice(0, 6), top = list[0]?.amount || 1;
  return html`<section class="best"><h2>Best sellers this month</h2><ol>${list.map(x => html`<li key=${x.id}><a href=${`#/products/${x.id}`}><${Pic} p=${s.products[x.id]} size=${54}/><span><b>${tied(x.name)}</b><i style=${`--v:${x.amount / top}`}/></span><em>${num(x.amount)}<small>${num(x.qty)} sold</small></em></a></li>`)}</ol></section>`;
}

export function Today() {
  const s = useShop(), now = useEvery(30000), start = dayStart(now), w = waiting(s), { cfg } = office.shop, u = office.shop.store.user(), erp = s.settings.erp; useTitle(`Today, ${cfg.name} back office`);
  const sold = net(s, start, start + DAY), ago = net(s, start - 7 * DAY, now - 7 * DAY), gap = sold - ago, sales = s.orders.filter(o => counts(o) && o.at >= start);
  const todo = [[w.pack, 'to pack', 'orders?show=new', 'orders'], [w.sent, 'packed and waiting', 'orders?show=packed', 'orders'], [w.low, 'running low', 'products?show=low', 'products'], [w.out, 'sold out', 'products?show=out', 'products'], [w.unpaid, w.unpaid === 1 ? 'invoice unpaid' : 'invoices unpaid', 'invoices?show=unpaid', 'invoices'], [w.ready, w.ready === 1 ? 'repair to collect' : 'repairs to collect', 'repairs', 'repairs']].filter(x => x[0] > 0 && can(x[3]));
  return html`<main id="main" class="pg today"><div class="td-l"><header class="pg-h"><div><h1>${longDate(now)}</h1><p>${openState(cfg.stores[0].hours, now).text}. Signed in as ${u.name}.</p></div></header>
      ${can('reports') && html`<section class="sold"><p class="sold-n"><small>${cfg.currency}</small>${num(sold)}</p><p>sold today in ${plural(sales.length, 'sale')}. ${Math.abs(gap) < 500 ? `About the same as this time last ${weekday(now)}.` : html`<b>${money(Math.abs(gap))} ${gap > 0 ? 'more' : 'less'}</b> than this time last ${weekday(now)}.`}</p></section>`}
      ${todo.length > 0 && html`<ul class="todo" aria-label="Needs doing">${todo.map(([n, t, to]) => html`<li key=${t}><a href=${`#/${to}`}><b>${num(n)}</b><span>${t}</span></a></li>`)}</ul>`}
      <${Tries}/>${can('reports') && html`<${Days}/><${Best}/>`}</div>
    <aside class="td-r" aria-label="Till roll"><${Roll}/></aside></main>`;
}
