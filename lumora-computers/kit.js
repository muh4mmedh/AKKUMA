/* Lumora's own building blocks: prices, photo tiles and the sentence people use to filter. */
import { openShop } from '../shop-core/shop.js';
import { html, useSub, Icon, cx, toast, stockText, stockClass, canBuy, setIcons, tied } from '../shop-core/ui.js';
import { offer, sum } from '../shop-core/pricing.js';
import { createList } from '../shop-core/store.js';
import { num } from '../shop-core/format.js';
import light from '../shop-core/icons/light.js';
import regular from '../shop-core/icons/regular.js';
import fill from '../shop-core/icons/fill.js';
import cfg from './data.js';

setIcons({ ...light, hearted: fill.heart, plus: regular.plus, minus: regular.minus, x: regular.x, down: regular.down, check: regular.check });
export const shop = openShop(cfg);
export const bus = { cart() {}, search() {}, menu() {} };      // set by app.js
export const linkTo = p => p.id === 'lumora-one' ? '#/configure' : `#/p/${p.id}`;

export function addToCart(p, qty = 1) {
  const have = sum(shop.cart.get().filter(l => l.id === p.id), l => l.qty);
  if (!p.toOrder && !p.service && have + qty > p.stock) { toast(p.stock > 0 ? `We have ${p.stock}, and ${have === p.stock ? 'all of them are' : `${have} are`} in your cart` : `${p.name} is sold out`, { bad: true }); return false; }
  shop.cart.add({ id: p.id, qty });
  toast(`Added ${p.name}`, { action: 'Open cart', onAction: () => bus.cart() });
  return true;
}
export function toggleSaved(p) {
  const on = shop.wish.get().includes(p.id);
  shop.wish.set(l => on ? l.filter(x => x !== p.id) : [p.id, ...l]);
  toast(on ? `Removed ${p.name} from saved` : `Saved ${p.name}`);
}

export function Price({ p, extra = 0, from = false }) {
  const o = shop.offer(p);
  return html`<span class=${cx('price', o.saving > 0 && 'cut')}>${from && html`<small>from </small>`}<b>LKR\u00a0${num(o.price + extra)}</b>${o.saving > 0 && html` <s><span class="sr">Normal price </span>${num(p.price + extra)}</s>`}</span>`;
}
export const Stock = ({ p }) => html`<span class=${cx('st', stockClass(p))}><i/>${stockText(p)}</span>`;

/* A photo at its natural shape. `w` is roughly how wide it is shown, so the browser can pick a file. */
export function Photo({ img, ar = 1, w = 480, alt = '', eager = false, ...rest }) {
  const file = img && !/^(data:|blob:|https?:)/.test(img), wide = n => Math.round(ar >= 1 ? n : n * ar);
  return html`<img src=${shop.src(img, file && w < 700 ? '@s' : '')} srcset=${file ? `${shop.src(img, '@s')} ${wide(760)}w, ${shop.src(img)} ${wide(1600)}w` : undefined} sizes=${file ? `${w}px` : undefined}
    alt=${alt} width=${Math.round(ar * 400)} height="400" loading=${eager ? 'eager' : 'lazy'} decoding="async" ...${rest}/>`;
}
export const shape = p => p.ar || 1;

/* Photos hang in rows of equal height, each as wide as its own shape asks for. */
export function Tile({ p, note, pick = false, eager = false, tall = 380 }) {
  const liked = useSub(shop.wish).includes(p.id), to = linkTo(p), o = shop.offer(p), ar = shape(p);
  return html`<li class=${cx('tile', p.photo === false && 'cutout', !canBuy(p) && 'gone', pick && 'pick1')} style=${`--ar:${ar};--vt:t-${p.id}`} data-p=${p.id}>
    <a class="pic" href=${to} tabindex="-1" aria-hidden="true"><${Photo} img=${p.img} ar=${ar} w=${Math.round(tall * ar)} eager=${eager} data-morph/></a>
    <button type="button" class=${cx('iconbtn heart', liked && 'on')} aria-pressed=${liked ? 'true' : 'false'} aria-label=${`Save ${p.name}`} onClick=${() => toggleSaved(p)}><${Icon} name=${liked ? 'hearted' : 'heart'} size=${22}/></button>
    <div class="cap">${note && html`<p class="note">${note}</p>`}<h3><a href=${to}>${tied(p.name)}</a></h3><p class="line">${tied(p.line)}</p>
      <div class="buy"><${Price} p=${p} from=${p.id === 'lumora-one'}/>${o.saving > 0 && html`<span class="save">Save ${num(o.saving)}</span>`}${p.stock <= 3 && !p.toOrder && html`<${Stock} p=${p}/>`}
        ${p.id === 'lumora-one' ? html`<a class="add" href=${to}>Choose the parts</a>` : html`<button type="button" class="add" disabled=${!canBuy(p)} aria-label=${canBuy(p) ? `Add to cart: ${p.name}` : `Sold out: ${p.name}`} onClick=${() => addToCart(p)}>${canBuy(p) ? 'Add to cart' : 'Sold out'}</button>`}</div></div></li>`;
}
export const Wall = ({ list, notes = {}, first, tall = 380, eager = 0, label }) => html`<ul class="wall" style=${`--h:${tall}px`} aria-label=${label}>${list.map((p, i) => html`<${Tile} key=${p.id} p=${p} tall=${tall} note=${notes[p.id]} pick=${p.id === first} eager=${i < eager}/>`)}</ul>`;

/* A word in a sentence that opens the browser's own menu. */
export const Say = ({ label, value, options, onChange }) => html`<span class="say"><span aria-hidden="true">${options.find(o => String(o[0]) === String(value))?.[1]}<${Icon} name="down" size=${18}/></span><select aria-label=${label} onChange=${e => onChange(e.target.value)}>${options.map(([v, t]) => html`<option key=${v} value=${v} selected=${String(v) === String(value)}>${t}</option>`)}</select></span>`;

/* Re-draw with everything gliding to its new place, where the browser can. */
export function glide(change) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return change();
  document.documentElement.classList.add('gliding');
  const t = document.startViewTransition(async () => { change(); await new Promise(r => setTimeout(r)); });
  t.ready.catch(() => {}); t.finished.finally(() => document.documentElement.classList.remove('gliding'));
}

/* ---------- the laptop finder ---------- */
export const USE = { study: ['Study and office work', 'Documents, browsing, video calls'], design: ['Design and video editing', 'Photoshop, Premiere, AutoCAD'], gaming: ['Gaming', 'Modern games at good settings'] };
export const LIMIT = { 250000: ['Up to LKR\u00a0250,000', 'Great value, nothing wasted'], 400000: ['Up to LKR\u00a0400,000', 'More power and a better screen'], 0: ['No limit', 'The best we have'] };
export const CARRY = { 1: ['Yes, every day', 'Campus, office, travel'], 0: ['No, it stays on a desk', 'Weight does not matter'] };
export const answers = createList('lumora:finder', (() => { try { return sessionStorage; } catch { return undefined; } })(), {});
export const answered = a => a.use != null && a.max != null && a.carry != null;

/* Every laptop gets a score and one honest line about how it fits. Questions that are not answered yet are left out. */
export function rank(s, a) {
  const list = Object.values(s.products).filter(p => p.cat === 'laptops' && !p.hidden && !p.service), asked = [a.use, a.max, a.carry].filter(x => x != null).length;
  if (!asked) return { list: list.sort((x, y) => y.pop - x.pop), notes: {}, first: null };
  const rows = list.map(p => {
    const price = offer(p, s).price, uses = p.uses || [], over = a.max ? price - a.max : 0, kg = p.kg || 1.8, ok = a.use == null || uses.includes(a.use), sold = !canBuy(p);
    const score = (a.use == null ? p.pop / 4 : uses[0] === a.use ? 60 : ok ? 40 : 0) + (over > 0 ? -80 - over / 20000 : a.max ? 30 - (a.max - price) / 20000 : a.max === 0 ? Math.min(45, price / 14000) : p.pop / 8)
      + (a.carry == null ? 0 : a.carry ? (kg <= 1.4 ? 25 : kg <= 1.7 ? 8 : -12) : kg <= 1.4 ? -4 : 4) - (sold ? 200 : 0);
    const not = sold ? 'Sold out for now' : over > 0 ? `LKR\u00a0${num(over)} over your limit` : !ok ? { gaming: 'Too gentle for new games', design: 'Not made for design work', study: 'More than study needs' }[a.use] : a.carry && kg > 1.7 ? `Heavy to carry, ${kg} kg` : '';
    return { p, score, not };
  }).sort((x, y) => y.score - x.score);
  let good = 0; const notes = {}, fits = asked === 3 ? 'Fits all three answers' : 'Fits so far';
  rows.forEach(r => { notes[r.p.id] = r.not || ['The one we would pick', 'A close second'][good++] || fits; });
  return { list: rows.map(r => r.p), notes, first: rows[0]?.not ? null : rows[0]?.p.id, best: rows[0]?.p, why: rows[0] && reason(rows[0].p, a, s) };
}
function reason(p, a, s) {
  const left = a.max ? a.max - offer(p, s).price : 0, bits = [];
  if (a.carry && p.kg <= 1.7) bits.push(`only ${p.kg} kg to carry`);
  if (left >= 5000) bits.push(`LKR\u00a0${num(left)} under your limit`);
  const spec = k => p.specs.find(x => x[0].toLowerCase().startsWith(k))?.[1];
  if (a.use === 'gaming' && spec('graphics')) bits.unshift(spec('graphics').replace('NVIDIA ', '').replace(/,.*/, '') + ' graphics');
  else if (a.use === 'design' && spec('screen')) bits.unshift(/oled/i.test(spec('screen')) ? 'an OLED screen' : /retina/i.test(spec('screen')) ? 'a Retina screen' : `a ${spec('screen').match(/[\d.]+"/)?.[0].replace('"', '-inch') || 'sharp'} screen`);
  else if (spec('battery')) bits.unshift(spec('battery').replace('Up to', 'up to') + ' on battery');
  if (bits.length < 2 && spec('memory')) bits.push(`${spec('memory').match(/^\d+GB/)?.[0] || 'Plenty'} of memory`);
  const t = bits.slice(0, 3); return t.length ? (t.length > 1 ? `${t.slice(0, -1).join(', ')} and ${t[t.length - 1]}` : t[0]).replace(/^./, c => c.toUpperCase()) + '.' : p.line;
}
