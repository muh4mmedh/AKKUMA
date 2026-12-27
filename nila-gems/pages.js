/* Jewellery, the size finder, the workshop, advice and the small pages. */
import { html, useState, useRef, useEffect, useSub, useTitle, useEvery, Icon, Field, Swipe, cx, toast, attempt, useMistakes, canBuy, tied, calm } from '../shop-core/ui.js';
import { isLive, offer, freeFor, bundleOffer } from '../shop-core/pricing.js';
import { onSale } from '../shop-core/shop.js';
import { monthly } from '../shop-core/store.js';
import { nextDelivery, span, PLANS, instalment, search } from '../shop-core/catalogue.js';
import { num, plural, openState, hoursLines, longDate } from '../shop-core/format.js';
import { TrackPage } from '../shop-core/checkout.js';
import { shop, bus, useRoom, title, stoneOf, long, stockWords, SIZES, mine, sizeNote, Price, Photo, Stone, Heart, StoneTile, PieceTile, addToBag } from './kit.js';
import { StonePage } from './stones.js';
import { JOBS } from './data.js';

export const until = d => d.to ? longDate(d.to).replace(/^\w+ /, '').replace(/ \d+$/, '') : '';
/* Stones and jewellery may stand in one list, each in its own kind of tile. */
export const Mixed = ({ list, label, on }) => html`<ul class="mix" aria-label=${label}>${list.map(p => p.cat === 'stones' ? html`<${StoneTile} key=${p.id} p=${p} on=${on}/>` : html`<${PieceTile} key=${p.id} p=${p} on=${on}/>`)}</ul>`;
const byStock = l => [...l].sort((a, b) => canBuy(b) - canBuy(a) || b.pop - a.pop);

/* ---------- jewellery ---------- */
const ROOM = { rings: 'night', earrings: 'plum', pendants: 'moon', bracelets: 'teal', rough: 'honey' };
const SAY = { rings: 'Finished rings, ready to wear. We change the size free.', earrings: 'Always sold as a pair, always checked as a pair.', pendants: 'Things that sit near the heart.', bracelets: 'Beads, pearls and one line of ice.', rough: 'Pebbles by the bag, a loupe, and boxes to hide things in.' };
export function JewelleryPage({ cat = '', q = '' }) {
  const s = useSub(shop.store), cats = s.categories.filter(c => c.id !== 'stones' && c.id !== 'settings'), c = cats.find(x => x.id === cat), [sort, setSort] = useState('popular');
  const room = q ? 'moon' : ROOM[cat] || 'night'; useRoom(room); useTitle(`${q ? `“${q}”` : c?.name || 'Jewellery'}, Nila Gems`);
  const price = p => offer(p, s).price, all = q ? search(onSale(s), q) : byStock(onSale(s).filter(p => p.cat !== 'stones' && (!cat || p.cat === cat))), list = sort === 'popular' ? all : [...all].sort((a, b) => (sort === 'low' ? 1 : -1) * (price(a) - price(b)));
  if (cat && !c) return html`<${NotFound}/>`;
  return html`<main id="main" class="jewel"><header class="s-h"><h1>${q ? `“${q}”` : c?.name || 'Jewellery'}</h1><p>${q ? plural(all.length, 'piece') : SAY[cat] || 'Made in our own workshop, mostly one or two at a time.'}</p></header>
    ${!q && html`<${Swipe} as="nav" class="cats" aria-label="Kinds of jewellery"><a href="#/shop" aria-current=${c ? undefined : 'page'}>Everything</a>${cats.map(x => html`<a key=${x.id} href=${`#/shop/${x.id}`} aria-current=${x.id === cat ? 'page' : undefined}>${x.name}</a>`)}<//>`}
    ${list.length ? html`${list.length > 4 && html`<div class="s-f"><label class="pk"><span class="sr">Order</span><select onChange=${e => setSort(e.target.value)}>${[['popular', 'Most loved first'], ['low', 'Lowest price first'], ['high', 'Highest price first']].map(([k, t]) => html`<option key=${k} value=${k} selected=${k === sort}>${t}</option>`)}</select><${Icon} name="down" size=${16}/></label></div>`}<h2 class="sr">Pieces</h2><${Mixed} list=${list} label=${c?.name || 'Jewellery'} on=${room}/>`
      : html`<div class="none"><p>${q ? 'Nothing here goes by that name. Try a stone, a colour or a shape.' : 'This shelf is empty today.'}</p><a class="btn main" href="#/stones">See the loose stones</a></div>`}</main>`;
}

export function PiecePage({ p }) {
  const s = useSub(shop.store), me = useSub(mine), [size, setSize] = useState(me.size || ''), [plan, setPlan] = useState(2), [shot, setShot] = useState(0), o = shop.offer(p), ok = canBuy(p), next = nextDelivery(), c = s.categories.find(x => x.id === p.cat), pics = [p.img, ...(p.imgs || [])]; useEvery(60000);
  useRoom(p.room || 'moon'); useTitle(`${p.name}, Nila Gems`);
  const sets = s.discounts.filter(d => d.kind === 'bundle' && isLive(d) && d.items.some(i => i.id === p.id)), near = byStock(onSale(s).filter(x => x.id !== p.id && x.cat !== 'stones' && (x.cat === p.cat || x.room === p.room))).sort((a, b) => (b.room === p.room) - (a.room === p.room)).slice(0, 4);
  return html`<main id="main" class="piece"><div class="pi-g"><figure class="pi-f" style=${`--ar:${p.ar || 1}`}><${Photo} key=${shot} img=${pics[shot] || p.img} ar=${p.ar || 1} w="(max-width: 1000px) 100vw, 60vw" eager alt=${p.name} style="view-transition-name:product-photo" fetchpriority="high"/>${pics.length > 1 && html`<div class="pi-n" role="group" aria-label="Photos">${pics.map((x, i) => html`<button type="button" key=${x} aria-label=${`Photo ${i + 1}`} aria-pressed=${i === shot ? 'true' : 'false'} onClick=${() => setShot(i)}><img src=${shop.src(x, '@s')} alt=""/></button>`)}</div>`}</figure>
    <div class="pi-t"><nav aria-label="You are here"><a href="#/shop">Jewellery</a><a href=${`#/shop/${p.cat}`}>${c?.name}</a></nav><h1>${tied(p.name)}</h1><p class="lead">${tied(p.line)}</p><${Price} p=${p} big/><p class=${cx('stk', !ok && 'out')}>${o.by ? `${o.by.name}. ` : ''}${stockWords(p)}</p>
      ${ok && p.ring && html`<div class="set-z"><label class="pk"><span class="sr">Ring size</span><select onChange=${e => { setSize(e.target.value); mine.set(x => ({ ...x, size: e.target.value })); }}><option value="">Your ring size</option>${SIZES.filter(z => z.l >= 'H' && z.l <= 'T').map(z => html`<option key=${z.l} value=${z.l} selected=${z.l === size}>${z.l}, ${z.mm.toFixed(1)} mm</option>`)}</select><${Icon} name="down" size=${16}/></label><a class="textbtn" href="#/size">Find my size</a></div>`}
      <div class="acts"><button type="button" class="btn main" disabled=${!ok} onClick=${() => addToBag(p, p.ring ? { note: sizeNote(size) } : {})}>${ok ? 'Add to bag' : 'Sold out'}</button><${Heart} p=${p} words/><a class="btn" href=${shop.whatsapp(`Hi Nila, I have a question about the ${p.name} (${shop.money(o.price)}).`)} target="_blank" rel="noopener"><${Icon} name="whatsapp" size=${20}/>Ask about it</a></div>
      <p class="pi-d">${tied(p.desc)}</p><dl class="pi-s">${p.specs.map(([k, v]) => html`<div key=${k}><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
      ${ok && html`<ul class="know"><li><${Icon} name="truck" size=${22}/><span>${p.ring && size ? `Made to size ${size} and sent in two days` : next.left ? html`Order in the next <b>${span(next.left)}</b> and it reaches Colombo <b>${next.day}</b>` : html`It reaches Colombo <b>${next.day}</b>`}, insured${freeFor(o.price, s.settings) ? ' and free' : ''}.</span></li>${p.warranty && html`<li><${Icon} name="shield" size=${22}/><span>${p.warranty}.</span></li>`}
        ${monthly(o.price, s.settings) && html`<li><${Icon} name="card" size=${22}/><label>Or <b>LKR\u00a0${num(instalment(o.price, PLANS[plan]))}</b> a month for <select aria-label="Number of months" onChange=${e => setPlan(+e.target.value)}>${PLANS.map(([m], j) => html`<option key=${m} value=${j} selected=${j === plan}>${m} months</option>`)}</select></label></li>`}</ul>`}</div></div>
    ${sets.map(b => html`<section class="pair-w" key=${b.id}><h2>${b.items.length > 2 ? 'Better together' : 'Better as a pair'}</h2><${Pair} b=${b}/></section>`)}
    ${near.length > 0 && html`<section class="near"><h2>Goes with it</h2><${Mixed} list=${near} on=${p.room}/></section>`}</main>`;
}
export function ProductPage({ id }) {
  const p = useSub(shop.store).products[id];
  if (!p || p.hidden || p.service) return html`<${NotFound} title="That piece has gone"/>`;
  return p.cat === 'stones' ? html`<${StonePage} p=${p}/>` : html`<${PiecePage} p=${{ room: 'moon', specs: [], ...p }}/>`;
}

/* ---------- offers ---------- */
export function Pair({ b }) {
  const s = useSub(shop.store), items = b.items.map(i => s.products[i.id]).filter(Boolean), full = items.reduce((n, p) => n + offer(p, s).price, 0), now = bundleOffer(b, s), ok = items.every(canBuy);
  const add = () => { if (items.map(p => addToBag(p, { quiet: true, ...(p.ring && { note: sizeNote(mine.get().size) }) })).every(Boolean)) toast(`Added ${b.name}`, { action: 'Open bag', onAction: () => bus.cart() }); };
  return html`<div class="pair" style=${`--n:${items.length}`}><ul>${items.map(p => html`<li key=${p.id} data-p=${p.id}><a href=${`#/p/${p.id}`}><${Photo} img=${p.img} ar=${p.ar || 1} w=${420} data-morph/><b>${tied(p.name)}</b></a></li>`)}</ul><div class="pair-t"><h3>${tied(b.name)}</h3><p class="price big"><b>${shop.money(now.price)}</b> <s><span class="sr">Apart </span>${num(full)}</s></p><p>${shop.money(full - now.price)} less than one by one.</p><button type="button" class="btn main" disabled=${!ok} onClick=${add}>${ok ? (items.length > 2 ? 'Add all three' : 'Add both') : 'Sold out'}</button></div></div>`;
}
export const pairs = s => s.discounts.filter(d => d.kind === 'bundle' && isLive(d) && d.items.every(i => s.products[i.id] && !s.products[i.id].hidden));
export function OffersPage() {
  const s = useSub(shop.store), sale = byStock(onSale(s).filter(p => offer(p, s).saving > 0)); useRoom('garnet'); useTitle('Offers, Nila Gems');
  return html`<main id="main" class="offers"><header class="s-h"><h1>Offers</h1><p>${sale.length ? `${plural(sale.length, 'piece')} at a lower price, and ${plural(pairs(s).length, 'set')} that cost less together.` : 'Nothing is reduced today.'}</p></header>
    <h2 class="sr">Sets</h2>${pairs(s).map(b => html`<${Pair} key=${b.id} b=${b}/>`)}${sale.length > 0 && html`<h2 class="o-h">Lower prices</h2><${Mixed} list=${sale} label="Lower prices" on="garnet"/>`}
    <h2 class="o-h">Collections</h2><ul class="colls">${s.collections.filter(c => !c.hidden).map(c => html`<li key=${c.id}><a href=${`#/c/${c.id}`}><img src=${shop.src(c.img)} alt="" loading="lazy"/><b>${tied(c.name)}</b><span>${c.blurb}</span></a></li>`)}</ul></main>`;
}
const COLL = { 'garnet-month': 'garnet', 'never-heated': 'sapphire', presents: 'plum', 'the-sea': 'sea' };
export function CollectionPage({ id }) {
  const s = useSub(shop.store), c = s.collections.find(x => x.id === id); useRoom(COLL[id] || 'moon'); useTitle(`${c?.name || 'Not found'}, Nila Gems`);
  if (!c) return html`<${NotFound} title="That collection has ended"/>`;
  const list = byStock(c.ids.map(i => s.products[i]).filter(p => p && !p.hidden)), d = s.discounts.find(x => x.kind === 'collection' && x.collection === id && isLive(x));
  return html`<main id="main" class="jewel"><header class="s-h"><h1>${tied(c.name)}</h1><p>${c.blurb} ${d ? `${d.type === 'percent' ? `${d.value}% off` : `${shop.money(d.value)} off each`}${d.to ? `, until ${until(d)}` : ''}.` : ''}</p></header>${list.length ? html`<h2 class="sr">Pieces</h2><${Mixed} list=${list} label=${c.name} on=${COLL[id] || 'moon'}/>` : html`<div class="none"><p>Nothing is left in this collection.</p><a class="btn main" href="#/stones">See the loose stones</a></div>`}</main>`;
}
export function SavedPage() {
  const s = useSub(shop.store), list = useSub(shop.wish).map(i => s.products[i]).filter(p => p && !p.hidden); useRoom('rose'); useTitle('Saved, Nila Gems');
  return html`<main id="main" class="jewel"><header class="s-h"><h1>Saved</h1><p>${list.length ? 'Kept in this browser only. Send yourself the link of a piece if you change phones.' : 'Press the heart on anything you like and it waits here.'}</p></header>${list.length ? html`<h2 class="sr">Pieces</h2><${Mixed} list=${list} label="Saved" on="rose"/>` : html`<div class="none"><a class="btn main" href="#/stones">See the loose stones</a><a class="btn" href="#/shop">See the jewellery</a></div>`}</main>`;
}

/* ---------- real sizes: a bank card is the same everywhere, 85.6 mm wide, so it can teach a screen what a millimetre is ---------- */
export function SizePage() {
  const s = useSub(shop.store), me = useSub(mine), px = me.mm || 3.78, [ring, setRing] = useState(me.size || 'N'), z = SIZES.find(x => x.l === ring), gems = ['blue-sapphire', 'padparadscha', 'garnet-oval', 'hessonite', 'amethyst-oval', 'opal-trillion', 'white-round', 'aquamarine'].map(i => s.products[i]).filter(p => p && !p.hidden && p.cat === 'stones').map(stoneOf); useRoom('moon'); useTitle('Real sizes, Nila Gems');
  const save = l => { setRing(l); mine.set(o => ({ ...o, size: l })); };
  return html`<main id="main" class="size"><header class="s-h"><h1>Real sizes</h1><p>Teach this screen what a millimetre is. Then it can measure a ring you own, and show you a stone at the size it really has.</p></header>
    <section class="sz-1"><h2>Put a bank card on the screen</h2><p>Hold it against the blue shape. Move the slider until the shape is exactly as large as the card.</p><div class="card-w"><div class="card" style=${`width:${85.6 * px}px;height:${53.98 * px}px`}></div></div>
      <label class="rng"><span>Smaller</span><input type="range" min="2.6" max="8.4" step=".01" value=${px} aria-label="Size of the card shape" aria-valuetext=${`${Math.round(85.6 * px)} pixels wide`} onInput=${e => mine.set(o => ({ ...o, mm: +e.target.value }))}/><span>Larger</span></label></section>
    <section class="sz-2" data-room="sapphire"><div><h2>Now find your ring size</h2><p>Lay a ring that fits you on the circle. The right letter is the one where the circle just fills the inside of the ring.</p><div class="opts" role="group" aria-label="Ring size">${SIZES.map(x => html`<button type="button" key=${x.l} aria-pressed=${x.l === ring ? 'true' : 'false'} aria-label=${`Size ${x.l}, ${x.mm.toFixed(1)} millimetres`} onClick=${() => save(x.l)}>${x.l}</button>`)}</div><p class="sz-s">Size <b>${ring}</b>, ${z.mm.toFixed(1)} mm across, ${z.eu} in Europe. ${me.size === ring ? 'We keep it for you on this device.' : ''}</p></div><div class="sz-r"><i style=${`width:${z.mm * px}px;height:${z.mm * px}px`}></i></div></section>
    <section class="sz-3"><h2>And these are our stones</h2><p>Every one is as large as it is on your hand, if the card fits.</p><ul>${gems.map(p => html`<li key=${p.id}><a href=${`#/p/${p.id}`}><span><${Stone} p=${p} small style=${`--s:${long(p) * px}px`}/></span><b>${title(p)}</b><small>${p.mm.join(' × ')} mm${p.ct ? `, ${p.ct.toFixed(2)} ct` : ''}</small></a></li>`)}</ul></section></main>`;
}

/* ---------- the workshop ---------- */
/* A clip only loads when it comes near, stays silent, and can be stopped. */
export function Clip({ src, poster, w, h, label }) {
  const ref = useRef(), [on, setOn] = useState(false), still = calm();
  useEffect(() => { const v = ref.current; if (still) return; const eye = new IntersectionObserver(([e]) => { if (e.isIntersecting && !v.dataset.off) v.play().catch(() => {}); else v.pause(); }, { rootMargin: '200px' }); eye.observe(v); return () => eye.disconnect(); }, []);
  return html`<div class="clip"><video ref=${ref} src=${src} poster=${poster} width=${w} height=${h} muted loop playsinline preload="none" loading="lazy" aria-label=${label} onPlay=${() => setOn(true)} onPause=${() => setOn(false)}></video><button type="button" class="iconbtn" aria-label=${on ? 'Stop the clip' : 'Play the clip'} onClick=${() => { const v = ref.current; if (v.paused) { delete v.dataset.off; v.play(); } else { v.dataset.off = 1; v.pause(); } }}><${Icon} name=${on ? 'pause' : 'play'} size=${22}/></button></div>`;
}
export function WorkshopPage() {
  const [f, setF] = useState({ customer: '', phone: '', item: '', fault: '' }), { err, wrong, fixed } = useMistakes(), [done, setDone] = useState(null), form = useRef(); useRoom('night'); useTitle('Workshop, Nila Gems');
  const set = k => e => { setF(x => ({ ...x, [k]: e.target.value })); fixed(k); };
  const send = e => { e.preventDefault(); const r = attempt(() => shop.store.act('bookRepair', f), wrong(form.current)); if (r) setDone(r.no); };
  return html`<main id="main" class="shopw"><header class="wk-h"><div><h1>The workshop</h1><p>Two benches behind the shop in Colombo, and a cutting wheel in Ratnapura. We look first and tell you the price before we touch anything.</p><div class="acts"><a class="btn main" href="#book" onClick=${e => { e.preventDefault(); document.getElementById('book').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' }); }}>Book a job</a><a class="btn" href="#/track">Follow a job</a></div></div><${Clip} src="assets/wheel.mp4" poster="assets/wheel.webp" w=${1280} h=${720} label="A ring held against a polishing wheel"/></header>
    <div class="wk-s">${[['setting', .725, 'A hand closing the metal over a stone'], ['bench', .8, 'A jeweller at the bench'], ['saw', 1.5, 'Sawing a piece of metal']].map(([img, ar, alt]) => html`<${Photo} key=${img} img=${img} ar=${ar} w="(max-width: 760px) 50vw, 36vw" alt=${alt} style=${`--ar:${ar}`}/>`)}</div>
    <section class="wk-p"><h2>What it costs</h2><dl>${JOBS.map(([a, b, c]) => html`<div key=${a}><dt>${a}<small>${c}</small></dt><dd>${b}</dd></div>`)}</dl></section>
    <section class="wk-b" id="book" data-room="moon">${done ? html`<div class="wk-d" role="status"><h2>Your number is ${done}</h2><p>Bring the piece to either shop and give us that number. You can follow it from there.</p><a class="btn main" href=${`#/track?no=${done}`}>Follow ${done}</a></div>`
      : html`<div><h2>Book a job</h2><p>Old pieces are welcome, wherever you bought them.</p><${Photo} img="microscope" ar=${.775} w="(max-width: 1000px) 0px, 30vw"/></div><form ref=${form} onSubmit=${send} novalidate><${Field} label="What are you bringing?" error=${err.item}>${a => html`<input ...${a} value=${f.item} onInput=${set('item')} placeholder="My mother’s gold ring" autocomplete="off"/>`}<//><${Field} label="What should we do with it?">${a => html`<textarea ...${a} rows="3" value=${f.fault} onInput=${set('fault')}/>`}<//><div class="two"><${Field} label="Name" error=${err.customer}>${a => html`<input ...${a} value=${f.customer} onInput=${set('customer')} autocomplete="name"/>`}<//><${Field} label="Phone" error=${err.phone}>${a => html`<input ...${a} type="tel" value=${f.phone} onInput=${set('phone')} autocomplete="tel"/>`}<//></div><button type="submit" class="btn main">Book it</button></form>`}</section></main>`;
}

/* ---------- before you buy ---------- */
const ASK = [
  ['tweezers', 1.499, 'garnet', 'Has anything been done to it?', 'Most sapphires on earth have been heated to clear their colour. That is normal and it lasts, but an unheated stone costs more, so you should know which one you are paying for. We write it on every stone’s page.'],
  ['sapphire-held', 1.368, 'moon', 'Did it grow in the ground?', 'A sapphire made in a laboratory is real sapphire. It also costs about a hundredth of the price. Ask for the word “natural” on the receipt, with the weight next to it.'],
  ['on-paper', 1.075, 'leaf', 'Can you read through it?', 'Lay the stone face up on a newspaper. If you can read the letters in the middle, it was cut too flat, and light falls straight through instead of coming back to you.'],
  ['on-stick', .827, 'olive', 'What does it do outside?', 'Shop lamps are kind to every stone. Carry it to the door and look again, then once more in the shade. A good colour survives all three.'],
  ['measure', .794, 'honey', 'How large is it, not only how heavy?', 'A carat is a weight, a fifth of a gram. Two stones of three carats can look very different on a finger, because one of them hides its weight underneath. Ask for the millimetres.'],
];
export function GuidePage() {
  useRoom('sapphire'); useTitle('Before you buy a stone, Nila Gems');
  return html`<main id="main" class="guide"><header class="s-h"><h1>Before you buy a stone</h1><p>Five questions to ask in any gem shop. If the answer is a long story, thank them and walk on.</p></header>
    ${ASK.map(([img, ar, room, q, a]) => html`<section key=${img} data-room=${room} style=${`--ar:${ar}`}><${Photo} img=${img} ar=${ar} w="(max-width: 900px) 100vw, 50vw"/><div><h2>${q}</h2><p>${a}</p></div></section>`)}
    <section class="g-e"><h2>Now look at ours</h2><div class="acts"><a class="btn main" href="#/stones">Loose stones</a><a class="btn" href="#/visit">Come and see them</a></div></section></main>`;
}

/* ---------- where we are ---------- */
export function Visit({ page = false }) {
  useEvery(60000); const H = page ? 'h1' : 'h2';
  return html`<section class="visit" data-room="moon"><${Photo} img="shop" ar=${1.401} w="(max-width: 1000px) 100vw, 58vw" eager=${page}/><div class="vi-t"><${H}>${page ? 'Visit us' : 'Come and hold one'}<//><p>Tell us what you would like to see and we will have it on the tray. Tea is on us.</p>
    <ul>${shop.cfg.stores.map(x => { const o = openState(x.hours); return html`<li key=${x.name}><${page ? "h2" : "h3"} class="vi-n">${tied(x.name)}<//><p>${tied(x.address)}</p><p class=${cx('open', o.open && 'yes')}>${o.text}</p>${page && html`<dl>${hoursLines(x.hours).map(([d, t]) => html`<div key=${d}><dt>${d}</dt><dd>${t}</dd></div>`)}</dl>`}<a href=${`tel:${x.phone.replace(/\s/g, '')}`}>${x.phone}</a></li>`; })}</ul>
    <a class="btn main" href=${shop.whatsapp('Hi Nila, I would like to come by and see: ')} target="_blank" rel="noopener"><${Icon} name="whatsapp" size=${20}/>Tell us you are coming</a></div></section>`;
}
export function VisitPage() { useRoom('moon'); useTitle('Visit, Nila Gems'); return html`<main id="main" class="vis"><${Visit} page/></main>`; }
export function Track({ route }) { useRoom('moon'); return html`<${TrackPage} shop=${shop} q=${route.q.get('no') || ''}/>`; }
export function NotFound({ title: t = 'That page is not here' }) { useRoom('moon'); useTitle(`${t}, Nila Gems`); return html`<main id="main" class="co-empty"><h1>${t}</h1><p>There are other stones in the gravel.</p><a class="btn main" href="#/stones">See the loose stones</a></main>`; }
