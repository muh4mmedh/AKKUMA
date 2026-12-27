/* The price list: departments that open in place, rows you can filter by typing, and a big photo that follows the pointer. */
import { html, useState, useEffect, useRef, useSub, useMedia, useEvery, Icon, cx, calm, canBuy, toast, tied } from '../shop-core/ui.js';
import { onSale } from '../shop-core/shop.js';
import { offer, isLive, bundleOffer } from '../shop-core/pricing.js';
import { num, plural, longDate, time } from '../shop-core/format.js';
import { shop, view, look, clear, read, find, active, details, addToCart, Rows, Price, Copy, Fig } from './kit.js';

export const toList = () => { const e = document.getElementById('list'); e?.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' }); };
const SORTS = { popular: 'Best sellers first', low: 'Cheapest first', high: 'Dearest first', new: 'Newest first' };

export function SearchBox({ big = false }) {
  const v = useSub(view), id = big ? 'q1' : 'q2';
  return html`<form class=${cx('sbox', big && 'big')} role="search" aria-label=${big ? 'Top of the page' : 'Price list'} onSubmit=${e => { e.preventDefault(); if (matchMedia('(hover: none)').matches) document.activeElement?.blur(); toList(); }}><label class="sr" for=${id}>Search the price list</label><${Icon} name="search" size=${big ? 26 : 20}/>
    <input id=${id} type="search" enterkeyhint="search" autocomplete="off" spellcheck="false" placeholder=${big ? 'Try “RTX” or “used under 50,000”' : 'Search the list'} value=${v.q} onInput=${e => look({ q: e.target.value })}/>
    ${v.q && html`<button type="button" class="iconbtn" aria-label="Clear the search" onClick=${e => { look({ q: '' }); e.currentTarget.parentNode.querySelector('input').focus(); }}><${Icon} name="x" size=${18}/></button>`}</form>`;
}

/* What the search understood, in words. */
export function said(v, n) {
  const f = read(v.q), sub = f.sub || v.sub, bits = [];
  if (f.words) bits.push(`matching “${f.words}”`); if (f.min) bits.push(`from LKR\u00a0${num(f.min)}`); if (f.max) bits.push(`up to LKR\u00a0${num(f.max)}`);
  if (f.stock || v.stock) bits.push('in stock'); if (f.sale || v.sale) bits.push('on offer');
  return `${num(n)} ${sub ? sub.toLowerCase() + ' ' : ''}${n === 1 ? 'line' : 'lines'}${bits.length ? ' ' + bits.join(', ') : ''}`;
}

const Tools = ({ v }) => html`<div class="tools-l"><div class="seg" role="group" aria-label="Condition">${[['', 'All'], ['New', 'New'], ['Used', 'Used']].map(([k, t]) => html`<button type="button" key=${t} aria-pressed=${v.sub === k ? 'true' : 'false'} onClick=${() => look({ sub: k })}>${t}</button>`)}</div>
  <label class="tick"><input type="checkbox" checked=${v.stock} onChange=${e => look({ stock: e.target.checked })}/>In stock</label><label class="tick"><input type="checkbox" checked=${v.sale} onChange=${e => look({ sale: e.target.checked })}/>On offer</label>
  <label class="pick-s"><span class="sr">Order</span><select onChange=${e => look({ sort: e.target.value })}>${Object.entries(SORTS).map(([k, t]) => html`<option key=${k} value=${k} selected=${v.sort === k}>${t}</option>`)}</select><${Icon} name="down" size=${16}/></label></div>`;

/* The panel beside the list: the photo in full colour, and everything you need to decide. */
export function Peek({ first }) {
  const s = useSub(shop.store), id = useSub(active) || first, p = s.products[id] || s.products[first];
  useEffect(() => { document.querySelectorAll('.row.on').forEach(e => e.classList.remove('on')); const r = document.querySelector(`.list .row[data-p="${CSS.escape(id || '')}"]`); r?.classList.add('on'); });
  if (!p || p.hidden) return null;
  const o = shop.offer(p), ok = canBuy(p);
  return html`<aside class="peek" aria-label="Selected part" data-p=${p.id}><a class="pk-pic" href=${`#/p/${p.id}`} tabindex="-1" aria-hidden="true"><img key=${p.img} src=${shop.src(p.img, matchMedia('(min-resolution: 1.5dppx)').matches ? '' : '@s')} alt="" width="400" height="300"/>${o.by && html`<span class="flag">${o.by.name}, ${num(o.saving)} off</span>`}</a>
    <div class="pk-b"><h3>${tied(p.name)}</h3><p>${tied(p.desc)}</p><dl>${(p.specs || []).slice(0, 4).map(([k, v]) => html`<div key=${k}><dt>${k}</dt><dd>${v}</dd></div>`)}<div><dt>Stock</dt><dd>${p.toOrder && p.stock <= 0 ? 'Made to order' : p.stock > 0 ? p.stock : 'Sold out'}</dd></div></dl>
      <div class="pk-f"><${Price} p=${p} big/><button type="button" class="btn main" disabled=${!ok} onClick=${() => addToCart(p)}>${ok ? 'Add to cart' : 'Sold out'}</button></div></div></aside>`;
}

function Dept({ c, all, shown, open, forced }) {
  const s = shop.store.get(), low = Math.min(...all.map(p => offer(p, s).price)), id = `d-${c.id}`;
  const flip = () => { const now = view.get().open, next = now.includes(c.id) ? now.filter(x => x !== c.id) : [...now, c.id]; look({ open: next }); if (next.includes(c.id)) active.set(shown[0].id); };
  return html`<section class=${cx('dept', open && 'open')} aria-labelledby=${`${id}-h`}><h3 id=${`${id}-h`}><button type="button" aria-expanded=${open ? 'true' : 'false'} aria-controls=${id} disabled=${forced} onClick=${flip}><b>${tied(c.name)} <span class="n">${forced && shown.length !== all.length ? `${shown.length} of ${all.length}` : all.length}</span></b>
      ${!open && html`<span class="strip" aria-hidden="true">${[...all].sort((a, b) => b.pop - a.pop).slice(0, 5).map(p => html`<${Copy} key=${p.id} img=${p.img} w=${96}/>`)}</span>`}<span class="from">${!open && html`<small>from <span>LKR </span></small>${num(low)}`}</span>${!forced && html`<${Icon} name=${open ? 'minus' : 'plus'} size=${26}/>`}</button></h3>
    <div id=${id} class="dept-b" hidden=${!open}>${open && html`<${Rows} list=${shown} label=${c.name}/>`}</div></section>`;
}

export function PriceList({ lead = true }) {
  const s = useSub(shop.store), v = useSub(view), wide = useMedia('(min-width: 1180px)'), now = useEvery(30000), [printing, setPrinting] = useState(false);
  const all = onSale(s), hits = find(s, v, all), f = read(v.q), forced = printing || !!(v.q.trim() || v.sub || v.stock || v.sale);
  const depts = s.categories.map(c => ({ c, all: all.filter(p => p.cat === c.id), shown: hits.filter(p => p.cat === c.id) })).filter(d => d.shown.length), openNow = depts.filter(d => forced || v.open.includes(d.c.id)), first = (openNow[0] || depts[0])?.shown[0]?.id;
  const shownIds = new Set(openNow.flatMap(d => d.shown.map(p => p.id)));
  useEffect(() => { if (active.get() && !shownIds.has(active.get())) active.set(first); }, [v.q, v.sub, v.stock, v.sale, first]);
  /* The whole list opens for printing and closes again after. Phones say "printed" while they are still drawing the preview, so there it closes with the next tap. */
  useEffect(() => { if (!printing) return; const done = () => setTimeout(setPrinting, 60, false), end = matchMedia('(hover: none)').matches ? 'pointerup' : 'afterprint'; addEventListener(end, done, { once: true }); const t = setTimeout(() => print(), 350); return () => { clearTimeout(t); removeEventListener(end, done); }; }, [printing]);
  return html`<section class="list" id="list" aria-label="Price list"><header class="l-h"><div>${lead ? html`<h2>Price list</h2>` : html`<h1>Price list</h1>`}<p class="l-d">${longDate(now)}, ${time(now)}. Prices in rupees${s.settings.vat > 0 ? ' with VAT' : ''}.</p></div>
      <div class="l-a"><button type="button" class="btn" onClick=${() => setPrinting(true)}><${Icon} name="printer" size=${20}/><span>Print the list</span></button></div></header>
    <div class="l-t"><${SearchBox}/><${Tools} v=${v}/></div>
    <p class="l-s" role="status">${forced && !printing ? html`<span>${hits.length ? said(v, hits.length) : `Nothing ${said(v, 0).replace(/^0 (used |new )?lines ?/, '$1')}`.trim()}</span> <button type="button" class="textbtn" onClick=${clear}>Show everything</button>` : ''}</p>
    ${depts.length ? html`${!lead && html`<h2 class="sr">Departments</h2>`}<div class="l-g"><div class="depts">${depts.map(d => html`<${Dept} key=${d.c.id} ...${d} open=${forced || v.open.includes(d.c.id)} forced=${forced}/>`)}</div>${wide && !printing && html`<${Peek} first=${first}/>`}</div>`
      : html`<div class="none"><p>Try a shorter word, a brand, or a price such as “under 20,000”. If we do not list it we can usually order it in.</p><a class="btn main" href=${shop.whatsapp(`Hi Orbyte, do you have this? ${f.words || v.q}`)} target="_blank" rel="noopener"><${Icon} name="whatsapp" size=${20}/>Ask us for it</a></div>`}</section>`;
}

/* ---------- combos, printed as coupons ---------- */
export function Coupon({ b }) {
  const s = useSub(shop.store), o = bundleOffer(b, s); if (!o) return null;
  const gone = o.items.some(i => i.p.stock < i.qty && !i.p.toOrder);
  return html`<li class="coupon"><div class="cp-pics">${o.items.map(i => html`<a key=${i.id} href=${`#/p/${i.id}`} data-p=${i.id} aria-label=${i.p.name}><${Copy} img=${i.p.img} w=${220} data-morph=""/></a>`)}</div><h3>${tied(b.name)}</h3><p>${o.items.map(i => i.p.name).join(', ')}</p>
    <div class="cp-f"><span class="price big"><s><span class="sr">Bought one by one </span>${num(o.separate)}</s><b><small aria-hidden="true">LKR</small><${Fig} n=${o.price}/></b></span><strong>Save ${num(o.separate - o.price)}</strong></div>
    <button type="button" class="btn main" disabled=${gone} onClick=${() => { shop.cart.addAll(b.items.map(i => ({ id: i.id, qty: i.qty }))); toast(`Added the ${b.name}`); }}>${gone ? 'Part of it is sold out' : 'Add the combo'}</button></li>`;
}
export const combos = s => s.discounts.filter(d => d.kind === 'bundle' && isLive(d) && bundleOffer(d, s)?.beats);
