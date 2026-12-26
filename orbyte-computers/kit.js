/* Orbyte's own building blocks: prices, photocopied photos, the rows of the price list, and reading what someone types. */
import { openShop } from '../shop-core/shop.js';
import { createList } from '../shop-core/store.js';
import { html, useSub, Icon, cx, go, toast, stockText, canBuy, setIcons, tied } from '../shop-core/ui.js';
import { num, matches } from '../shop-core/format.js';
import { sum, offer } from '../shop-core/pricing.js';
import { haystack, partsFor } from '../shop-core/catalogue.js';
import bold from '../shop-core/icons/bold.js';
import cfg from './data.js';

setIcons(bold);
export const shop = openShop(cfg);
export const bus = { cart() {}, search() {}, menu() {} };      // set by app.js
export const session = { getItem: k => { try { return sessionStorage.getItem(k); } catch { return null; } }, setItem: (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* private window */ } }, removeItem: k => { try { sessionStorage.removeItem(k); } catch { /* private window */ } } };

export function addToCart(p, qty = 1) {
  const have = sum(shop.cart.get().filter(l => l.id === p.id), l => l.qty);
  if (!p.toOrder && !p.service && have + qty > p.stock) { toast(p.stock > 0 ? `We have ${p.stock}, and ${have === p.stock ? 'all of them are' : `${have} are`} in your cart` : `${p.name} is sold out`, { bad: true }); return false; }
  shop.cart.add({ id: p.id, qty });
  toast(`Added ${p.name}`, { action: 'Open cart', onAction: () => bus.cart() });
  return true;
}

/* Digits that all take the same width, so a column of prices lines up. Screen readers get the plain number. */
export const Fig = ({ n }) => html`<span class="fig" aria-hidden="true">${[...num(n)].map((c, i) => c === ',' ? ',' : html`<i key=${i}>${c}</i>`)}</span><span class="sr">LKR\u00a0${num(n)}</span>`;
export function Price({ p, big = false }) {
  const o = shop.offer(p);
  return html`<span class=${cx('price', big && 'big')}>${o.saving > 0 && html`<s><span class="sr">Normal price </span>${num(p.price)}</s>`}<b>${big && html`<small aria-hidden="true">LKR</small>`}<${Fig} n=${o.price}/></b></span>`;
}
/* A stock photo printed the way a shop prints its list: black ink on whatever paper is in the tray. */
export const Copy = ({ img, w = 400, alt = '', eager = false, ...rest }) => html`<img class="copy" src=${shop.src(img, w <= 400 ? '@s' : '')} alt=${alt} width=${w} height=${w * .75} loading=${eager ? 'eager' : 'lazy'} decoding="async" ...${rest}/>`;

/* The three details a category shows in its rows. */
const spec = (p, k) => k === 'Warranty' ? p.warranty : (p.specs || []).find(x => x[0] === k)?.[1];
export const details = (s, p) => { const c = s.categories.find(c => c.id === p.cat); return (c?.cols || (p.specs || []).slice(0, 3).map(x => x[0])).map(k => [k, spec(p, k) || '']); };
export const stockNote = p => p.service || p.stock > 3 ? '' : stockText(p);

/* The product under the pointer or the keyboard focus. The big photo beside the list follows it. */
let on = null; const subs = new Set();
export const active = { get: () => on, set: id => { if (id !== on) { on = id; subs.forEach(f => f()); } }, sub: f => { subs.add(f); return () => subs.delete(f); } };

export function Row({ p, s, eager }) {
  const note = stockNote(p), to = `#/p/${p.id}`;
  return html`<tr role="row" class=${cx('row', !canBuy(p) && 'gone')} data-p=${p.id} onMouseEnter=${() => active.set(p.id)} onFocusCapture=${() => active.set(p.id)} onClick=${e => { if (!e.target.closest('a,button')) go(to, { from: e.currentTarget }); }}>
    <td role="cell" class="c-pic"><${Copy} img=${p.img} eager=${eager} data-morph=""/></td>
    <th role="rowheader" scope="row" class="c-name"><a href=${to}>${tied(p.name)}</a><small>${p.line}${note && html` <em>${note}</em>`}</small></th>
    ${details(s, p).map(([k, v]) => html`<td role="cell" key=${k} class="c-x" data-k=${k}>${v}</td>`)}
    <td role="cell" class="c-price"><${Price} p=${p}/></td>
    <td role="cell" class="c-add"><button type="button" class="plus" disabled=${!canBuy(p)} aria-label=${`Add ${p.name} to cart`} onClick=${() => addToCart(p)}><${Icon} name="plus" size=${20}/></button></td></tr>`;
}
/* Rows of one category. Arrow keys move between them. */
export function Rows({ list, label, eager = false }) {
  const s = useSub(shop.store), cols = list.length ? details(s, list[0]).map(x => x[0]) : [], same = list.every(p => p.cat === list[0].cat);
  const keys = e => { if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; const l = [...e.currentTarget.querySelectorAll('.c-name a')], i = l.indexOf(document.activeElement); if (i < 0) return; const next = l[i + (e.key === 'ArrowDown' ? 1 : -1)]; if (next) { e.preventDefault(); next.focus(); } };
  return html`<table role="table" class=${cx('rows', !same && 'mix')} aria-label=${label} onKeyDown=${keys}><thead role="rowgroup"><tr role="row"><td role="cell" class="c-pic"/><th role="columnheader" scope="col"><span class="sr">Part</span></th>${cols.map((k, i) => html`<th role="columnheader" scope="col" class="c-x" key=${i}>${same ? k : ''}</th>`)}<th role="columnheader" scope="col" class="c-price">LKR</th><td role="cell" class="c-add"/></tr></thead>
    <tbody role="rowgroup">${list.map(p => html`<${Row} key=${p.id} p=${p} s=${s} eager=${eager}/>`)}</tbody></table>`;
}

/* ---------- what is showing in the list, kept while the tab is open ---------- */
const EMPTY = { q: '', sub: '', stock: false, sale: false, sort: 'popular', open: ['gpu'] };
export const view = createList('orbyte:view', session, EMPTY);
export const look = patch => view.set(v => ({ ...v, ...patch }));
export const clear = () => look({ q: '', sub: '', stock: false, sale: false });

/* "used rtx under 1 lakh" → used, up to 100,000, and the word rtx. */
const MONEY = /\b(under|below|less than|up to|max|over|above|more than|from)\s*(?:lkr|rs\.?)?\s*([\d][\d.,]*)\s*(k|lakhs?|million|m)?\b/gi;
export function read(q) {
  const f = { max: 0, min: 0, sub: '', stock: false, sale: false };
  f.words = q.replace(MONEY, (_, w, n, unit = '') => {
    const v = parseFloat(n.replace(/,/g, '')) * (/^k/i.test(unit) ? 1e3 : /^l/i.test(unit) ? 1e5 : /^m/i.test(unit) ? 1e6 : 1);
    if (/over|above|more|from/i.test(w)) f.min = v; else f.max = v; return ' ';
  }).replace(/\b(used|second[ -]?hand|pre-?owned)\b/gi, () => { f.sub = 'Used'; return ' '; }).replace(/\bnew\b/gi, () => { f.sub = 'New'; return ' '; })
    .replace(/\bin stock\b/gi, () => { f.stock = true; return ' '; }).replace(/\b(on offer|offers?|on sale)\b/gi, () => { f.sale = true; return ' '; }).replace(/\s+/g, ' ').trim();
  return f;
}
const ALSO = { gpu: 'gpu vga graphics cards', cpu: 'cpu processors chip', board: 'motherboards mainboard mobo', ram: 'ram memory', storage: 'ssd hard disk drives hdd nvme storage', psu: 'psu power supplies supply', cooling: 'cpu coolers fans cooling aio', case: 'cases casing chassis tower', pcs: 'pcs computers desktops gaming pc', laptops: 'laptops notebooks', monitors: 'monitors screens displays', keyboards: 'keyboards', mice: 'mouse mice', audio: 'headsets headphones webcams microphones', network: 'routers wifi wi-fi switches cables cameras cctv network' };
export function find(s, v, list) {
  const f = read(v.q), sub = f.sub || v.sub, low = { popular: (a, b) => b.pop - a.pop, low: (a, b) => offer(a, s).price - offer(b, s).price, high: (a, b) => offer(b, s).price - offer(a, s).price, new: (a, b) => b.added - a.added }[v.sort];
  return list.filter(p => { const o = offer(p, s); return (!sub || p.sub === sub) && (!f.max || o.price <= f.max) && (!f.min || o.price >= f.min) && (!(f.stock || v.stock) || p.stock > 0) && (!(f.sale || v.sale) || o.saving > 0) && (!f.words || matches(`${haystack(p)} ${ALSO[p.cat] || ''}`, f.words)); }).sort(low);
}

/* ---------- parts that go together, for the product pages ---------- */
export function partners(p, s) {
  const f = p.fit; if (!f) return [];
  const all = k => partsFor(s, k).filter(x => x.stock > 0 || x.toOrder), need = w => Math.ceil((w + 230) * 1.3 / 50) * 50;
  return ({
    cpu: () => [['Boards it fits', all('board').filter(x => x.fit.socket === f.socket)], ['Coolers strong enough for it', all('cooler').filter(x => x.fit.cools >= f.watts)]],
    board: () => [['Processors it takes', all('cpu').filter(x => x.fit.socket === f.socket)], ['Memory it takes', all('ram').filter(x => x.fit.mem === f.mem)]],
    ram: () => [['Boards that take it', all('board').filter(x => x.fit.mem === f.mem)]],
    gpu: () => [['Power supplies big enough', all('psu').filter(x => x.fit.power >= need(f.watts))]],
    psu: () => [['Graphics cards it can run', all('gpu').filter(x => need(x.fit.watts) <= f.power)]],
    cooler: () => [['Processors it can cool', all('cpu').filter(x => x.fit.watts <= f.cools)]],
  }[f.slot]?.() || []).filter(x => x[1].length);
}
