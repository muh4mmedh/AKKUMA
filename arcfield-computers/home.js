/* The front page. Everything stands on arcs: the wheel at the top, the department discs, the turning bundle table. */
import { waysOf } from '../shop-core/store.js';
import { html, useState, useEffect, useRef, useSub, useEvery, useTitle, Icon, Swipe, cx, go, calm, toast, tied } from '../shop-core/ui.js';
import { offer, bundleOffer, isLive, sum } from '../shop-core/pricing.js';
import { onSale, inCategory } from '../shop-core/shop.js';
import { openState, hoursLines, num, plural } from '../shop-core/format.js';
import { shop, bus, addToCart, Price, Rs, Digits, Stock } from './kit.js';
import { PRESETS, presetPick } from './builder.js';
import { buildPrice } from '../shop-core/catalogue.js';

/* ---------- the wheel ---------- */
const WHEEL = [['forge-x3d', .6], ['rog-zephyrus-g15', .55], ['studio-headset', .56], ['rtx-3070-gaming-oc', .5], ['white-75-keyboard', .3], ['wifi-camera', .47], ['lian-li-tower', .6], ['x870e-aorus-pro', .56], ['rapoo-blue-mouse', .46], ['deepcool-dual', .5], ['tablet-keyboard', .52], ['xbox-controller', .4]];

function Wheel() {
  const s = useSub(shop.store), stage = useRef(), items = WHEEL.map(([id, h]) => ({ p: s.products[id], h })).filter(x => x.p && !x.p.hidden), n = items.length;
  const [at, setAt] = useState(0), [used, setUsed] = useState(false), [rest, setRest] = useState(false), sim = useRef(null), mod = i => ((i % n) + n) % n;

  useEffect(() => { const t = setTimeout(() => setRest(true), 2600); return () => clearTimeout(t); }, []);   // photos on the far side wait until the page is up

  useEffect(() => {
    const el = stage.current, nodes = [...el.querySelectorAll('.it')], still = calm();
    const S = sim.current = { p: still ? 0 : -4.2, v: 0, to: 0, k: 14, c: 6.6, raf: 0, last: 0, shown: 0, run: null };
    const paint = () => nodes.forEach((e, i) => {
      let d = mod(i - S.p); if (d > n / 2) d -= n;
      e.style.setProperty('--d', d.toFixed(4)); e.style.visibility = Math.abs(d) > 3.2 ? 'hidden' : 'visible';
    });
    const step = t => {
      const dt = Math.min(.032, (t - (S.last || t)) / 1000 || .016); S.last = t;
      if (!S.drag) {
        if (calm()) { S.p = S.to; S.v = 0; }
        else for (let i = 0; i < 2; i++) { S.v += ((S.to - S.p) * S.k - S.v * S.c) * dt / 2; S.p += S.v * dt / 2; }
      }
      paint();
      const near = Math.round(S.drag ? S.p : S.to); if (near !== S.shown) { S.shown = near; setAt(mod(near)); }
      if (S.drag || Math.abs(S.to - S.p) > .0008 || Math.abs(S.v) > .002) S.raf = requestAnimationFrame(step); else { S.p = S.to; S.raf = 0; S.last = 0; paint(); }
    };
    S.run = () => { if (!S.raf) { S.last = 0; S.raf = requestAnimationFrame(step); } };
    paint(); S.run();

    const width = () => nodes[0].offsetWidth || parseFloat(getComputedStyle(el).getPropertyValue('--gap')) || 480;
    const down = e => { if (e.button) return; S.drag = { x: e.clientX, p: S.p, id: e.pointerId, moved: 0, lastX: e.clientX, lastT: e.timeStamp, v: 0 }; S.k = 90; S.c = 17; S.run(); };
    const move = e => {
      const d = S.drag; if (!d || e.pointerId !== d.id) return;
      const dx = e.clientX - d.x; d.moved = Math.max(d.moved, Math.abs(dx)); if (d.moved > 6 && !el.hasPointerCapture(d.id)) { el.setPointerCapture(d.id); setUsed(true); }
      const dt = Math.max(1, e.timeStamp - d.lastT); d.v = .7 * (-(e.clientX - d.lastX) / dt * 1000 / width()) + .3 * d.v; d.lastX = e.clientX; d.lastT = e.timeStamp;
      S.p = d.p - dx / width();
    };
    const up = e => {
      const d = S.drag; if (!d || e.pointerId !== d.id) return; S.drag = null;
      if (d.moved > 6) { S.v = d.v; S.to = Math.round(S.p + d.v * .22); S.skip = e.timeStamp; } else S.to = Math.round(S.p);
      S.run();
    };
    const click = e => {                                      // a drag is not a click; a click on the side turns the wheel
      const a = e.target.closest('.it'); if (!a) return;
      if (S.skip && e.timeStamp - S.skip < 80) { e.preventDefault(); return; }
      let d = mod(nodes.indexOf(a) - S.to); if (d > n / 2) d -= n;
      if (d) { e.preventDefault(); turn(d); }
    };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('click', click);
    return () => { cancelAnimationFrame(S.raf); el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('click', click); };
  }, [n]);
  const turn = d => { const S = sim.current; S.k = 70; S.c = 14.5; S.to += d; setUsed(true); S.run(); };
  const { p } = items[at] || items[0];

  return html`<div class="wheel" role="group" aria-roledescription="carousel" aria-label="A few things we sell" onKeyDown=${e => { if (e.key === 'ArrowRight') turn(1); if (e.key === 'ArrowLeft') turn(-1); }}>
    <div class="disc"/>
    <div class="rim" ref=${stage}>${items.map(({ p, h }, i) => { const small = shop.src(p.img, '@s'), full = h > .45 ? shop.src(p.img) : small, wait = !used && !rest && i > 3 && i < n - 4; return html`<a class="it" key=${p.id} data-p=${p.id} href=${`#/p/${p.id}`} style=${`--h:${h};--d:${i}`} tabindex=${i === at ? 0 : -1} aria-hidden=${i === at ? undefined : 'true'} aria-label=${p.name} draggable="false">
      <img data-morph src=${wait ? undefined : full} srcset=${wait || full === small ? undefined : `${small} 1x, ${full} 2x`} alt="" draggable="false" fetchpriority=${i === 0 ? 'high' : i < 3 || i > n - 3 ? undefined : 'low'} decoding="async"/></a>`; })}</div>
    <div class="tag"><button type="button" class="turn" aria-label="Previous product" onClick=${() => turn(-1)}><${Icon} name="left" size=${24}/></button>
      <div class="ticket" aria-live=${used ? 'polite' : 'off'}><a class="tt" href=${`#/p/${p.id}`}><b>${tied(p.name)}</b><span>${tied(p.line)}</span></a><${Price} p=${p}/><button type="button" class="btn main" onClick=${() => addToCart(p)} aria-label=${`Add to cart: ${p.name}`}>Add to cart</button></div>
      <button type="button" class="turn" aria-label="Next product" onClick=${() => turn(1)}><${Icon} name="right" size=${24}/></button></div></div>`;
}

/* ---------- departments: quarter discs that meet to make whole circles ---------- */
function Departments() {
  const s = useSub(shop.store);
  return html`<nav class="depts" aria-label="Departments"><ul>${s.categories.map((c, i) => { const l = inCategory(s, c.id); return html`<li key=${c.id} class=${`d${i % 8}`}><a href=${`#/shop/${c.id}`}><i class="q"/><img src=${shop.src(c.img, '@s')} alt="" loading="lazy" decoding="async"/><span><b>${tied(c.name)}</b><small>${plural(l.length, 'product')}${l.length ? `, from Rs\u00a0${num(Math.min(...l.map(p => offer(p, s).price)))}` : ''}</small></span></a></li>`; })}</ul></nav>`;
}

/* ---------- tonight's deals ---------- */
function Deals() {
  const s = useSub(shop.store), now = useEvery(1000), rail = useRef(), live = s.discounts.filter(d => d.rolls && isLive(d, now));
  const deals = onSale(s).map(p => ({ p, o: offer(p, s, now) })).filter(x => x.o.by && live.includes(x.o.by) && x.p.stock > 0).sort((a, b) => b.o.saving - a.o.saving);
  if (!deals.length) return null;
  const left = Math.max(0, Math.floor((Math.min(...live.map(d => d.to)) - now) / 1000)), two = n => String(n).padStart(2, '0');
  const slide = d => rail.current.scrollBy({ left: d * rail.current.clientWidth * .8, behavior: calm() ? 'auto' : 'smooth' });
  return html`<section class="deals" aria-labelledby="deals-h"><header><h2 id="deals-h">Tonight only</h2>
      <p class="clock" role="timer" aria-label=${`Prices go back up in ${Math.floor(left / 3600)} hours ${Math.floor(left / 60) % 60} minutes`}><${Digits} text=${`${two(Math.floor(left / 3600))}:${two(Math.floor(left / 60) % 60)}:${two(left % 60)}`}/><span>until prices go back up</span></p>
      <div class="arrows"><button type="button" class="turn" aria-label="Scroll back" onClick=${() => slide(-1)}><${Icon} name="left" size=${24}/></button><button type="button" class="turn" aria-label="Scroll on" onClick=${() => slide(1)}><${Icon} name="right" size=${24}/></button></div></header>
    <ul class="rail" ref=${rail} tabindex="0" aria-label="Deals">${deals.map(({ p, o }) => html`<li key=${p.id} class="deal" data-p=${p.id}><a class="pic" href=${`#/p/${p.id}`} tabindex="-1" aria-hidden="true"><img data-morph src=${shop.src(p.img, '@s')} alt="" loading="lazy" decoding="async"/></a>
      <div class="stub"><h3><a href=${`#/p/${p.id}`}>${tied(p.name)}</a></h3><p class="was">Was <s>Rs\u00a0${num(p.price)}</s></p><${Rs} n=${o.price}/><p class="sv">You save Rs\u00a0${num(o.saving)}</p><button type="button" class="btn main wide" onClick=${() => addToCart(p)} aria-label=${`Add to cart: ${p.name}`}>Add to cart</button></div></li>`)}</ul></section>`;
}

/* ---------- bundles: a table that turns ---------- */
const SIZE = { 'macbook-air-13': .62, 'rapoo-blue-mouse': .4, 'wireless-earbuds': .4, 'monitor-27': .52, 'white-75-keyboard': .34, 'razer-viper': .42, 'wireless-gaming-headset': .66, 'rtx-3070-gaming-oc': .5, 'chieftec-vita-750': .5, 'iru-mini': .46, 'philips-24': .56, 'rapoo-desk-set': .48 };
function Together() {
  const s = useSub(shop.store), list = s.discounts.filter(d => d.kind === 'bundle' && isLive(d)).map(b => ({ b, o: bundleOffer(b, s) })).filter(x => x.o?.beats).slice(0, 5);
  const [at, setAt] = useState(0), i = Math.min(at, list.length - 1); if (!list.length) return null;
  const { b, o } = list[i], short = o.items.some(x => x.p.stock < x.qty && !x.p.toOrder);
  const add = () => { shop.cart.addAll(b.items.map(x => ({ id: x.id, qty: x.qty }))); toast(`Added the ${b.name}`, { action: 'Open cart', onAction: () => bus.cart() }); };
  return html`<section class="together" aria-labelledby="tog-h"><header><h2 id="tog-h">Cheaper together</h2><${Swipe} class="tabs" role="group" aria-label="Choose a set">${list.map((x, k) => html`<button type="button" key=${x.b.id} aria-pressed=${k === i ? 'true' : 'false'} onClick=${() => setAt(k)}>${x.b.name}</button>`)}<//></header>
    <div class="table"><div class="disc"/><div class="rim" style=${`--turn:${-i}`}>${list.map((x, k) => html`<div class="grp" key=${x.b.id} style=${`--b:${k}`} aria-hidden=${k === i ? undefined : 'true'}>${x.o.items.map((it, j) => html`<a class=${cx('it', it.p.photo && 'photo')} key=${it.id} href=${`#/p/${it.id}`} data-p=${it.id} tabindex=${k === i ? 0 : -1} aria-label=${it.p.name} style=${`--a:${j - (x.o.items.length - 1) / 2};--n:${x.o.items.length};--h:${SIZE[it.id] || .46}`}><img data-morph src=${shop.src(it.p.img, '@s')} alt="" loading="lazy" decoding="async"/></a>`)}</div>`)}</div></div>
    <div class="deal-t" aria-live="polite"><p>${o.items.map((x, k) => html`${k ? k === o.items.length - 1 ? ' and ' : ', ' : ''}<b>${tied(x.p.name)}</b>`)}</p><div><${Rs} n=${o.price}/><span class="sv">You save Rs\u00a0${num(o.saving)}</span></div><button type="button" class="btn main" disabled=${short} onClick=${add}>${short ? 'Sold out for now' : 'Add the set'}</button></div></section>`;
}

/* ---------- PC builder ---------- */
function BuildTeaser() {
  const s = useSub(shop.store), [i, setI] = useState(1), pick = presetPick(s, PRESETS[i]);
  return html`<section class="bteaser" aria-labelledby="b-h"><div class="glow"/><img class="pc" src=${shop.src('forge-x3d')} alt="A gaming PC with blue lights and glass sides" loading="lazy" decoding="async" width="1160" height="1200"/>
    <div class="bt"><h2 id="b-h">Build a PC that fits together</h2><p>Pick a starting point, swap any part, and we check that everything fits. Our workshop builds it and tests it for 24 hours.</p>
      <ul>${PRESETS.map((x, k) => html`<li key=${x.name}><button type="button" aria-pressed=${k === i ? 'true' : 'false'} onClick=${() => setI(k)}><b>${tied(x.name)}</b><span>${x.text}</span><em>Rs\u00a0${num(buildPrice(presetPick(s, x), s) + s.products.assembly.price)}</em></button></li>`)}</ul>
      <div class="lay" aria-hidden="true">${Object.values(pick).map(p => html`<img key=${p.id} class=${p.photo ? 'photo' : ''} src=${shop.src(p.img, '@s')} alt="" loading="lazy" decoding="async"/>`)}</div>
      <a class="btn main" href=${`#/build?start=${PRESETS[i].id}`}>Start with ${PRESETS[i].name}</a></div></section>`;
}

/* ---------- collections ---------- */
function Collections() {
  const s = useSub(shop.store);
  return html`<section class="cols" aria-label="Collections">${s.collections.slice(0, 3).map((c, i) => { const d = s.discounts.find(d => d.kind === 'collection' && d.collection === c.id && isLive(d)); return html`<a key=${c.id} class=${`col c${i}`} href=${`#/c/${c.id}`}><i class="q"/><div><h2>${tied(c.name)}</h2><p>${c.blurb}</p>${d && html`<strong>${d.type === 'percent' ? `${d.value}% off all of it` : `Rs\u00a0${num(d.value)} off each`}</strong>`}</div>
      <span class="trio">${c.ids.map(id => s.products[id]).filter(p => p && !p.hidden).sort((a, b) => !!a.photo - !!b.photo).slice(0, 3).map(p => html`<img key=${p.id} class=${p.photo ? 'photo' : ''} src=${shop.src(p.img, '@s')} alt="" loading="lazy" decoding="async"/>`)}</span></a>`; })}</section>`;
}

/* ---------- repairs and stores ---------- */
function Repairs() {
  const [no, setNo] = useState('');
  return html`<section class="fix" aria-labelledby="fix-h"><div class="round"><img src="assets/repair.webp" alt="A technician opening a laptop at a workbench" loading="lazy" decoding="async" width="1200" height="1500"/></div>
    <div class="ft"><h2 id="fix-h">Broken? We fix it here</h2><p>Screens, batteries, slow laptops and dead PCs. We look first, tell you the price, and only start when you say yes.</p>
      <form onSubmit=${e => { e.preventDefault(); go(no.trim() ? `track?no=${encodeURIComponent(no.trim())}` : 'track'); }}><label for="fixno">Where is my repair?</label><div><input id="fixno" value=${no} placeholder="ARC-2041" autocomplete="off" autocapitalize="characters" spellcheck="false" onInput=${e => setNo(e.target.value)}/><button class="btn main" type="submit">Track it</button></div></form>
      <a class="textbtn" href="#/repairs">Repair prices and booking</a></div></section>`;
}
export function Stores({ full }) {
  useEvery(30000);
  return html`<section class=${cx('stores', full && 'full')} aria-labelledby="st-h"><div class="sky"><img src="assets/colombo.webp" alt="The Colombo skyline" loading=${full ? 'eager' : 'lazy'} decoding="async" width="2000" height="1125"/></div>
    <div class="sl">${full ? html`<h1 id="st-h">Come and try it first</h1>` : html`<h2 id="st-h">Come and try it first</h2>`}<ul>${shop.cfg.stores.map(x => { const o = openState(x.hours); return html`<li key=${x.name}><${full ? 'h2' : 'h3'}>${tied(x.name)}<//><p>${x.address}</p><p class=${cx('open', o.open && 'yes')}><i/>${o.text}</p><dl>${hoursLines(x.hours).map(([d, t]) => html`<div key=${d}><dt>${d}</dt><dd>${t}</dd></div>`)}</dl><a href=${`tel:${x.phone.replace(/\s/g, '')}`}>${x.phone}</a></li>`; })}</ul></div></section>`;
}

export function Home() {
  const s = useSub(shop.store), store = openState(shop.cfg.stores[0].hours);
  useTitle('Arcfield Computers, the whole computer shop online');
  return html`<main id="main" class="home"><section class="hero"><h1>The whole computer shop, online</h1><${Wheel}/><p class="facts"><span>${s.settings.freeOver ? `Free delivery over Rs\u00a0${num(s.settings.freeOver)}` : 'Delivery to every district'}</span>${waysOf(s.settings).includes('split') && html`<span>Pay in 3 with no interest</span>`}<span class=${cx('open', store.open && 'yes')}><i/>Colombo 03: ${store.text.toLowerCase()}</span></p></section>
    <${Departments}/><${Deals}/><${Together}/><${BuildTeaser}/><${Collections}/><${Repairs}/><${Stores}/></main>`;
}
