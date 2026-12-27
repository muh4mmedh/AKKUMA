/* Arcfield Computers: the frame around every page, and which page to show. */
import { html, mount, useState, useEffect, useRef, useSub, onLeave, Icon, Dialog, Toasts, SkipLink, cx, go, tied } from '../shop-core/ui.js';
import { CartPanel, CheckoutPage, PayPage, OrderPage, DemoBar } from '../shop-core/checkout.js';
import { CreditsPage } from '../shop-core/credits.js';
import { search, count } from '../shop-core/catalogue.js';
import { onSale, inCategory } from '../shop-core/shop.js';
import { waysOf } from '../shop-core/store.js';
import { num, plural, inside } from '../shop-core/format.js';
import { shop, bus, Price } from './kit.js';
import { Home, Stores } from './home.js';
import { BuildPage } from './builder.js';
import { ShopPage, ProductPage, ComparePage, SavedPage, OffersPage, CollectionPage, RepairsPage, Track, NotFound } from './pages.js';

const LINKS = [['shop/laptops', 'Laptops'], ['shop/desktops', 'PCs'], ['shop/parts', 'Parts'], ['shop/monitors', 'Monitors'], ['offers', 'Offers'], ['build', 'Build a PC'], ['repairs', 'Repairs']];

function Header({ route }) {
  const s = useSub(shop.store), saved = useSub(shop.wish).length, here = route.path.join('/'); useSub(shop.cart);
  const n = shop.cart.count(), was = useRef(n), [bump, setBump] = useState(0);
  useEffect(() => { if (n > was.current) setBump(b => b + 1); was.current = n; }, [n]);
  return html`<header class="top"><button type="button" class="iconbtn mbtn" aria-label="Menu" onClick=${() => bus.menu()}><${Icon} name="menu" size=${26}/></button><a class="logo" href="#/">Arcfield</a>
    <nav aria-label="Main"><button type="button" onClick=${() => bus.menu()}>All<${Icon} name="down" size=${15}/></button>${LINKS.map(([to, t]) => html`<a key=${to} href=${`#/${to}`} aria-current=${here === to || (to !== 'build' && here.startsWith(to + '/')) ? 'page' : undefined}>${t}</a>`)}</nav>
    <button type="button" class="find" aria-label=${`Search ${onSale(s).length} products`} onClick=${() => bus.search()}><${Icon} name="search" size=${20}/><span>Search ${onSale(s).length} products</span><kbd aria-hidden="true">/</kbd></button>
    <a class="iconbtn sv-l" href="#/saved" aria-label=${`Saved, ${saved}`}><${Icon} name=${saved ? 'hearted' : 'heart'} size=${24}/></a>
    <button type="button" class="cartb" onClick=${() => bus.cart()} aria-label=${`Cart, ${plural(n, 'item')}`}><${Icon} name="cart" size=${22}/><b key=${bump} class=${bump ? 'bump' : ''}>${n}</b></button></header>`;
}

function Menu({ close }) {
  const s = useSub(shop.store), [at, setAt] = useState(0), c = s.categories[at] || s.categories[0], list = inCategory(s, c.id), subs = count(list, p => p.sub), brands = count(list, p => p.brand).slice(0, 6);
  return html`<div class="mega"><div class="mg-h"><span class="logo">Arcfield</span><button type="button" class="iconbtn" aria-label="Close" autofocus onClick=${close}><${Icon} name="x" size=${26}/></button></div>
    <ul class="mg-c">${s.categories.map((x, i) => html`<li key=${x.id}><a href=${`#/shop/${x.id}`} class=${i === at ? 'on' : ''} onMouseEnter=${() => setAt(i)} onFocus=${() => setAt(i)}>${tied(x.name)}</a></li>`)}</ul>
    <div class="mg-s"><div>${subs.length > 1 && html`<h2>By type</h2><ul>${subs.map(([x, n]) => html`<li key=${x}><a href=${`#/shop/${c.id}?sub=${encodeURIComponent(x)}`}>${x}</a></li>`)}</ul>`}</div><div>${brands.length > 1 && html`<h2>By brand</h2><ul>${brands.map(([x]) => html`<li key=${x}><a href=${`#/shop/${c.id}?brand=${encodeURIComponent(x)}`}>${x}</a></li>`)}</ul>`}</div></div>
    <div class="mg-p" aria-hidden="true"><i/><img key=${c.id} src=${shop.src(c.img)} alt=""/></div>
    <ul class="mg-l">${[['offers', 'Offers today'], ['build', 'Build a PC'], ['repairs', 'Repairs'], ['track', 'Track an order'], ['stores', 'Our shops'], ['compare', 'Compare'], ['saved', 'Saved']].map(([to, t]) => html`<li key=${to}><a href=${`#/${to}`}>${t}</a></li>`)}</ul></div>`;
}

function Search({ close }) {
  const s = useSub(shop.store), [q, setQ] = useState(''), all = onSale(s), found = search(all, q), box = useRef(), show = q.trim() ? found.slice(0, 7) : [...all].sort((a, b) => b.pop - a.pop).slice(0, 6);
  const cats = q.trim() ? s.categories.filter(c => c.name.toLowerCase().includes(q.trim().toLowerCase())) : [];
  const keys = e => { if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; const l = [...box.current.querySelectorAll('input,li a')], i = l.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1); if (l[i]) { e.preventDefault(); l[i].focus(); } };
  return html`<div class="srch" ref=${box} onKeyDown=${keys}><form role="search" onSubmit=${e => { e.preventDefault(); close(); go(q.trim() ? `shop?q=${encodeURIComponent(q.trim())}` : 'shop'); }}><${Icon} name="search" size=${28}/><input type="search" aria-label="Search products" placeholder="Try “4K” or “DDR5”" autofocus autocomplete="off" spellcheck="false" value=${q} onInput=${e => setQ(e.target.value)}/><button type="button" class="iconbtn" aria-label="Close" onClick=${close}><${Icon} name="x" size=${26}/></button></form>
    <p class="srch-t" aria-live="polite">${q.trim() ? found.length ? plural(found.length, 'product') : `Nothing for “${q.trim()}”. Try a brand or a shorter word.` : 'Popular this week'}</p>
    <ul>${cats.map(c => html`<li key=${c.id}><a href=${`#/shop/${c.id}`}><img src=${shop.src(c.img, '@s')} alt=""/><span><b>All ${inside(c.name)}</b></span></a></li>`)}${show.map(p => html`<li key=${p.id} data-p=${p.id}><a href=${`#/p/${p.id}`}><img class=${p.photo ? 'photo' : ''} src=${shop.src(p.img, '@s')} alt=""/><span><b>${tied(p.name)}</b><small>${tied(p.line)}</small></span><${Price} p=${p}/></a></li>`)}</ul>
    ${found.length > 7 && html`<a class="btn main" href=${`#/shop?q=${encodeURIComponent(q.trim())}`}>See all ${found.length}</a>`}</div>`;
}

function CompareBar({ route }) {
  const s = useSub(shop.store), l = useSub(shop.compare).map(i => s.products[i]).filter(Boolean);
  if (!l.length || !['shop', 'p', 'c', 'offers', 'saved'].includes(route.path[0])) return null;
  return html`<aside class=${cx('cbar', route.path[0] === 'p' && 'left')} aria-label="Compare">${l.map(p => html`<img key=${p.id} class=${p.photo ? 'photo' : ''} src=${shop.src(p.img, '@s')} alt=${p.name}/>`)}<a class="btn main small" href="#/compare">${l.length > 1 ? `Compare ${l.length}` : 'Pick one more'}</a><button type="button" class="iconbtn" aria-label="Clear the comparison" onClick=${() => shop.compare.set([])}><${Icon} name="x" size=${20}/></button></aside>`;
}

function Footer() {
  const s = useSub(shop.store);
  return html`<footer class="foot"><div class="fcols"><div><h2>Shop</h2><ul>${s.categories.map(c => html`<li key=${c.id}><a href=${`#/shop/${c.id}`}>${tied(c.name)}</a></li>`)}</ul></div>
      <div><h2>Help</h2><ul>${[['track', 'Track an order or repair'], ['repairs', 'Book a repair'], ['build', 'Build a PC'], ['compare', 'Compare products'], ['saved', 'Saved products'], ['stores', 'Our shops']].map(([to, t]) => html`<li key=${to}><a href=${`#/${to}`}>${t}</a></li>`)}</ul></div>
      <div><h2>Talk to us</h2><ul>${shop.cfg.stores.map(x => html`<li key=${x.name}>${x.name}, <a href=${`tel:${x.phone.replace(/\s/g, '')}`}>${x.phone}</a></li>`)}<li><a href=${shop.whatsapp('Hi Arcfield, I have a question.')} target="_blank" rel="noopener">Message us on WhatsApp</a></li></ul><p>We take cash, Visa, Mastercard${waysOf(s.settings).includes('bank') ? ', Amex and bank transfer' : ' and Amex'}.${s.settings.vat > 0 ? ' Prices include VAT.' : ''}</p></div>
      <div><h2>About this demo</h2><p>Arcfield is a made-up shop that shows what Ark Devs builds for computer shops. The products, prices and people are samples, and photos may not show the exact item.</p><p><a href="manage/">Open the back office</a></p><p><a href="#/credits">Photo credits</a></p></div></div>
    <a class="giant" href="#/" aria-label="Arcfield, back to the front page"><span aria-hidden="true">Arcfield</span></a></footer>`;
}

function Page({ route }) {
  const [a, b] = route.path;
  switch (a) {
    case undefined: return html`<${Home}/>`;
    case 'shop': return html`<${ShopPage} key=${b || 'all'} route=${route}/>`;
    case 'p': return html`<${ProductPage} key=${b} id=${b}/>`;
    case 'c': return html`<${CollectionPage} key=${b} id=${b}/>`;
    case 'offers': return html`<${OffersPage}/>`;
    case 'compare': return html`<${ComparePage}/>`;
    case 'saved': return html`<${SavedPage}/>`;
    case 'build': return html`<${BuildPage} route=${route}/>`;
    case 'repairs': return html`<${RepairsPage}/>`;
    case 'track': return html`<${Track} route=${route}/>`;
    case 'credits': return html`<${CreditsPage} shop=${shop}/>`;
    case 'stores': return html`<main id="main"><${Stores} full/></main>`;
    case 'checkout': return html`<${CheckoutPage} shop=${shop}/>`;
    case 'pay': return html`<${PayPage} shop=${shop}/>`;
    case 'order': return html`<${OrderPage} shop=${shop} no=${b} fresh=${route.q.get('new') === '1'}/>`;
    default: return html`<${NotFound}/>`;
  }
}

function App({ route }) {
  const [panel, setPanel] = useState(null), close = () => setPanel(null);
  bus.cart = () => setPanel('cart'); bus.search = () => setPanel('search'); bus.menu = () => setPanel('menu');
  useEffect(() => onLeave(close), []);
  useEffect(() => {
    const f = e => { if (e.key === '/' && !e.ctrlKey && !e.metaKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && !document.querySelector('dialog[open]')) { e.preventDefault(); setPanel('search'); } };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, []);
  return html`<${SkipLink}/><${DemoBar} shop=${shop}/><${Header} route=${route}/><${Page} route=${route}/><${Footer}/><${CompareBar} route=${route}/>
    <${Dialog} open=${panel === 'cart'} onClose=${close} class="drawer" labelledby="cart-title"><${CartPanel} shop=${shop} onClose=${close}/><//>
    <${Dialog} open=${panel === 'search'} onClose=${close} class="topsheet" label="Search"><${Search} close=${close}/><//>
    <${Dialog} open=${panel === 'menu'} onClose=${close} class="topsheet menu" label="Menu"><${Menu} close=${close}/><//><${Toasts}/>`;
}

mount(App, document.getElementById('app'));
