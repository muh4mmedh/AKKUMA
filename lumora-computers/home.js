/* The front page: a desk that is lit by the time of day, with the laptop finder running on its screen. */
import { waysOf } from '../shop-core/store.js';
import { html, useState, useEffect, useLayoutEffect, useRef, useSub, useEvery, useTitle, Icon, cx, go, toast, calm, tied } from '../shop-core/ui.js';
import { bundleOffer, isLive } from '../shop-core/pricing.js';
import { openState, hoursLines, num } from '../shop-core/format.js';
import { shop, bus, Price, Photo, Wall, Say, shape, linkTo, rank, answers, answered, glide, USE, LIMIT, CARRY } from './kit.js';
import { sun, part, scene, say, deskHour, nowHour, LIGHT, DAWN, DUSK } from './light.js';
import { build, setBuild, onePrice } from './configure.js';
import { WarrantyCheck } from './pages.js';

/* ---------- the desk ---------- */
let rose = false;                                      // the sun rises once per visit
function Desk({ children }) {
  const hour = useSub(sun), el = useRef(), shown = useRef(null), run = useRef(0), now = useEvery(60000, hour === null);
  const lit = h => { const s = scene(h), e = el.current; if (!e) return; shown.current = h; for (const k of ['d', 'n', 'g', 'l', 's']) e.style.setProperty(`--${k}`, s[k]); e.closest('.hero').classList.toggle('dim', s.dark); };
  const travel = (to, ms) => {
    cancelAnimationFrame(run.current); const from = shown.current, t0 = performance.now(), ease = x => x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
    const step = t => { const k = Math.min(1, (t - t0) / ms); lit(from + (to - from) * ease(Math.max(0, k))); if (k < 1) run.current = requestAnimationFrame(step); }; run.current = requestAnimationFrame(step);
  };
  useLayoutEffect(() => {
    const to = deskHour(sun.at());
    if (!rose && !calm() && document.visibilityState !== 'hidden') { rose = true; shown.current = DAWN; lit(DAWN); travel(to, 1900); return; }
    rose = true;
    if (hour === null && shown.current !== null && Math.abs(shown.current - to) > .5 && !calm()) travel(to, 900); else { cancelAnimationFrame(run.current); lit(to); }
  }, [hour, now]);
  useEffect(() => () => cancelAnimationFrame(run.current), []);
  return html`<div class="desk" ref=${el}><picture><source media="(max-aspect-ratio: 7/10)" srcset="assets/hero-m.webp"/><img src="assets/hero.webp" alt="A laptop, a lamp and a vase on a white desk, with window light on the wall" fetchpriority="high" width="2600" height="1463"/></picture>
    <i class="gold"/><i class="dusk"/><i class="warm"/><i class="halo"/><i class="bulb"/><i class="spill"/><i class="scr"/>${children}</div>`;
}

function SunBar() {
  const hour = useSub(sun); useEvery(20000, hour === null);
  const h = deskHour(sun.at()), real = hour === null ? nowHour() : hour, where = LIGHT[part(real)];
  return html`<div class="sunbar"><output for="sun"><b>${say(real)}</b><span>${hour === null ? 'in Colombo now' : where}</span></output>
    ${hour === null ? html`<span class="tip">Drag the sun</span>` : html`<button type="button" class="textbtn" onClick=${() => { sun.set(null); document.getElementById('sun').focus({ preventScroll: true }); }}>Back to now</button>`}
    <input id="sun" type="range" aria-label="Time of day" min=${DAWN} max=${DUSK} step="0.25" value=${h} aria-valuetext=${`${say(h)}, ${LIGHT[part(h)]}`} onInput=${e => sun.set(+e.target.value)}/></div>`;
}

const ASK = [['use', 'What will you use it for most?', USE, ['study', 'design', 'gaming']], ['max', 'How much would you like to spend?', LIMIT, [250000, 400000, 0]], ['carry', 'Will you carry it around?', CARRY, [1, 0]]];
function Finder() {
  const s = useSub(shop.store), a = useSub(answers), box = useRef(), touched = useRef(false), step = answered(a) ? 3 : ASK.findIndex(([k]) => a[k] == null);
  useEffect(() => { if (touched.current) box.current.querySelector('h2')?.focus({ preventScroll: true }); }, [step]);
  const set = next => { touched.current = true; answers.set(next); };
  if (step < 3) {
    const [key, title, options, order] = ASK[step];
    return html`<div class="ui" ref=${box}><div class="q" key=${step}><header><h2 tabindex="-1">${title}</h2><span class="sr">Question ${step + 1} of 3</span></header>
      <ul>${order.map(v => html`<li key=${v}><button type="button" onClick=${() => set(x => ({ ...x, [key]: v }))}><b>${options[v][0]}</b><small>${options[v][1]}</small></button></li>`)}</ul>
      <footer><span class="steps" aria-hidden="true">${ASK.map((_, i) => html`<i key=${i} class=${i <= step ? 'on' : ''}/>`)}</span>${step > 0 && html`<button type="button" class="textbtn" onClick=${() => set(x => { const n = { ...x }; delete n[ASK[step - 1][0]]; return n; })}>Go back</button>`}</footer></div></div>`;
  }
  const { list, best, first, why, notes } = rank(s, a);
  return html`<div class="ui" ref=${box}><div class="res" data-p=${best.id}><a class="rp" href=${linkTo(best)} tabindex="-1" aria-hidden="true"><${Photo} img=${best.img} ar=${shape(best)} w=${420} eager data-morph/></a>
    <div><h2 tabindex="-1"><small>${first ? 'We would pick the' : 'The closest we have is the'}</small> ${best.name}</h2><p>${first ? why : `${notes[best.id]}. ${why}`}</p><${Price} p=${best}/><button type="button" class="textbtn all" onClick=${() => document.getElementById('laptops').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' })}>See how all ${list.length} compare</button>
      <footer><a class="btn main" href=${linkTo(best)}>Look at it</a><button type="button" class="textbtn" onClick=${() => set({})}>Start again</button></footer></div></div></div>`;
}

/* ---------- every laptop, hung in order of how well it fits ---------- */
const WORDS = { use: [['', 'anything'], ['study', 'study and office work'], ['design', 'design and video'], ['gaming', 'games']], max: [['', 'at any price'], ['250000', 'up to LKR\u00a0250,000'], ['400000', 'up to LKR\u00a0400,000'], ['0', 'with no limit']], carry: [['', 'to use anywhere'], ['1', 'light enough to carry'], ['0', 'that stay on a desk']] };
function Laptops() {
  const s = useSub(shop.store), a = useSub(answers), r = rank(s, a), set = k => v => glide(() => answers.set(x => { const n = { ...x }; if (v === '') delete n[k]; else n[k] = k === 'use' ? v : +v; return n; }));
  const pick = (k, label) => html`<${Say} label=${label} value=${a[k] ?? ''} options=${WORDS[k]} onChange=${set(k)}/>`;
  return html`<section class="laptops" id="laptops" aria-labelledby="lp-h"><header><h2 id="lp-h" class="ask"><span class="sr">Our laptops, sorted for you: </span>Laptops for ${pick('use', 'Use')} ${pick('max', 'Price')} ${pick('carry', 'Weight')}</h2>
      <p>${r.first ? 'Best fit first. Every laptop says how it does against your answers.' : 'Change the underlined words and the laptops rearrange themselves.'}</p></header>
    <${Wall} list=${r.list} notes=${r.notes} first=${r.first} tall=${320} label="Laptops"/></section>`;
}

/* ---------- three desks in three kinds of light ---------- */
const DESKS = [
  { id: 'desk-morning', name: 'Morning', ar: 1.6173, f: 31, spots: { 'hp-24': [49, 62], 'apple-key-set': [58, 86] }, alt: 'A bright room with an HP monitor and a white keyboard and mouse on a grey desk' },
  { id: 'desk-afternoon', name: 'Late afternoon', ar: 1.5, f: 85, spots: { 'lg-27-4k': [47, 51], 'logitech-mx-set': [56.5, 73] }, alt: 'A desk in low sun with an LG monitor, a dark keyboard and mouse, plants and a Bauhaus poster' },
  { id: 'desk-evening', name: 'After dark', ar: 1.5957, f: 60, spots: { 'macbook-pro-14': [17, 26], 'screen-27': [62, 28] }, alt: 'A MacBook Pro and a large monitor glowing in a dark room' },
];
function Desks() {
  const s = useSub(shop.store), [own, setOwn] = useState(null), [hot, setHot] = useState(null); useSub(sun);
  const at = own ?? { day: 0, golden: 1, night: 2 }[part(sun.at())], live = DESKS.map(d => { const b = s.discounts.find(x => x.id === d.id && x.kind === 'bundle' && isLive(x)); return { d, b, o: b && bundleOffer(b, s) }; }), { d, b, o } = live[at];
  const ids = o ? o.items.map(i => i.id) : Object.keys(d.spots), items = ids.map(i => s.products[i]).filter(Boolean), short = o && o.items.some(x => x.p.stock < x.qty && !x.p.toOrder), show = i => { setOwn(i); setHot(null); };
  const add = () => { shop.cart.addAll(b.items.map(x => ({ id: x.id, qty: x.qty }))); toast(`Added the ${b.name}`, { action: 'Open cart', onAction: () => bus.cart() }); };
  return html`<section class="desks" aria-labelledby="dk-h"><header><h2 id="dk-h">Three desks, ready to work at</h2><div class="words" role="group" aria-label="Choose a desk">${DESKS.map((x, i) => html`<button type="button" key=${x.id} aria-pressed=${i === at ? 'true' : 'false'} onClick=${() => show(i)}>${tied(x.name)}</button>`)}</div></header>
    <div class="slices">${DESKS.map((x, i) => html`<div key=${x.id} class=${cx('slice', i === at && 'on')} style=${`--ar:${x.ar};--f:${x.f}`} onClick=${i === at ? undefined : () => show(i)}><div class="sc"><img src=${`assets/${x.id}.webp`} srcset=${`assets/${x.id}@s.webp 900w, assets/${x.id}.webp 2400w`} sizes="(max-width: 820px) 760px, 90vw" alt=${x.alt} loading="lazy" decoding="async"/>
      ${i === at && Object.entries(x.spots).map(([id, [l, t]]) => { const p = s.products[id]; return p && !p.hidden && html`<a key=${id} class=${cx('spot', hot === id && 'hot')} style=${`left:${l}%;top:${t}%`} href=${linkTo(p)} onMouseEnter=${() => setHot(id)} onMouseLeave=${() => setHot(null)}><i/><span>${tied(p.name)}<b>LKR\u00a0${num(shop.offer(p).price)}</b></span></a>`; })}</div></div>`)}</div>
    <div class="set" aria-live="polite"><ul>${items.map(p => html`<li key=${p.id} data-p=${p.id} onMouseEnter=${() => setHot(p.id)} onMouseLeave=${() => setHot(null)}><a href=${linkTo(p)}><b>${tied(p.name)}</b><span>${tied(p.line)}</span></a><${Price} p=${p}/></li>`)}</ul>
      ${o && html`<div class="sum"><p><span>Together</span><b>LKR\u00a0${num(o.price)}</b>${o.saving > 0 && html`<span class="save">Save ${num(o.saving)}</span>`}</p><button type="button" class="btn main" disabled=${short} onClick=${add}>${short ? 'Sold out for now' : 'Add this desk'}</button></div>`}</div></section>`;
}

/* ---------- Lumora One ---------- */
function One() {
  const s = useSub(shop.store), b = useSub(build), chalk = b.finish === 'one-chalk', p = s.products['lumora-one'], c = s.products['one-chalk']; if (!p || p.hidden) return null;
  return html`<section class=${cx('one', chalk && 'chalk')} aria-labelledby="on-h"><div class="pcs"><img class=${chalk ? '' : 'on'} src=${shop.src('one-graphite')} alt=${chalk ? '' : 'Lumora One in graphite, with glass sides and white fans'} loading="lazy" decoding="async" width="851" height="1200"/><img class=${chalk ? 'on' : ''} src=${shop.src('one-chalk')} alt=${chalk ? 'Lumora One in chalk, with a white front and blue light inside' : ''} loading="lazy" decoding="async" width="915" height="1200"/></div>
    <div class="ot"><h2 id="on-h">Lumora One, built for you in three days</h2><p>One quiet desktop. You choose the four parts you will notice, and we choose the rest properly.</p>
      <div class="fin" role="group" aria-label="Finish">${[['', 'Graphite', 'Included'], ['one-chalk', 'Chalk', c ? `Add LKR\u00a0${num(c.price)}` : '']].map(([v, t, x]) => html`<button type="button" key=${v} aria-pressed=${(b.finish || '') === v ? 'true' : 'false'} onClick=${() => setBuild({ finish: v })}><b>${t}</b><span>${x}</span></button>`)}</div>
      <p class="big">LKR\u00a0${num(onePrice(s, b).total)}</p><a class="btn main" href="#/configure">Choose the parts</a></div></section>`;
}

/* ---------- the rest of the shop ---------- */
function White() {
  const s = useSub(shop.store), c = s.collections.find(x => x.id === 'white-desk') || s.collections[0]; if (!c) return null;
  const d = s.discounts.find(x => x.kind === 'collection' && x.collection === c.id && isLive(x)), list = c.ids.map(i => s.products[i]).filter(p => p && !p.hidden).slice(0, 7);
  return html`<section class="white" aria-labelledby="wh-h"><header><img src=${shop.src(c.img)} alt="" loading="lazy" decoding="async" width="2200" height="1466"/><div><h2 id="wh-h">${tied(c.name)}</h2><p>${c.blurb}${d ? ` ${d.type === 'percent' ? `${d.value}% off` : `LKR\u00a0${num(d.value)} off`} everything in it.` : ''}</p><a class="btn" href=${`#/c/${c.id}`}>See them all</a></div></header>
    <${Wall} list=${list} tall=${280} label=${c.name}/></section>`;
}
function Work() {
  return html`<section class="work" aria-labelledby="wk-h"><img src=${shop.src('office')} alt="Hands typing on a white keyboard" loading="lazy" decoding="async" width="2200" height="1466"/><div><h2 id="wk-h">Setting up a whole office?</h2><p>We bring the computers, sign everyone in, move the old files across and take the boxes away. The more desks, the lower the price.</p><a class="btn main" href="#/business">Work out a price</a></div></section>`;
}
function Care() {
  return html`<section class="care" aria-labelledby="ca-h"><div><h2 id="ca-h">Still looked after in year three</h2><p>Everything we sell is repaired in our own workshop. Check a warranty with the number under your computer.</p><${WarrantyCheck}/><p class="links"><a href="#/care">Book a repair</a><a href="#/track">Track a repair or an order</a></p></div><img src=${shop.src('bench')} alt="Hands fitting memory into a computer on a workbench" loading="lazy" decoding="async" width="1800" height="1200"/></section>`;
}
const VIEW = { 'Colombo 03': ['lotus', 1.5, 'Colombo from above, with the Lotus Tower'], Nugegoda: ['coast', 1.12, 'The coast road and the sea at Colombo'] };
export function Stores({ full }) {
  useEvery(30000);
  return html`<section class=${cx('stores', full && 'full')} aria-labelledby="st-h">${full ? html`<h1 id="st-h">Two rooms, plenty of daylight</h1>` : html`<h2 id="st-h">Two rooms, plenty of daylight</h2>`}<p>Sit down, open a few laptops and take your time. Nobody will hover.</p>
    <ul>${shop.cfg.stores.map(x => { const o = openState(x.hours), [img, ar, alt] = VIEW[x.name] || ['lotus', 1.5, '']; return html`<li key=${x.name} style=${`--ar:${ar}`}><img src=${shop.src(img)} alt=${alt} loading=${full ? 'eager' : 'lazy'} decoding="async"/><div><${full ? 'h2' : 'h3'}>${tied(x.name)}<//><p>${x.address}</p><p class=${cx('open', o.open && 'yes')}><i/>${o.text}</p><dl>${hoursLines(x.hours).map(([d, t]) => html`<div key=${d}><dt>${d}</dt><dd>${t}</dd></div>`)}</dl><a href=${`tel:${x.phone.replace(/\s/g, '')}`}>${x.phone}</a></div></li>`; })}</ul></section>`;
}

export function Home() {
  const s = useSub(shop.store), open = openState(shop.cfg.stores[0].hours); useTitle('Lumora Computers, laptops and desktops in good light');
  return html`<main id="main" class="home"><section class="hero" aria-label="Laptop finder"><${Desk}><div class="lead"><h1>Find the laptop that suits your day</h1></div><${Finder}/><//><${SunBar}/></section>
    <p class="facts"><span>${s.settings.freeOver ? `Free delivery over LKR\u00a0${num(s.settings.freeOver)}` : 'Delivery to every district'}</span>${waysOf(s.settings).includes('split') && html`<span>Pay over 3 months with no interest</span>`}<span>Colombo 03: ${open.text.replace(/^./, c => c.toLowerCase())}</span></p>
    <${Laptops}/><${Desks}/><${One}/><${White}/><${Work}/><${Care}/><${Stores}/></main>`;
}
