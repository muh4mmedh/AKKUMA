/* Nila's own building blocks: the colour of the page, stones, prices and the small things every page uses. */
import { openShop, onSale } from '../shop-core/shop.js';
import { html, useLayoutEffect, useSub, Icon, cx, toast, canBuy, setIcons, tied } from '../shop-core/ui.js';
import { sum } from '../shop-core/pricing.js';
import { createList } from '../shop-core/store.js';
import { num } from '../shop-core/format.js';
import light from '../shop-core/icons/light.js';
import regular from '../shop-core/icons/regular.js';
import fill from '../shop-core/icons/fill.js';
import cfg, { WIDE } from './data.js';

setIcons({ ...light, hearted: fill.heart, plus: regular.plus, minus: regular.minus, x: regular.x, down: regular.down, check: regular.check, left: regular.left, right: regular.right });
export const shop = openShop(cfg);
export const bus = { cart() {}, search() {}, menu() {} };      // set by app.js

/* ---------- rooms: the page wears the colour of the stone in front of you. The colours are in style.css. ---------- */
const root = document.documentElement;
export const enter = room => { if (root.dataset.room !== room) root.dataset.room = room; };
export function useRoom(room) { useLayoutEffect(() => { enter(room || 'moon'); }, [room]); }

/* ---------- what a stone is called, and how it is told ---------- */
export const title = p => p.cat === 'stones' ? p.name.replace(/,?\s*[\d.]+\s*(ct|carats?)$/i, '') || p.name : p.name;
export const carats = p => p.ct ? `${p.ct.toFixed(2)} carats` : '';
export const isCut = p => p.photo !== true && !/^(data:|blob:)/.test(p.img || '');       // a stone without a background, not a photograph
export const stockWords = p => p.stock <= 0 ? (p.single ? 'Sold' : 'Sold out') : p.single ? 'One of a kind' : p.stock <= 3 ? `Only ${p.stock} left` : 'In stock';
export const HUES = [['red', 'Red', 'garnet'], ['orange', 'Orange', 'ember'], ['yellow', 'Yellow', 'sun'], ['green', 'Green', 'leaf'], ['blue', 'Blue', 'sapphire'], ['violet', 'Violet', 'violet'], ['pink', 'Pink', 'rose'], ['white', 'White', 'night']];

/* The back office changes a stone through its details, so those win over data.js. For a stone that somebody just added, what is missing is worked out from its kind and its name. */
const KINDS = { sapphire: [9, 'blue'], ruby: [9, 'red'], chrysoberyl: [8.5, 'yellow'], spinel: [8, 'pink'], topaz: [8, 'blue'], aquamarine: [7.7, 'blue'], beryl: [7.7, 'blue'], emerald: [7.5, 'green'], zircon: [7.5, 'blue'], garnet: [7.2, 'red'], tourmaline: [7.2, 'green'], amethyst: [7, 'violet'], quartz: [7, 'violet'], citrine: [7, 'yellow'], peridot: [6.5, 'green'], opal: [6, 'white'], moonstone: [6, 'white'], pearl: [2.5, 'white'] };
const known = new WeakMap(), numbers = t => (t.match(/\d+(\.\d+)?/g) || []).map(Number), hueIn = t => HUES.find(h => t.toLowerCase().includes(h[0]))?.[0];
export function stoneOf(p) {
  if (!p || known.has(p)) return p && known.get(p);
  const say = k => p.specs?.find(r => r[0].trim().toLowerCase() === k)?.[1].trim() || '', kind = KINDS[Object.keys(KINDS).find(k => `${p.brand} ${p.name}`.toLowerCase().includes(k))] || [7.5, 'white'];
  const ct = numbers(say('weight'))[0] || p.ct || +p.name.match(/([\d.]+)\s*ct/i)?.[1] || 0, size = numbers(say('size') || (p.mm ? '' : p.line || '')).slice(0, 2), round = Math.round(62 * Math.cbrt(ct || 1)) / 10;
  const hue = hueIn(say('colour')) || p.hue || hueIn(p.name) || kind[1], room = p.hue === hue && p.room || HUES.find(h => h[0] === hue)[2];
  const x = { ...p, ct, mm: size.length === 2 ? size : size.length ? [size[0], size[0]] : p.mm || [round, round], cut: say('cut') || p.cut || '', heat: say('treatment') || p.heat || '', from: say('found near') || p.from || '', hue, room, hard: p.hard || kind[0], sized: size.length > 0 || !!p.mm || ct > 0, single: p.single !== false && p.stock <= 1 };
  known.set(p, x); return x;
}
export const long = p => Math.max(...p.mm);       // the longest side in millimetres: a picture at true size is a square of that, with the whole stone inside
export const stonesOn = s => onSale(s).filter(p => p.cat === 'stones').map(stoneOf);
export const told = p => [carats(p), p.cut.toLowerCase()].filter(Boolean).join(', ');

export function Price({ p, big = false }) {
  const o = shop.offer(p);
  return html`<span class=${cx('price', big && 'big')}><b>${shop.money(o.price)}</b>${o.saving > 0 && html` <s><span class="sr">Normal price </span>${num(p.price)}</s>`}</span>`;
}

/* ---------- pictures ---------- */
/* A photograph at its own shape. `w` is roughly how wide it is shown, so the browser can pick a file. */
export function Photo({ img, ar = 1, w = 480, alt = '', eager = false, ...rest }) {
  const file = img && !/^(data:|blob:|https?:)/.test(img), wide = n => Math.round(ar >= 1 ? n : n * ar);
  return html`<img src=${shop.src(img, file && w < 520 ? '@s' : '')} srcset=${file ? `${shop.src(img, '@s')} ${wide(760)}w, ${shop.src(img)} ${WIDE[img] || wide(1400)}w` : undefined} sizes=${file ? (typeof w === 'number' ? `${w}px` : w) : undefined}
    alt=${alt} width=${Math.round(ar * 400)} height="400" loading=${eager ? 'eager' : 'lazy'} decoding="async" ...${rest}/>`;
}
/* A stone cut out of its photo: the small file is enough up to about 210 px. A photograph with its background (`ph`) is framed, and a stone without any picture (`np`) leaves its frame empty. */
export const Stone = ({ p, small = false, eager = false, alt = '', class: c, ...rest }) => p.img ? html`<img class=${cx(c, !isCut(p) && 'ph') || undefined} src=${shop.src(p.img, small ? '@s' : '')} alt=${alt} loading=${eager ? 'eager' : 'lazy'} decoding="async" ...${rest}/>` : html`<i class=${cx('np', c)} ...${rest}></i>`;

/* ---------- saving and buying ---------- */
export function toggleSaved(p) {
  const on = shop.wish.get().includes(p.id);
  shop.wish.set(l => on ? l.filter(x => x !== p.id) : [p.id, ...l]);
  toast(on ? `Removed ${p.name} from saved` : `Saved ${p.name}`);
}
export function Heart({ p, words = false }) {
  const on = useSub(shop.wish).includes(p.id);
  return html`<button type="button" class=${cx(words ? 'btn' : 'iconbtn', 'heart', on && 'on')} aria-pressed=${on ? 'true' : 'false'} aria-label=${words ? undefined : `Save ${p.name}`} onClick=${() => toggleSaved(p)}><${Icon} name=${on ? 'hearted' : 'heart'} size=${words ? 20 : 24}/>${words && (on ? 'Saved' : 'Save')}</button>`;
}
export const inBag = id => sum(shop.cart.get().filter(l => l.id === id), l => l.qty);
export function addToBag(p, { note, quiet = false } = {}) {
  const have = inBag(p.id);
  if (!p.service && have + 1 > p.stock) { toast(p.stock <= 0 ? `${p.name} is sold` : p.single ? `${p.name} is already in your bag` : `We have ${p.stock}, and ${p.stock === 1 ? 'it is' : 'all of them are'} in your bag`, { bad: true, action: have ? 'Open bag' : undefined, onAction: () => bus.cart() }); return false; }
  shop.cart.add({ id: p.id, qty: 1, ...(note && { note }) });
  if (!quiet) toast(`Added ${p.name}`, { action: 'Open bag', onAction: () => bus.cart() });
  return true;
}

/* ---------- ring sizes: a letter, and the distance across the inside in millimetres (British Standard 6820) ---------- */
export const SIZES = [...'HIJKLMNOPQRSTUVWXYZ'].map((l, i) => { const round = 37.5 + 1.25 * (i + 7); return { l, mm: round / Math.PI, eu: Math.round(round) }; });
export const mine = createList('nila:mine', undefined, {});          // { size: 'N', mm: how many pixels a real millimetre takes on this screen }
export const sizeNote = l => l ? `Size ${l}` : 'We will ask your size';

/* ---------- tiles ---------- */
/* Opening a stone lets the colour of its tile run out over the whole page. */
const flood = e => { const f = e.currentTarget.closest('.st')?.querySelector('.fl'); if (f) f.style.viewTransitionName = 'room'; };
/* `on` is the colour of the page around it: a tile of the same colour turns itself inside out. */
export function StoneTile({ p: raw, eager = false, scale, on }) {
  const p = stoneOf(raw), o = shop.offer(p), gone = !canBuy(p);
  return html`<li class=${cx('st', gone && 'gone', on === p.room && 'same', !isCut(p) && 'ph')} data-room=${p.room} data-p=${p.id} style=${`--vt:g-${p.id}${scale ? `;--mm:${long(p)};--a:${(p.mm[0] / p.mm[1]).toFixed(3)}` : ''}`}><i class="fl"></i>
    <a class="st-p" href=${`#/p/${p.id}`} tabindex="-1" aria-hidden="true" onClick=${flood}><${Stone} p=${p} eager=${eager} data-morph/></a><${Heart} p=${p}/>
    <div class="st-t"><h3><a href=${`#/p/${p.id}`} onClick=${flood}>${title(p)}</a></h3><p>${told(p)}</p><p class="st-b"><${Price} p=${p}/>${gone ? html`<span>Sold</span>` : o.by && html`<span>${num(o.saving)} off</span>`}</p></div></li>`;
}
/* Jewellery: the photograph, with a tag in the colour of the piece. */
export function PieceTile({ p, eager = false, w = 460, on }) {
  const o = shop.offer(p), gone = !canBuy(p), room = p.room || 'honey';
  return html`<li class=${cx('pc', on === room && 'same', gone && 'gone')} data-room=${room} data-p=${p.id} style=${`--ar:${p.ar || 1}`}>
    <a class="pc-p" href=${`#/p/${p.id}`} tabindex="-1" aria-hidden="true"><${Photo} img=${p.img} ar=${p.ar || 1} w=${w} eager=${eager} data-morph/></a><${Heart} p=${p}/>
    <div class="pc-t"><h3><a href=${`#/p/${p.id}`}>${tied(p.name)}</a></h3><p class="pc-l">${tied(p.line)}</p><p class="pc-b"><${Price} p=${p}/>${gone ? html`<span>Sold out</span>` : o.by && html`<span>${num(o.saving)} off</span>`}</p></div></li>`;
}

/* Re-draw with everything gliding to its new place, where the browser can. */
export function glide(change) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return change();
  root.classList.add('gliding');
  const t = document.startViewTransition(async () => { change(); await new Promise(r => setTimeout(r)); });
  t.ready.catch(() => {}); t.finished.finally(() => root.classList.remove('gliding'));
}
