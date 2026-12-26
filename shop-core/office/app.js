/* The back office, shared by the three shops. A shop's manage/index.html calls openOffice() with its own data. */
import { html, render, useState, useEffect, useRef, useSub, useMedia, Icon, Dialog, Toasts, cx, go, toast, setIcons, mount, useTitle } from '../ui.js';
import ICONS from '../icons/regular.js';
import { openShop } from '../shop.js';
import { RIGHTS } from '../store.js';
import { num, matches, when, plural } from '../format.js';
import { DemoBar } from '../checkout.js';
import { office, openTried, tick, useShop, can, money, Page, Seek, Pic, look, Nothing } from './parts.js';
import { Today, waiting } from './today.js';
import { Counter } from './sell.js';
import { Orders, OrderView, Invoices, InvoiceView, Returns, ReturnView, NewReturn } from './orders.js';
import { Repairs } from './repairs.js';
import { Products, ProductEdit, Prices, Labels, Categories } from './products.js';
import { Offers, OfferEdit, Collections, CollectionEdit } from './offers.js';
import { Received, ReceivedView, Receive, Movements } from './stock.js';
import { People, Settings } from './setup.js';

/* address, name, icon, the right it needs */
const NAV = [
  ['', [['', 'Today', 'home']]],
  ['Online store', [['orders', 'Online orders', 'bag', 'orders'], ['products', 'Products', 'box', 'products'], ['categories', 'Categories', 'grid', 'products'], ['collections', 'Collections', 'stack', 'prices'], ['offers', 'Discounts', 'percent', 'prices'], ['repairs', 'Repairs', 'wrench', 'repairs']]],
  ['Mini ERP', [['counter', 'Counter (POS)', 'store', 'sell'], ['invoices', 'Invoices', 'receipt', 'invoices'], ['returns', 'Returns', 'undo', 'returns'], ['receive', 'Goods received (GRN)', 'in', 'stock'], ['stock', 'Stock in and out', 'swap', 'stock'], ['people', 'People and rights', 'users', 'users']]],
  ['', [['settings', 'Settings', 'gear', 'users']]],
];
const ERP = NAV[2][1].map(x => x[0]), ALL = NAV.flatMap(g => g[1]);
const SCREENS = {
  '': () => Today, counter: () => Counter, orders: p => p[1] ? OrderView : Orders, invoices: p => p[1] ? InvoiceView : Invoices, returns: p => p[1] === 'new' ? NewReturn : p[1] ? ReturnView : Returns, repairs: () => Repairs,
  products: p => p[1] === 'prices' ? Prices : p[1] === 'labels' ? Labels : p[1] ? ProductEdit : Products, categories: () => Categories, collections: p => p[1] ? CollectionEdit : Collections, offers: p => p[1] ? OfferEdit : Offers,
  receive: p => p[1] === 'new' ? Receive : p[1] ? ReceivedView : Received, stock: () => Movements, people: () => People, settings: () => Settings,
};

/* ---------- the menu ---------- */
function Menu({ here, onGo }) {
  const s = useShop(), w = waiting(s), badge = { orders: w.pack, repairs: w.ready };
  return html`<nav class="nav" aria-label="Back office">${NAV.map(([name, items]) => { const l = items.filter(x => (!x[3] || can(x[3])) && (s.settings.erp || !ERP.includes(x[0]))); return l.length > 0 && html`<div key=${items[0][0]}>${name && html`<h2>${name}</h2>`}<ul>${l.map(([to, t, icon]) => html`<li key=${to}><a href=${`#/${to}`} aria-current=${here === to ? 'page' : undefined} onClick=${onGo}><${Icon} name=${icon} size=${20}/>${t}${badge[to] > 0 && html`<b aria-label=${`${badge[to]} waiting`}>${num(badge[to])}</b>`}</a></li>`)}</ul></div>`; })}</nav>`;
}
const Who = ({ onClick }) => { useShop(); const { store } = office.shop, u = store.user(); return html`<button type="button" class="who" aria-label=${`${u.name} ${store.get().roles[u.role].name}, sign in as someone else`} onClick=${onClick}><b class="ini" aria-hidden="true">${u.name[0]}</b><span><b>${u.name}</b><small>${store.get().roles[u.role].name}</small></span><${Icon} name="swap" size=${18}/></button>`; };

/* ---------- find anything ---------- */
function Find({ close }) {
  const s = useShop(), [q, setQ] = useState(''), [at, setAt] = useState(0), t = q.trim(), box = useRef(), erp = s.settings.erp, hits = [];
  if (t) {
    ALL.filter(x => (!x[3] || can(x[3])) && (erp || !ERP.includes(x[0])) && matches(x[1], t)).slice(0, 3).forEach(x => hits.push({ to: x[0], icon: x[2], b: x[1], s: 'Screen' }));
    if (can('orders') || can('invoices')) s.orders.filter(o => matches(`${o.no} ${o.inv} ${o.customer.name} ${(o.customer.phone || '').replace(/\s/g, '')} ${o.customer.phone || ''}`, t)).slice(0, 5).forEach(o => { const web = o.channel === 'web' && can('orders'); if (web || (erp && can('invoices'))) hits.push({ to: web ? `orders/${o.no}` : `invoices/${o.inv}`, icon: web ? 'bag' : 'receipt', b: `${web ? o.no : o.inv}, ${o.customer.name}`, s: `${when(o.at)}, ${money(o.total)}` }); });
    if (can('products')) look(s, t).slice(0, 6).forEach(p => hits.push({ to: `products/${p.id}`, p, b: p.name, s: `${p.sku}, ${money(p.price)}, ${p.service ? 'service' : `${p.stock} in stock`}` }));
    if (can('repairs')) s.repairs.filter(r => matches(`${r.no} ${r.customer} ${r.item}`, t)).slice(0, 3).forEach(r => hits.push({ to: 'repairs', icon: 'wrench', b: `${r.no}, ${r.customer}`, s: r.item }));
  }
  const open = h => { if (!h) return; close(); go(h.to); }, keys = e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setAt(i => Math.max(0, Math.min(hits.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))); requestAnimationFrame(() => box.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' })); } if (e.key === 'Enter') { e.preventDefault(); open(hits[at]); } };
  return html`<div class="find"><div class="seek"><${Icon} name="search" size=${24}/><input autofocus role="combobox" aria-label="Find anything" aria-expanded=${hits.length ? 'true' : 'false'} aria-controls="find-l" aria-activedescendant=${hits[at] ? `fi-${at}` : undefined} placeholder="Order, invoice, customer, product or code" autocomplete="off" spellcheck="false" value=${q} onInput=${e => { setQ(e.target.value); setAt(0); }} onKeyDown=${keys}/><button type="button" class="iconbtn" aria-label="Close" onClick=${close}><${Icon} name="x" size=${20}/></button></div>
    <ul id="find-l" ref=${box} role="listbox" aria-label="Results">${hits.map((h, i) => html`<li key=${h.to + i} id=${`fi-${i}`} role="option" aria-selected=${i === at ? 'true' : 'false'} onMouseMove=${() => at !== i && setAt(i)} onClick=${() => open(h)}>${h.p ? html`<${Pic} p=${h.p} size=${40}/>` : html`<span class="pic icon"><${Icon} name=${h.icon} size=${22}/></span>`}<span><b>${h.b}</b><small>${h.s}</small></span></li>`)}</ul>${t && !hits.length && html`<p class="tb-0">Nothing matches “${t}”.</p>`}${!t && html`<p class="tb-0">Try a name such as ${s.orders[0]?.customer.name.split(' ')[0]}, or the last digits of an invoice.</p>`}</div>`;
}

/* ---------- who is working ---------- */
const DOES = { owner: 'Everything, including people and settings', manager: 'Sales, stock, prices and reports', cashier: 'Sells at the counter and looks after orders', stock: 'Receives deliveries and looks after products' };
function People2({ close }) {
  const s = useShop(), me = office.shop.store.user();
  return html`<div class="whos"><header><h2 id="who-t">Who is working?</h2><button type="button" class="iconbtn" aria-label="Close" onClick=${close}><${Icon} name="x" size=${22}/></button></header><p>A real shop signs in with a password. Here you can be anyone, to see what each person is allowed to do.</p><ul>${s.users.filter(u => u.active).map(u => html`<li key=${u.id}><button type="button" autofocus=${u.id === me.id} aria-pressed=${u.id === me.id ? 'true' : 'false'} onClick=${() => { close(); office.signIn(u.id); }}><b class="ini" aria-hidden="true">${u.name[0]}</b><span><b>${u.name}, ${s.roles[u.role].name.toLowerCase()}</b><small>${DOES[u.role] || ''}</small></span>${u.id === me.id && html`<${Icon} name="check" size=${22}/>`}</button></li>`)}</ul></div>`;
}

function Locked({ right, name }) {
  const s = useShop(), u = office.shop.store.user(), what = RIGHTS.find(r => r[0] === right)[1].replace(/^./, c => c.toLowerCase()), who = s.users.filter(x => x.active && s.roles[x.role].rights.includes(right)).sort((a, b) => s.roles[a.role].rights.length - s.roles[b.role].rights.length); useTitle(`${name}, ${office.shop.cfg.name} back office`);
  return html`<main id="main" class="pg"><div class="nothing lock"><${Icon} name="lock" size=${44}/><h1>${u.name} cannot open this</h1><p>The ${s.roles[u.role].name.toLowerCase()} role does not have the right to ${what}.</p><div class="ask-f">${who.slice(0, 2).map(x => html`<button type="button" class="btn main" key=${x.id} onClick=${() => office.signIn(x.id, true)}>Sign in as ${x.name}, ${s.roles[x.role].name.toLowerCase()}</button>`)}</div></div></main>`;
}
const Off = ({ name }) => { useTitle(`${name}, ${office.shop.cfg.name} back office`); return html`<main id="main" class="pg"><div class="nothing lock"><${Icon} name="plug" size=${44}/><h1>${name} is part of the mini ERP</h1><p>It is switched off in this demo, so the online store runs by itself.</p>${can('users') && html`<div class="ask-f"><a class="btn main" href="#/settings">Open settings to switch it on</a></div>`}</div></main>`; };

/* ---------- the frame ---------- */
function App({ route }) {
  const s = useShop(), [box, setBox] = useState(''), here = route.path[0] || '', small = useMedia('(max-width: 900px)'), item = ALL.find(x => x[0] === here), { cfg } = office.shop, close = () => setBox('');
  useEffect(() => { office.switchTo = () => setBox('who'); const f = e => { const typing = e.target.closest?.('input,textarea,select,dialog'); if ((e.key === '/' && !typing) || (e.key === 'k' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); setBox('find'); } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
  let body; if (!item) body = html`<${Page} title="There is nothing here"><${Nothing} title="This address does not lead anywhere">Choose something from the menu.<//><//>`;
  else if (!s.settings.erp && ERP.includes(here)) body = html`<${Off} name=${item[1]}/>`; else if (item[3] && !can(item[3])) body = html`<${Locked} right=${item[3]} name=${item[1]}/>`; else { const Screen = SCREENS[here](route.path); body = html`<${Screen} key=${here === 'returns' || !route.path[1] ? route.path.join('/') : `${route.path.join('/')}${here === 'offers' ? route.q.get('kind') || '' : ''}`} route=${route} id=${route.path[1]} no=${route.path[1]}/>`; }
  const tabs = [['', 'Today', 'home'], ...(s.settings.erp && can('sell') ? [['counter', 'Counter', 'store']] : []), ...(can('orders') ? [['orders', 'Orders', 'bag']] : []), ...(can('products') ? [['products', 'Products', 'box']] : [])];
  return html`<a class="skip" href="#main" onClick=${e => { e.preventDefault(); document.querySelector('main h1, main input')?.focus(); }}>Skip to the page</a><${DemoBar} shop=${office.shop} office/>
    <div class=${cx('frame', here === 'counter' && 'wide')}>${small ? html`<header class="topm"><a class="logo" href="#/">${cfg.short}</a><button type="button" class="iconbtn" aria-label="Find anything" onClick=${() => setBox('find')}><${Icon} name="search" size=${24}/></button><${Who} onClick=${() => setBox('who')}/></header>`
      : html`<aside class="side-n" aria-label="Back office menu"><a class="logo" href="#/">${cfg.short}</a><button type="button" class="finder" onClick=${() => setBox('find')}><${Icon} name="search" size=${20}/>Find anything<kbd>/</kbd></button><${Menu} here=${here}/><${Who} onClick=${() => setBox('who')}/></aside>`}<div class="body">${body}</div></div>
    ${small && html`<nav class="tabs-b" aria-label="Main">${tabs.map(([to, t, i]) => html`<a key=${to} href=${`#/${to}`} aria-current=${here === to ? 'page' : undefined}><${Icon} name=${i} size=${24}/>${t}</a>`)}<button type="button" onClick=${() => setBox('menu')} aria-expanded=${box === 'menu' ? 'true' : 'false'}><${Icon} name="menu" size=${24}/>More</button></nav>`}
    <${Dialog} open=${box === 'menu'} onClose=${close} class="drawer navd" label="Menu"><div class="navd-b"><header><span class="logo">${cfg.short}</span><button type="button" class="iconbtn" aria-label="Close" autofocus onClick=${close}><${Icon} name="x" size=${24}/></button></header><${Menu} here=${here} onGo=${close}/></div><//>
    <${Dialog} open=${box === 'find'} onClose=${close} class="sheet findd" label="Find anything"><${Find} close=${close}/><//><${Dialog} open=${box === 'who'} onClose=${close} class="sheet whod" labelledby="who-t"><${People2} close=${close}/><//><${Toasts}/>`;
}

export function openOffice(cfg) {
  setIcons(ICONS); office.shop = openShop(cfg, '../'); openTried(cfg.id);
  office.signIn = (id, stay) => { const { store } = office.shop; store.signIn(id); tick('signIn'); if (!stay) go(''); toast(`${store.user().name} is signed in`); };
  mount(App, document.getElementById('app'));
}
