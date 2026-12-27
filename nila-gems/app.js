/* Nila Gems: the frame around every page, and which page to show. */
import { html, mount, useState, useEffect, useRef, useSub, onLeave, Icon, Dialog, Toasts, SkipLink, cx, go, tied } from '../shop-core/ui.js';
import { CartPanel, CheckoutPage, PayPage, OrderPage, DemoBar } from '../shop-core/checkout.js';
import { CreditsPage } from '../shop-core/credits.js';
import { search } from '../shop-core/catalogue.js';
import { onSale, inCategory } from '../shop-core/shop.js';
import { plural } from '../shop-core/format.js';
import { shop, bus, useRoom, Price, isCut } from './kit.js';
import { Home } from './home.js';
import { StonesPage } from './stones.js';
import { SetPage } from './set.js';
import { JewelleryPage, ProductPage, OffersPage, CollectionPage, SavedPage, SizePage, WorkshopPage, GuidePage, VisitPage, Track, NotFound } from './pages.js';

const LINKS = [['stones', 'Stones'], ['shop', 'Jewellery'], ['set', 'Have one set'], ['workshop', 'Workshop'], ['visit', 'Visit']];

function Header({ route }) {
  const saved = useSub(shop.wish).length, here = route.path[0] || ''; useSub(shop.cart);
  const n = shop.cart.count(), was = useRef(n), [bump, setBump] = useState(0), home = !route.path.length, [over, setOver] = useState(home);
  useEffect(() => { if (n > was.current) setBump(b => b + 1); was.current = n; }, [n]);
  useEffect(() => { if (!home) { setOver(false); return; } const f = () => setOver(scrollY < innerHeight * .7); f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, [home]);
  return html`<header class=${cx('top', home && 'home', over && 'over')}><a class="logo" href="#/" aria-label="Nila Gems, front page" tabindex=${over ? -1 : undefined}>Nila</a>
    <nav aria-label="Main">${LINKS.map(([to, t]) => html`<a key=${to} href=${`#/${to}`} aria-current=${here === to ? 'page' : undefined}>${t}</a>`)}</nav>
    <div class="tools"><button type="button" class="iconbtn" aria-label="Search" onClick=${() => bus.search()}><${Icon} name="search" size=${26}/></button><a class="iconbtn sv-l" href="#/saved" aria-label=${`Saved, ${saved}`}><${Icon} name=${saved ? 'hearted' : 'heart'} size=${26}/></a>
      <button type="button" class="iconbtn cartb" onClick=${() => bus.cart()} aria-label=${`Bag, ${plural(n, 'piece')}`}><${Icon} name="bag" size=${26}/>${n > 0 && html`<b key=${bump} class=${bump ? 'bump' : ''}>${n}</b>`}</button><button type="button" class="iconbtn mbtn" aria-label="Menu" onClick=${() => bus.menu()}><${Icon} name="menu" size=${28}/></button></div></header>`;
}

function Menu({ close }) {
  const s = useSub(shop.store), cats = s.categories.filter(c => c.id !== 'settings');
  return html`<div class="mnu"><div class="mn-h"><span class="logo">Nila</span><button type="button" class="iconbtn" aria-label="Close" autofocus onClick=${close}><${Icon} name="x" size=${26}/></button></div>
    <ul class="mn-c">${cats.map(c => html`<li key=${c.id}><a href=${c.id === 'stones' ? '#/stones' : `#/shop/${c.id}`}><b>${tied(c.name)}</b><span>${inCategory(s, c.id).length}</span></a></li>`)}</ul>
    <ul class="mn-l">${[['set', 'Have one set'], ['offers', 'Offers'], ['size', 'Ring sizes and real sizes'], ['guide', 'Before you buy a stone'], ['workshop', 'Workshop'], ['track', 'Track an order or a job'], ['visit', 'Visit'], ['saved', 'Saved']].map(([to, t]) => html`<li key=${to}><a href=${`#/${to}`}>${t}</a></li>`)}</ul></div>`;
}

function Search({ close }) {
  const s = useSub(shop.store), [q, setQ] = useState(''), all = onSale(s), found = search(all, q), box = useRef(), show = q.trim() ? found.slice(0, 6) : [...all].sort((a, b) => b.pop - a.pop).slice(0, 4);
  const keys = e => { if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; const l = [...box.current.querySelectorAll('input,li a')], i = l.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1); if (l[i]) { e.preventDefault(); l[i].focus(); } };
  return html`<div class="srch" ref=${box} onKeyDown=${keys}><form role="search" onSubmit=${e => { e.preventDefault(); close(); go(q.trim() ? `shop?q=${encodeURIComponent(q.trim())}` : 'stones'); }}><${Icon} name="search" size=${30}/><input type="search" aria-label="Search stones and jewellery" placeholder="Try “pink” or “pear”" autofocus autocomplete="off" spellcheck="false" value=${q} onInput=${e => setQ(e.target.value)}/><button type="button" class="iconbtn" aria-label="Close" onClick=${close}><${Icon} name="x" size=${26}/></button></form>
    <p class="srch-t" aria-live="polite">${q.trim() ? found.length ? plural(found.length, 'piece') : `Nothing for “${q.trim()}”. Try a stone, a colour or a shape.` : 'People are looking at these'}</p>
    <ul>${show.map(p => html`<li key=${p.id} data-room=${p.room} data-p=${p.id}><a href=${`#/p/${p.id}`}><img class=${isCut(p) ? 'cut' : ''} src=${shop.src(p.img, '@s')} alt=""/><span><b>${tied(p.name)}</b><small>${tied(p.line)}</small></span><${Price} p=${p}/></a></li>`)}</ul>
    ${found.length > 6 && html`<a class="btn main" href=${`#/shop?q=${encodeURIComponent(q.trim())}`}>See all ${found.length}</a>`}</div>`;
}

function Footer() {
  const s = useSub(shop.store), list = l => html`<ul>${l.map(([to, t]) => html`<li key=${to}><a href=${`#/${to}`}>${t}</a></li>`)}</ul>`;
  return html`<footer class="foot" data-room="sapphire"><div class="sign" role="img" aria-label="Nila, in English, Sinhala and Tamil"><span>Nila</span><span lang="si">නීල</span><span lang="ta">நிலா</span></div><p class="sign-t">Blue in Sinhala, moon in Tamil. Sapphires for the one, moonstones for the other.</p>
    <div class="fcols"><div><h2>Shop</h2>${list([['stones', 'Loose stones'], ...s.categories.filter(c => c.id !== 'stones' && c.id !== 'settings').map(c => [`shop/${c.id}`, c.name]), ['offers', 'Offers']])}</div>
      <div><h2>Help</h2>${list([['set', 'Have one set'], ['size', 'Ring sizes'], ['guide', 'Before you buy a stone'], ['workshop', 'Workshop'], ['track', 'Track an order or a job']])}</div>
      <div><h2>Come in</h2><ul>${shop.cfg.stores.map(x => html`<li key=${x.name}>${x.address}<br/><a href=${`tel:${x.phone.replace(/\s/g, '')}`}>${x.phone}</a></li>`)}<li><a href=${shop.whatsapp('Hi Nila, I have a question.')} target="_blank" rel="noopener">Message us on WhatsApp</a></li></ul></div>
      <div><h2>About this demo</h2><p>Nila is a made-up shop that shows what Ark Devs builds for gem and jewellery shops. The stones, reports, prices and people are samples, and the pictures are stock photos.</p><ul><li><a href="manage/">Open the back office</a></li><li><a href="#/credits">Photo credits</a></li></ul></div></div></footer>`;
}

const Moon = ({ children }) => { useRoom('moon'); return children; };
function Page({ route }) {
  const [a, b] = route.path;
  switch (a) {
    case undefined: return html`<${Home}/>`;
    case 'stones': return html`<${StonesPage} hue=${b}/>`;
    case 'shop': return html`<${JewelleryPage} key=${b || 'all'} cat=${b} q=${route.q.get('q') || ''}/>`;
    case 'p': return html`<${ProductPage} key=${b} id=${b}/>`;
    case 'set': return html`<${SetPage} route=${route}/>`;
    case 'c': return html`<${CollectionPage} key=${b} id=${b}/>`;
    case 'offers': return html`<${OffersPage}/>`;
    case 'size': return html`<${SizePage}/>`;
    case 'workshop': return html`<${WorkshopPage}/>`;
    case 'guide': return html`<${GuidePage}/>`;
    case 'visit': return html`<${VisitPage}/>`;
    case 'saved': return html`<${SavedPage}/>`;
    case 'track': return html`<${Track} route=${route}/>`;
    case 'credits': return html`<${Moon}><${CreditsPage} shop=${shop}/><//>`;
    case 'checkout': return html`<${Moon}><${CheckoutPage} shop=${shop}/><//>`;
    case 'pay': return html`<${Moon}><${PayPage} shop=${shop}/><//>`;
    case 'order': return html`<${Moon}><${OrderPage} shop=${shop} no=${b} fresh=${route.q.get('new') === '1'}/><//>`;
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
  return html`<${SkipLink}/><${DemoBar} shop=${shop}/><${Header} route=${route}/><${Page} route=${route}/><${Footer}/>
    <${Dialog} open=${panel === 'cart'} onClose=${close} class="drawer" labelledby="cart-title"><${CartPanel} shop=${shop} onClose=${close} title="Your bag"/><//>
    <${Dialog} open=${panel === 'search'} onClose=${close} class="topsheet" label="Search"><${Search} close=${close}/><//>
    <${Dialog} open=${panel === 'menu'} onClose=${close} class="topsheet" label="Menu"><${Menu} close=${close}/><//><${Toasts}/>`;
}

mount(App, document.getElementById('app'));
