/* Orbyte Computers: the frame around every page, and which page to show. */
import { html, mount, useState, useEffect, useRef, useSub, onLeave, Icon, Dialog, Toasts, SkipLink, cx, go, tied } from '../shop-core/ui.js';
import { CartPanel, CheckoutPage, PayPage, OrderPage, DemoBar } from '../shop-core/checkout.js';
import { CreditsPage } from '../shop-core/credits.js';
import { onSale } from '../shop-core/shop.js';
import { num, plural, inside } from '../shop-core/format.js';
import { paper, nameOf } from './paper.js';
import { shop, bus, find, Copy, Price } from './kit.js';
import { said } from './list.js';
import { Home, Visit } from './home.js';
import { BuildPage } from './builder.js';
import { ShopPage, ProductPage, OffersPage, CollectionPage, RepairsPage, Track, NotFound } from './pages.js';

const LINKS = [['shop', 'Price list'], ['build', 'PC builder'], ['offers', 'Combos'], ['repairs', 'Repairs'], ['stores', 'Visit']];

function Header({ route }) {
  useSub(shop.cart); const n = shop.cart.count(), here = route.path[0], was = useRef(n), [bump, setBump] = useState(0);
  useEffect(() => { if (n > was.current) setBump(b => b + 1); was.current = n; }, [n]);
  return html`<header class="top"><a class="logo" href="#/">Orbyte</a><nav aria-label="Main">${LINKS.map(([to, t]) => html`<a key=${to} href=${`#/${to}`} aria-current=${here === to || (to === 'shop' && (here === 'p' || here === 'c')) ? 'page' : undefined}>${t}</a>`)}</nav>
    <div class="top-r"><button type="button" class="iconbtn" aria-label="Search" onClick=${() => bus.search()}><${Icon} name="search" size=${24}/></button><button type="button" class="cartb" onClick=${() => bus.cart()} aria-label=${`Cart ${plural(n, 'item')}`}><${Icon} name="cart" size=${22}/><span>Cart</span> <b key=${bump} class=${bump ? 'bump' : ''}>${n}</b></button><button type="button" class="iconbtn mbtn" aria-label="Menu" onClick=${() => bus.menu()}><${Icon} name="menu" size=${26}/></button></div></header>`;
}

function Search({ close }) {
  const s = useSub(shop.store), [q, setQ] = useState(''), box = useRef(), v = { q, sort: 'popular' }, hits = q.trim() ? find(s, v, onSale(s)) : [], show = hits.slice(0, 7), cats = q.trim() ? s.categories.filter(c => c.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 2) : [];
  const keys = e => { if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; const l = [...box.current.querySelectorAll('input,li a')], i = l.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1); if (l[i]) { e.preventDefault(); l[i].focus(); } };
  return html`<div class="srch" ref=${box} onKeyDown=${keys}><form role="search" onSubmit=${e => { e.preventDefault(); if (show[0]) { close(); go(`p/${show[0].id}`); } }}><${Icon} name="search" size=${28}/><input type="search" aria-label="Search every part" placeholder="Try “RTX” or “used under 50,000”" autocomplete="off" spellcheck="false" enterkeyhint="search" autofocus value=${q} onInput=${e => setQ(e.target.value)}/><button type="button" class="iconbtn" aria-label="Close" onClick=${close}><${Icon} name="x" size=${24}/></button></form>
    <p class="srch-t" aria-live="polite">${q.trim() ? hits.length ? said(v, hits.length) : 'Nothing on the list matches. Try a brand or a shorter word.' : 'Or go straight to a department'}</p>
    ${q.trim() ? html`<ul>${cats.map(c => html`<li key=${c.id}><a href=${`#/shop/${c.id}`}><${Copy} img=${c.img} w=${96}/><span><b>All ${inside(c.name)}</b></span></a></li>`)}${show.map(p => html`<li key=${p.id} data-p=${p.id}><a href=${`#/p/${p.id}`}><${Copy} img=${p.img} w=${96} data-morph=""/><span><b>${tied(p.name)}</b><small>${tied(p.line)}</small></span><${Price} p=${p}/></a></li>`)}</ul>`
    : html`<ul class="srch-c">${s.categories.map(c => html`<li key=${c.id}><a href=${`#/shop/${c.id}`}>${tied(c.name)}</a></li>`)}</ul>`}</div>`;
}

const Menu = ({ close }) => { const s = useSub(shop.store); return html`<div class="menu"><div class="mn-h"><span class="logo">Orbyte</span><button type="button" class="iconbtn" aria-label="Close" autofocus onClick=${close}><${Icon} name="x" size=${26}/></button></div><ul class="mn-m">${LINKS.map(([to, t]) => html`<li key=${to}><a href=${`#/${to}`}>${t}</a></li>`)}<li><a href="#/track">Track an order or repair</a></li></ul><ul class="mn-c">${s.categories.map(c => html`<li key=${c.id}><a href=${`#/shop/${c.id}`}>${tied(c.name)}</a></li>`)}</ul></div>`; };

function Paper() {
  const h = useSub(paper);
  return html`<div class="f-paper"><label for="f-hue">Paper colour: ${nameOf(h)}</label><input id="f-hue" type="range" min="0" max="355" step="5" value=${Math.round(h / 5) * 5 % 360} aria-valuetext=${nameOf(h)} onInput=${e => paper.set(+e.target.value)}/></div>`;
}

function Footer() {
  const s = useSub(shop.store), x = shop.cfg.stores[0];
  return html`<footer class="foot"><div class="fcols"><div><h2>Price list</h2><ul>${s.categories.map(c => html`<li key=${c.id}><a href=${`#/shop/${c.id}`}>${tied(c.name)}</a></li>`)}</ul></div>
      <div><h2>Help</h2><ul>${[['track', 'Track an order or repair'], ['repairs', 'Book a repair'], ['build', 'PC builder'], ['offers', 'Combos and price drops'], ['stores', 'Find the shop']].map(([to, t]) => html`<li key=${to}><a href=${`#/${to}`}>${t}</a></li>`)}<li><a href=${`tel:${x.phone.replace(/\s/g, '')}`}>${x.phone}</a></li></ul><${Paper}/></div>
      <div><h2>About this demo</h2><p>Orbyte is a made-up shop that shows what Ark Devs builds for computer shops. The products, prices and people are samples, and photos may not show the exact item.</p><p><a href="manage/">Open the back office</a></p><p><a href="#/credits">Photo credits</a></p></div></div>
    <a class="giant" href="#/" aria-label="Orbyte, back to the front page"><span aria-hidden="true">Orbyte</span></a></footer>`;
}

/* Only on paper: who the printed list or quote is from. */
const Letterhead = () => { const x = shop.cfg.stores[0]; return html`<p class="letter"><b>${shop.cfg.name}</b><span>${x.address}, ${x.name}</span><span>${x.phone}</span></p>`; };

function Page({ route }) {
  const [a, b] = route.path;
  switch (a) {
    case undefined: return html`<${Home}/>`;
    case 'shop': return html`<${ShopPage} key=${b || 'all'} cat=${b}/>`;
    case 'p': return html`<${ProductPage} key=${b} id=${b}/>`;
    case 'c': return html`<${CollectionPage} key=${b} id=${b}/>`;
    case 'offers': return html`<${OffersPage}/>`;
    case 'build': return html`<${BuildPage} route=${route}/>`;
    case 'repairs': return html`<${RepairsPage}/>`;
    case 'track': return html`<${Track} route=${route}/>`;
    case 'credits': return html`<${CreditsPage} shop=${shop}/>`;
    case 'stores': return html`<main id="main"><${Visit} full/></main>`;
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
  return html`<${SkipLink}/><${DemoBar} shop=${shop}/><${Letterhead}/><${Header} route=${route}/><${Page} route=${route}/><${Footer}/>
    <${Dialog} open=${panel === 'cart'} onClose=${close} class="drawer" labelledby="cart-title"><${CartPanel} shop=${shop} onClose=${close} opening="Hi Orbyte, can you quote me for these?"/><//>
    <${Dialog} open=${panel === 'search'} onClose=${close} class="topsheet" label="Search"><${Search} close=${close}/><//>
    <${Dialog} open=${panel === 'menu'} onClose=${close} class="topsheet tall" label="Menu"><${Menu} close=${close}/><//><${Toasts}/>`;
}

mount(App, document.getElementById('app'));
