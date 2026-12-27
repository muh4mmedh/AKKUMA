/* Arcfield's own building blocks: the product card, prices and the tilting "stage" that products stand on. */
import { openShop } from '../shop-core/shop.js';
import { html, useSub, Icon, cx, toast, stockText, stockClass, canBuy, setIcons, tied } from '../shop-core/ui.js';
import { num } from '../shop-core/format.js';
import { sum } from '../shop-core/pricing.js';
import bold from '../shop-core/icons/bold.js';
import fill from '../shop-core/icons/fill.js';
import cfg from './data.js';

setIcons({ ...bold, hearted: fill.heart });
export const shop = openShop(cfg);
export const bus = { cart() {}, search() {}, menu() {} };      // set by app.js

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
export function toggleCompare(p) {
  const l = shop.compare.get();
  if (l.includes(p.id)) shop.compare.set(l.filter(x => x !== p.id));
  else if (l.length >= 4) toast('You can compare four products. Take one out first.', { bad: true });
  else shop.compare.set([...l, p.id]);
}

export const Rs = ({ n }) => html`<b class="rs"><sup>Rs</sup>${num(n)}</b>`;
export function Price({ p, extra = 0 }) {
  const o = shop.offer(p);
  return html`<span class=${cx('price', o.saving > 0 && 'cut', o.price + extra >= 1e6 && 'long')}><${Rs} n=${o.price + extra}/>${o.saving > 0 && html` <s><span class="sr">Normal price </span>Rs\u00a0${num(p.price + extra)}</s>`}</span>`;
}
export const Stock = ({ p }) => html`<span class=${cx('st', stockClass(p))}><i/>${stockText(p)}</span>`;
/* Digits that keep their width, for the countdown. */
export const Digits = ({ text }) => html`<span class="digits" aria-hidden="true">${[...text].map((c, i) => html`<i key=${i} class=${/\d/.test(c) ? '' : 'sep'}>${c}</i>`)}</span>`;

export function Card({ p, eager = false }) {
  const liked = useSub(shop.wish).includes(p.id), comparing = useSub(shop.compare).includes(p.id), o = shop.offer(p), to = `#/p/${p.id}`;
  return html`<article class=${cx('card', p.photo && 'photo', !canBuy(p) && 'gone')} data-p=${p.id}>
    <a class="pic" href=${to} tabindex="-1" aria-hidden="true"><img data-morph src=${shop.src(p.img, '@s')} alt="" width="320" height="320" loading=${eager ? 'eager' : 'lazy'} decoding="async"/></a>
    ${o.saving > 0 && html`<span class="flag">Save <span>Rs\u00a0</span>${num(o.saving)}</span>`}
    <button type="button" class=${cx('iconbtn like', liked && 'on')} aria-pressed=${liked ? 'true' : 'false'} aria-label=${`Save ${p.name}`} onClick=${() => toggleSaved(p)}><${Icon} name=${liked ? 'hearted' : 'heart'} size=${22}/></button>
    <h3><a href=${to}>${tied(p.name)}</a></h3><p class="line">${tied(p.line)}</p>
    <div class="row"><div><${Price} p=${p}/><${Stock} p=${p}/></div>
      <button type="button" class="plus" disabled=${!canBuy(p)} aria-label=${`Add ${p.name} to cart`} onClick=${() => addToCart(p)}><${Icon} name="plus" size=${22}/></button></div>
    <label class="cmp"><input type="checkbox" checked=${comparing} onChange=${() => toggleCompare(p)}/>Compare</label>
  </article>`;
}
export const Grid = ({ list, eager = 0 }) => html`<ul class="grid">${list.map((p, i) => html`<li key=${p.id}><${Card} p=${p} eager=${i < eager}/></li>`)}</ul>`;
