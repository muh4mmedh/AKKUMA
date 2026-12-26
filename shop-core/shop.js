/* One object per shop that the storefront and the back office both use. */
import { createStore, createCart, createList } from './store.js';
import { priceCart, offer } from './pricing.js';
import { num } from './format.js';

export function openShop(cfg, base = '') {
  const store = createStore(cfg), cart = createCart(cfg);
  const key = `shop-demo:${cfg.id}`;
  const src = (img, size = '') => !img ? '' : /^(data:|blob:|https?:)/.test(img) ? img : `${base}assets/${img}${size}.webp`;
  return {
    cfg, store, cart, base, src,
    wish: createList(`${key}:wish`), compare: createList(`${key}:compare`), mine: createList(`${key}:orders`), me: createList(`${key}:me`, undefined, {}),
    money: n => `${cfg.currency} ${num(n)}`,
    quote: opts => priceCart(cart.get(), store.get(), opts),
    offer: p => offer(p, store.get()),
    product: id => store.get().products[id],
    /* No number on purpose: WhatsApp then asks who to send it to, so a demo never messages a stranger. */
    whatsapp: text => `https://wa.me/?text=${encodeURIComponent(text)}`,
  };
}

/* What is on sale: visible products in catalogue order. */
export const onSale = s => Object.values(s.products).filter(p => !p.hidden && !p.service);
export const inCategory = (s, id) => onSale(s).filter(p => p.cat === id);
