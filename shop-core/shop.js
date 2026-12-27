/* One object per shop that the storefront and the back office both use. */
import { createStore, createCart, createList, words } from './store.js';
import { priceCart, offer } from './pricing.js';
import { num } from './format.js';

/* What stands in until a product has a photo: the back office's own small icon, on whatever is behind it. Icons: Phosphor, MIT. */
const sign = d => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="-352 -352 960 960"><path fill="#888" d="${d}"/></svg>`)}`;
const NO_PHOTO = sign('M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40Zm0,16V158.75l-26.07-26.06a16,16,0,0,0-22.63,0l-20,20-44-44a16,16,0,0,0-22.62,0L40,149.37V56ZM40,172l52-52,80,80H40Zm176,28H194.63l-36-36,20-20L216,181.38V200ZM144,100a12,12,0,1,1,12,12A12,12,0,0,1,144,100Z');
const SERVICE = sign('M226.76,69a8,8,0,0,0-12.84-2.88l-40.3,37.19-17.23-3.7-3.7-17.23,37.19-40.3A8,8,0,0,0,187,29.24,72,72,0,0,0,88,96,72.34,72.34,0,0,0,94,124.94L33.79,177c-.15.12-.29.26-.43.39a32,32,0,0,0,45.26,45.26c.13-.13.27-.28.39-.42L131.06,162A72,72,0,0,0,232,96,71.56,71.56,0,0,0,226.76,69ZM160,152a56.14,56.14,0,0,1-27.07-7,8,8,0,0,0-9.92,1.77L67.11,211.51a16,16,0,0,1-22.62-22.62L109.18,133a8,8,0,0,0,1.77-9.93,56,56,0,0,1,58.36-82.31l-31.2,33.81a8,8,0,0,0-1.94,7.1L141.83,108a8,8,0,0,0,6.14,6.14l26.35,5.66a8,8,0,0,0,7.1-1.94l33.81-31.2A56.06,56.06,0,0,1,160,152Z');

export function openShop(cfg, base = '') {
  const store = createStore(cfg), cart = createCart(cfg);
  const key = `shop-demo:${cfg.id}`;
  const src = (img, size = '') => !img ? NO_PHOTO : /^(data:|blob:|https?:)/.test(img) ? img : `${base}assets/${img}${size}.webp`;
  return {
    cfg, store, cart, base, src, words: words(cfg), pic: (p, size) => !p?.img && p?.service ? SERVICE : src(p?.img, size),
    /* Set for a product that was cut out of its photo, so that it is shown whole and never cropped. Only for a shop that asks for it. */
    cut: p => cfg.cutouts && p?.img && p.photo !== true && !/^(data|blob):/.test(p.img) ? 'cut' : undefined,
    wish: createList(`${key}:wish`), compare: createList(`${key}:compare`), mine: createList(`${key}:orders`), me: createList(`${key}:me`, undefined, {}),
    money: n => `${cfg.currency}\u00a0${num(n)}`,      // the space never breaks, so a price stays on one line
    quote: opts => priceCart(cart.get(), store.get(), opts),
    offer: p => offer(p, store.get()),
    product: id => store.get().products[id],
    /* No number on purpose: WhatsApp then asks who to send it to, so a demo never messages a stranger. */
    whatsapp: text => `https://wa.me/?text=${encodeURIComponent(text.replace(/\u00a0/g, ' '))}`,
  };
}

/* What is on sale: visible products in catalogue order. */
export const onSale = s => Object.values(s.products).filter(p => !p.hidden && !p.service);
export const inCategory = (s, id) => onSale(s).filter(p => p.cat === id);
