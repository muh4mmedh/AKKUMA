/* Lumora Computers: the frame around every page, and which page to show. */
import { html, mount, useState, useEffect, useRef, useSub, useEvery, onLeave, Icon, Dialog, Toasts, SkipLink, cx, go, tied } from '../shop-core/ui.js';
import { CartPanel, CheckoutPage, PayPage, OrderPage, DemoBar } from '../shop-core/checkout.js';
import { CreditsPage } from '../shop-core/credits.js';
import { search } from '../shop-core/catalogue.js';
import { onSale, inCategory } from '../shop-core/shop.js';
import { plural, inside } from '../shop-core/format.js';
import { shop, bus, Price, Photo, shape, linkTo } from './kit.js';
import { sun, part, paint, LIGHT } from './light.js';
import { Home, Stores } from './home.js';
import { Configure } from './configure.js';
import { ShopPage, ProductPage, CollectionPage, SavedPage, CarePage, BusinessPage, Track, NotFound } from './pages.js';

const LINKS = [['shop/laptops', 'Laptops'], ['configure', 'Lumora One'], ['shop?sale=1', 'Offers'], ['business', 'Business'], ['care', 'Care']];
const NEXT = { day: ['golden', 17.5], golden: ['night', 20.5], night: ['day', 11] };

/* The shop's light can be changed from any page. On the front page the sun itself does it. */
function LightSwitch() {
  const hour = useSub(sun); useEvery(60000, hour === null); const p = part(sun.at()), [to, h] = NEXT[p];
  return html`<button type="button" class="iconbtn" aria-label=${`Light: ${LIGHT[p]}. Change to ${LIGHT[to]}`} title=${`Change to ${LIGHT[to]}`} onClick=${() => sun.set(h)}><${Icon} name=${{ day: 'sun', golden: 'horizon', night: 'moon' }[p]} size=${26}/></button>`;
}

function Header({ route }) {
  const saved = useSub(shop.wish).length, here = `${route.path.join('/')}${route.q.get('sale') === '1' ? '?sale=1' : ''}`; useSub(shop.cart);
  const n = shop.cart.count(), was = useRef(n), [bump, setBump] = useState(0), bar = useRef(), home = !route.path.length, [over, setOver] = useState(home);
  useEffect(() => { if (n > was.current) setBump(b => b + 1); was.current = n; }, [n]);
  useEffect(() => { if (!home) { setOver(false); return; } const f = () => setOver(scrollY < 40); f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, [home]);
  return html`<header class=${cx('top', home && 'home', over && 'over')} ref=${bar}><a class="logo" href="#/">Lumora</a>
    <nav aria-label="Main"><button type="button" onClick=${() => bus.menu()}>Shop<${Icon} name="down" size=${15}/></button>${LINKS.map(([to, t]) => html`<a key=${to} href=${`#/${to}`} aria-current=${here === to ? 'page' : undefined}>${t}</a>`)}</nav>
    <div class="tools"><${LightSwitch}/><button type="button" class="iconbtn" aria-label="Search" onClick=${() => bus.search()}><${Icon} name="search" size=${26}/></button><a class="iconbtn sv-l" href="#/saved" aria-label=${`Saved, ${saved}`}><${Icon} name=${saved ? 'hearted' : 'heart'} size=${26}/></a>
      <button type="button" class="iconbtn cartb" onClick=${() => bus.cart()} aria-label=${`Cart, ${plural(n, 'item')}`}><${Icon} name="bag" size=${26}/>${n > 0 && html`<b key=${bump} class=${bump ? 'bump' : ''}>${n}</b>`}</button><button type="button" class="iconbtn mbtn" aria-label="Menu" onClick=${() => bus.menu()}><${Icon} name="menu" size=${28}/></button></div></header>`;
}

function Menu({ close }) {
  const s = useSub(shop.store), AR = { laptops: 1.5, desktops: 1.077, keys: 1.553, sound: 1, home: 1.5 };
  return html`<div class="mnu"><div class="mn-h"><span class="logo">Lumora</span><button type="button" class="iconbtn" aria-label="Close" autofocus onClick=${close}><${Icon} name="x" size=${26}/></button></div>
    <ul class="mn-c">${s.categories.map(c => { const ar = AR[c.id] || 1.2; return html`<li key=${c.id} style=${`--ar:${ar}`}><a href=${`#/shop/${c.id}`}><${Photo} img=${c.img} ar=${ar} w=${360} eager/><b>${tied(c.name)}</b><span>${plural(inCategory(s, c.id).length, 'product')}</span></a></li>`; })}</ul>
    <ul class="mn-l">${[['shop', 'Everything'], ...LINKS.slice(1), ['stores', 'Our shops'], ['track', 'Track an order'], ['saved', 'Saved']].map(([to, t]) => html`<li key=${to}><a href=${`#/${to}`}>${t}</a></li>`)}</ul></div>`;
}

function Search({ close }) {
  const s = useSub(shop.store), [q, setQ] = useState(''), all = onSale(s), found = search(all, q), box = useRef(), show = q.trim() ? found.slice(0, 6) : [...all].sort((a, b) => b.pop - a.pop).slice(0, 4), cats = q.trim() ? s.categories.filter(c => c.name.toLowerCase().includes(q.trim().toLowerCase())) : [];
  const keys = e => { if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; const l = [...box.current.querySelectorAll('input,li a')], i = l.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1); if (l[i]) { e.preventDefault(); l[i].focus(); } };
  return html`<div class="srch" ref=${box} onKeyDown=${keys}><form role="search" onSubmit=${e => { e.preventDefault(); close(); go(q.trim() ? `shop?q=${encodeURIComponent(q.trim())}` : 'shop'); }}><${Icon} name="search" size=${30}/><input type="search" aria-label="Search products" placeholder="Try “OLED” or “mouse”" autofocus autocomplete="off" spellcheck="false" value=${q} onInput=${e => setQ(e.target.value)}/><button type="button" class="iconbtn" aria-label="Close" onClick=${close}><${Icon} name="x" size=${26}/></button></form>
    <p class="srch-t" aria-live="polite">${q.trim() ? found.length ? plural(found.length, 'product') : `Nothing for “${q.trim()}”. Try a brand or a shorter word.` : 'People often look for these'}</p>
    <ul>${cats.map(c => html`<li key=${c.id}><a href=${`#/shop/${c.id}`}><img src=${shop.src(c.img, '@s')} alt=""/><span><b>All ${inside(c.name)}</b></span></a></li>`)}${show.map(p => html`<li key=${p.id} data-p=${p.id}><a href=${linkTo(p)}><img class=${p.photo === false ? 'cutout' : ''} src=${shop.src(p.img, '@s')} alt=""/><span><b>${tied(p.name)}</b><small>${tied(p.line)}</small></span><${Price} p=${p} from=${p.id === 'lumora-one'}/></a></li>`)}</ul>
    ${found.length > 6 && html`<a class="btn main" href=${`#/shop?q=${encodeURIComponent(q.trim())}`}>See all ${found.length}</a>`}</div>`;
}

function Footer() {
  const s = useSub(shop.store), list = l => html`<ul>${l.map(([to, t]) => html`<li key=${to}><a href=${`#/${to}`}>${t}</a></li>`)}</ul>`;
  return html`<footer class="foot"><a class="logo" href="#/" aria-label="Lumora, back to the front page">Lumora</a><div class="fcols"><div><h2>Shop</h2>${list([...s.categories.map(c => [`shop/${c.id}`, c.name]), ['configure', 'Lumora One']])}</div>
      <div><h2>Help</h2>${list([['care', 'Warranty and repairs'], ['track', 'Track an order or repair'], ['business', 'For business'], ['saved', 'Saved products']])}</div>
      <div><h2>Come in</h2><ul>${shop.cfg.stores.map(x => html`<li key=${x.name}>${x.address}<br/><a href=${`tel:${x.phone.replace(/\s/g, '')}`}>${x.phone}</a></li>`)}<li><a href=${shop.whatsapp('Hi Lumora, I have a question.')} target="_blank" rel="noopener">Message us on WhatsApp</a></li></ul></div>
      <div><h2>About this demo</h2><p>Lumora is a made-up shop that shows what Ark Devs builds for computer shops. The products, prices and people are samples, and photos may not show the exact item.</p><ul><li><a href="manage/">Open the back office</a></li><li><a href="#/credits">Photo credits</a></li></ul></div></div></footer>`;
}

function Page({ route }) {
  const [a, b] = route.path;
  switch (a) {
    case undefined: return html`<${Home}/>`;
    case 'shop': return html`<${ShopPage} key=${b || 'all'} route=${route}/>`;
    case 'p': return html`<${ProductPage} key=${b} id=${b}/>`;
    case 'c': return html`<${CollectionPage} key=${b} id=${b}/>`;
    case 'configure': return html`<${Configure}/>`;
    case 'saved': return html`<${SavedPage}/>`;
    case 'care': return html`<${CarePage}/>`;
    case 'business': return html`<${BusinessPage}/>`;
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
  const [panel, setPanel] = useState(null), close = () => setPanel(null), hour = useSub(sun);
  bus.cart = () => setPanel('cart'); bus.search = () => setPanel('search'); bus.menu = () => setPanel('menu');
  useEffect(() => onLeave(close), []);
  useEffect(() => { paint(); if (hour !== null) return; const t = setInterval(paint, 60000); return () => clearInterval(t); }, [hour]);
  useEffect(() => {
    const f = e => { if (e.key === '/' && !e.ctrlKey && !e.metaKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && !document.querySelector('dialog[open]')) { e.preventDefault(); setPanel('search'); } };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, []);
  return html`<${SkipLink}/><${DemoBar} shop=${shop}/><${Header} route=${route}/><${Page} route=${route}/><${Footer}/>
    <${Dialog} open=${panel === 'cart'} onClose=${close} class="drawer" labelledby="cart-title"><${CartPanel} shop=${shop} onClose=${close}/><//>
    <${Dialog} open=${panel === 'search'} onClose=${close} class="topsheet" label="Search"><${Search} close=${close}/><//>
    <${Dialog} open=${panel === 'menu'} onClose=${close} class="topsheet" label="Menu"><${Menu} close=${close}/><//><${Toasts}/>`;
}

mount(App, document.getElementById('app'));
