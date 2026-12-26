/* Catalogue, product, saved, care, business and the small pages. */
import { html, useState, useEffect, useRef, useSub, useEvery, useTitle, Icon, Field, Qty, Switch, cx, go, toast, attempt, canBuy, hush, tied } from '../shop-core/ui.js';
import { bundleOffer, isLive, offer, freeFor } from '../shop-core/pricing.js';
import { onSale } from '../shop-core/shop.js';
import { monthly } from '../shop-core/store.js';
import { filter, sort, count, nextDelivery, span, PLANS, instalment } from '../shop-core/catalogue.js';
import { num, plural, longDate, fromDateInput, lasting, DAY } from '../shop-core/format.js';
import { TrackPage } from '../shop-core/checkout.js';
import { shop, bus, addToCart, toggleSaved, Price, Stock, Photo, Wall, Say, shape, linkTo, glide } from './kit.js';

/* ---------- catalogue: the filters are one sentence ---------- */
const FOR = { study: 'study and office work', design: 'design and video', gaming: 'games' };
const FIRST = { popular: 'most popular', low: 'lowest price', high: 'highest price', new: 'newest', save: 'biggest saving' };
const STEPS = [5000, 10000, 15000, 25000, 50000, 100000, 150000, 250000, 400000, 600000];

export function ShopPage({ route }) {
  const s = useSub(shop.store), cat = s.categories.find(c => c.id === route.path[1]), q = route.q, f = { cat: cat?.id, q: q.get('q') || '', sub: q.get('sub') || '', brands: (q.get('brand') || '').split(',').filter(Boolean), uses: (q.get('use') || '').split(',').filter(Boolean), max: +q.get('max') || 0, stock: q.get('stock') === '1', sale: q.get('sale') === '1' }, how = q.get('sort') || 'popular';
  const link = (patch, where = cat?.id) => { const n = { ...f, sort: how, ...patch }, u = new URLSearchParams(); if (n.q) u.set('q', n.q); if (n.sub) u.set('sub', n.sub); if (n.brands.length) u.set('brand', n.brands.join(',')); if (n.uses.length) u.set('use', n.uses.join(',')); if (n.max) u.set('max', n.max); if (n.stock) u.set('stock', 1); if (n.sale) u.set('sale', 1); if (n.sort !== 'popular') u.set('sort', n.sort); return `shop${where ? `/${where}` : ''}${u.size ? `?${u}` : ''}`; };
  const set = patch => glide(() => go(link(patch), { replace: true, stay: true })), clear = { sub: '', brands: [], uses: [], max: 0, stock: false, sale: false };
  const all = onSale(s), base = filter(all, s, { cat: f.cat, q: f.q }), inSub = filter(base, s, { sub: f.sub }), out = sort(filter(all, s, f), s, how, !!f.q);
  const brands = count(inSub, p => p.brand).map(x => x[0]), uses = Object.keys(FOR).filter(u => inSub.some(p => p.uses?.includes(u))), subs = cat ? count(base, p => p.sub).map(x => x[0]) : [], prices = inSub.map(p => offer(p, s).price), caps = STEPS.filter(n => prices.some(x => x <= n) && prices.some(x => x > n)).slice(-5);
  if (f.max && !caps.includes(f.max)) caps.push(f.max);
  const title = f.q ? `Results for “${f.q}”` : f.sale && !cat ? 'Offers this week' : cat?.name || 'Everything', shown = f.q || (f.sale && !cat); useTitle(`${title}, Lumora Computers`);
  return html`<main id="main" class="shop"><header><h1 class=${shown ? '' : 'sr'}>${title}</h1>
      <p class=${cx('ask', shown && 'less')}><${Say} label="Department" value=${cat?.id || ''} options=${[['', 'Everything'], ...s.categories.map(c => [c.id, c.name])]} onChange=${v => go(link(clear, v))}/>
        ${uses.length > 1 && html` for <${Say} label="Good for" value=${f.uses[0] || ''} options=${[['', 'anything'], ...uses.map(u => [u, FOR[u]])]} onChange=${v => set({ uses: v ? [v] : [] })}/>`}
        ${brands.length > 1 && html` from <${Say} label="Brand" value=${f.brands[0] || ''} options=${[['', 'any brand'], ...brands.map(b => [b, b])]} onChange=${v => set({ brands: v ? [v] : [] })}/>`}
        ${caps.length > 0 && html`${' '}<${Say} label="Highest price" value=${f.max || ''} options=${[['', 'at any price'], ...caps.sort((a, b) => a - b).map(n => [n, `up to LKR\u00a0${num(n)}`])]} onChange=${v => set({ max: +v })}/>`}${`, `}<${Say} label="Order" value=${how} options=${Object.entries(FIRST)} onChange=${v => set({ sort: v })}/> first</p>
      <div class="also">${subs.length > 1 && html`<div class="subs" role="group" aria-label="Type">${[['', 'All'], ...subs.map(x => [x, x])].map(([v, t]) => html`<button type="button" key=${v} aria-pressed=${f.sub === v ? 'true' : 'false'} onClick=${() => set({ ...clear, sub: v })}>${t}</button>`)}</div>`}
        <label><${Switch} small on=${f.stock} label="In stock now" onChange=${v => set({ stock: v })}/>In stock now</label><label><${Switch} small on=${f.sale} label="On offer" onChange=${v => set({ sale: v })}/>On offer</label><p aria-live="polite">${plural(out.length, 'product')}</p></div></header>
    ${out.length ? html`<h2 class="sr">Products</h2><${Wall} list=${out} tall=${out.length < 4 ? 440 : cat?.id === 'laptops' ? 400 : 320} eager=${4} label=${title}/>` : html`<div class="none"><h2>Nothing matches that sentence</h2><p>${f.q ? 'Try a shorter word, or a brand.' : 'Loosen one of the underlined words and we will have something.'}</p><button type="button" class="btn main" onClick=${() => f.q ? go('shop') : set(clear)}>${f.q ? 'See everything' : 'Start the sentence again'}</button></div>`}</main>`;
}

export function CollectionPage({ id }) {
  const s = useSub(shop.store), c = s.collections.find(c => c.id === id); useTitle(`${c?.name || 'Not found'}, Lumora Computers`);
  if (!c) return html`<${NotFound} title="That collection has ended"/>`;
  const list = c.ids.map(i => s.products[i]).filter(p => p && !p.hidden), d = s.discounts.find(d => d.kind === 'collection' && d.collection === id && isLive(d));
  return html`<main id="main" class="coll"><header><img src=${shop.src(c.img)} alt="" fetchpriority="high"/><div><h1>${tied(c.name)}</h1><p>${c.blurb}${d ? ` ${d.type === 'percent' ? `${d.value}% off` : `LKR\u00a0${num(d.value)} off`} everything in it.` : ''}</p></div></header><h2 class="sr">Products</h2><${Wall} list=${list} tall=${360} eager=${3} label=${c.name}/></main>`;
}
export function SavedPage() {
  const s = useSub(shop.store), list = useSub(shop.wish).map(i => s.products[i]).filter(p => p && !p.hidden); useTitle('Saved, Lumora Computers');
  return html`<main id="main" class="shop"><header><h1>Saved for later</h1></header>${list.length ? html`<h2 class="sr">Products</h2><${Wall} list=${list} tall=${360} label="Saved"/>` : html`<div class="none"><h2>Nothing saved yet</h2><p>Tap the heart on anything you want to come back to.</p><a class="btn main" href="#/shop/laptops">Start with laptops</a></div>`}</main>`;
}

/* ---------- product ---------- */
export function ProductPage({ id }) {
  const s = useSub(shop.store), p = s.products[id], [pic, setPic] = useState(0), [n, setN] = useState(1), [plan, setPlan] = useState(0), saved = useSub(shop.wish).includes(id);
  useEvery(60000); useTitle(p ? `${p.name}, Lumora Computers` : 'Not found, Lumora Computers');
  useEffect(() => { setPic(0); setN(1); if (id === 'lumora-one') go('configure', { replace: true }); }, [id]);
  if (!p || p.hidden || p.service) return html`<${NotFound} title="We no longer sell this"/>`;
  const o = shop.offer(p), pics = [p.img, ...(p.imgs || [])], ok = canBuy(p), go2 = nextDelivery(), cat = s.categories.find(c => c.id === p.cat), max = p.toOrder ? 5 : Math.max(1, Math.min(p.stock, 10));
  const sets = s.discounts.filter(d => d.kind === 'bundle' && isLive(d) && d.items.some(i => i.id === id)).map(b => ({ b, o: bundleOffer(b, s) })).filter(x => x.o?.beats);
  const near = onSale(s).filter(x => x.id !== id && x.cat === p.cat && x.id !== 'lumora-one').sort((a, b) => Math.abs(a.price - p.price) - Math.abs(b.price - p.price)).slice(0, 4);
  return html`<main id="main" class="prod"><div class="ptop" style=${`--ar:${shape(p)}`}><section class=${cx('look', p.photo === false && 'cutout')} data-p=${id} aria-label="Photos"><img class="big" style="view-transition-name:product-photo" src=${shop.src(pics[pic])} alt=${p.name} fetchpriority="high" decoding="async"/>
      ${pics.length > 1 && html`<div class="thumbs">${pics.map((x, i) => html`<button type="button" key=${i} aria-label=${`Photo ${i + 1}`} aria-pressed=${i === pic ? 'true' : 'false'} onClick=${() => setPic(i)}><img src=${shop.src(x, '@s')} alt=""/></button>`)}</div>`}</section>
    <section class="info"><nav aria-label="You are here"><a href=${`#/shop/${p.cat}`}>${cat?.name}</a></nav><h1>${tied(p.name)}</h1>${p.line && html`<p class="lead">${tied(p.line)}</p>`}${p.desc && html`<p class="desc">${tied(p.desc)}</p>`}
      <div class="pp"><${Price} p=${p}/>${o.by && html`<span class="save">${o.by.name}, save LKR\u00a0${num(o.saving)}</span>`}</div>
      <div class="buyrow">${ok && html`<${Qty} value=${Math.min(n, max)} max=${max} onChange=${setN}/>`}<button type="button" class="btn main" disabled=${!ok} onClick=${() => addToCart(p, Math.min(n, max))}>${ok ? 'Add to cart' : 'Sold out'}</button><button type="button" class=${cx('iconbtn heart', saved && 'on')} aria-pressed=${saved ? 'true' : 'false'} aria-label="Save for later" onClick=${() => toggleSaved(p)}><${Icon} name=${saved ? 'hearted' : 'heart'} size=${26}/></button></div>
      <ul class="know"><li><${Stock} p=${p}/><span>${p.stock > 0 ? `${p.stock} ready to go` : 'Ask us when it is back'}</span></li>
        ${ok && html`<li><${Icon} name="truck" size=${24}/><span>${go2.left ? html`Order in the next <b>${span(go2.left)}</b> and it reaches Colombo <b>${go2.day}</b>` : html`Order now and it reaches Colombo <b>${go2.day}</b>`}.${freeFor(o.price, s.settings) ? ' Free delivery.' : ''}</span></li>`}
        <li><${Icon} name="shield" size=${24}/><span>${p.warranty ? `${lasting(p.warranty)} warranty, repaired in our own workshop` : 'Repaired in our own workshop'}</span></li>
        ${monthly(o.price, s.settings) && html`<li><${Icon} name="card" size=${24}/><label>Or <b>LKR\u00a0${num(instalment(o.price, PLANS[plan]))}</b> a month for <${Say} label="Number of months" value=${plan} options=${PLANS.map(([m], i) => [i, `${m} months`])} onChange=${v => setPlan(+v)}/>${PLANS[plan][1] ? ` with a bank charge of ${PLANS[plan][1]}%` : ' with no interest'}</label></li>`}</ul>
      <dl class="spec">${p.specs.map(([k, v]) => html`<div key=${k}><dt>${k}</dt><dd>${v}</dd></div>`)}<div><dt>Item code</dt><dd>${p.sku}</dd></div></dl>
      <a class="textlink" href=${shop.whatsapp(`Hi Lumora, I have a question about the ${p.name} (LKR\u00a0${num(o.price)}).`)} target="_blank" rel="noopener"><${Icon} name="whatsapp" size=${22}/>Ask about it on WhatsApp</a></section></div>
    ${sets.map(({ b, o }) => html`<section class="pset" key=${b.id}><h2>${b.name}, and save LKR\u00a0${num(o.saving)}</h2><ul>${o.items.map(i => html`<li key=${i.id} data-p=${i.id} style=${`--ar:${shape(i.p)}`}><a href=${linkTo(i.p)}><${Photo} img=${i.p.img} ar=${shape(i.p)} w=${340} data-morph/><b>${tied(i.p.name)}</b></a><${Price} p=${i.p}/></li>`)}</ul><div><p>LKR\u00a0${num(o.price)} together</p><button type="button" class="btn main" onClick=${() => { shop.cart.addAll(b.items.map(x => ({ id: x.id, qty: x.qty }))); toast(`Added the ${b.name}`, { action: 'Open cart', onAction: () => bus.cart() }); }}>Add them together</button></div></section>`)}
    ${near.length > 0 && html`<section class="near"><h2>Also worth a look</h2><${Wall} list=${near} tall=${300} label="Similar products"/></section>`}</main>`;
}

/* ---------- care: warranty and repairs ---------- */
export function WarrantyCheck() {
  const [text, setText] = useState(''), [res, setRes] = useState(null), list = shop.cfg.serials;
  const check = v => { const no = v.trim().toUpperCase().replace(/^LM\s*-?\s*/, 'LM-'), x = list.find(i => i.no === no || i.no === `LM-${no}`), end = x && fromDateInput(x.until) + DAY; setText(v); setRes(!v.trim() ? { bad: 'Type the number first. It starts with LM.' } : !x ? { bad: `We cannot find ${v.trim()}. The number starts with LM and is on the sticker underneath.` } : { ...x, on: Date.now() < end, day: longDate(end - 1).replace(/^\w+ /, '') }); };
  return html`<div class="wcheck"><form onSubmit=${e => { e.preventDefault(); check(text); }}><${Field} label="Number on the sticker" error=${res?.bad}>${a => html`<input ...${a} value=${text} onInput=${e => { setText(e.target.value); setRes(null); }} autocomplete="off" autocapitalize="characters" spellcheck="false"/>`}<//><button type="submit" class="btn main">Check</button></form>
    <p class="tries">For this demo, try ${list.map((x, i) => html`<button type="button" class="textbtn" key=${x.no} onClick=${() => check(x.no)}>${x.no}</button>${i < list.length - 1 ? ' ' : ''}`)}</p>
    <div aria-live="polite">${res?.no && html`<p class=${cx('verdict', res.on && 'on')}><${Icon} name=${res.on ? 'ok' : 'info'} size=${28}/><span><b>${res.item}</b>${res.on ? `Covered until ${res.day}. Bring it in and we fix it free.` : `The warranty ended on ${res.day}. We can still repair it, and tell you the price first.`}</span></p>`}</div></div>`;
}
const JOBS = [['Laptop screen', 'from LKR\u00a018,500', 'Most sizes the same day'], ['Laptop battery', 'from LKR\u00a014,000', 'Tested before and after'], ['Clean-up and new thermal paste', 'LKR\u00a04,500', 'For loud or hot computers'], ['More storage or memory', 'fitting LKR\u00a01,500', 'Your files move across'], ['Getting files back', 'free check', 'You pay only if it works']];
export function CarePage() {
  const [f, setF] = useState({ customer: '', phone: '', item: '', fault: '' }), [err, setErr] = useState({}), [done, setDone] = useState(null), form = useRef(); useTitle('Care and repairs, Lumora Computers');
  const set = k => e => { setF(x => ({ ...x, [k]: e.target.value })); setErr(x => ({ ...x, [k]: null })); };
  const send = e => { e.preventDefault(); hush(); const r = attempt(() => shop.store.act('bookRepair', f), p => { setErr({ [p.field]: p.message }); requestAnimationFrame(() => form.current.querySelector('[aria-invalid]')?.focus()); }); if (r) setDone(r.no); };
  return html`<main id="main" class="carep"><header><img src=${shop.src('bench')} alt="Hands fitting memory into a computer on a workbench" fetchpriority="high" width="1800" height="1200"/><div><h1>Care and repairs</h1><p>We look first, tell you the price, and start only when you say yes.</p><a class="btn" href="#/track">Track a repair</a></div></header>
    <div class="cgrid"><section><h2>Is it still under warranty?</h2><${WarrantyCheck}/></section>
      <section>${done ? html`<div role="status"><h2>Booked, your number is ${done}</h2><p>Bring it to either shop and give us that number. You can follow the repair online.</p><a class="btn main" href=${`#/track?no=${done}`}>Follow ${done}</a></div>`
      : html`<h2>Book a repair</h2><form ref=${form} onSubmit=${send} novalidate><${Field} label="What are you bringing?" error=${err.item}>${a => html`<input ...${a} value=${f.item} onInput=${set('item')} autocomplete="off"/>`}<//><${Field} label="What is wrong with it?">${a => html`<textarea ...${a} rows="2" value=${f.fault} onInput=${set('fault')}/>`}<//><div class="two"><${Field} label="Name" error=${err.customer}>${a => html`<input ...${a} value=${f.customer} onInput=${set('customer')} autocomplete="name"/>`}<//><${Field} label="Phone" error=${err.phone}>${a => html`<input ...${a} type="tel" value=${f.phone} onInput=${set('phone')} autocomplete="tel"/>`}<//></div><button type="submit" class="btn main wide">Book it in</button></form>`}</section>
      <section class="costs"><h2>What it usually costs</h2><dl>${JOBS.map(([a, b, c]) => html`<div key=${a}><dt>${a}<small>${c}</small></dt><dd>${b}</dd></div>`)}</dl></section></div></main>`;
}

/* ---------- business: a price for the whole team ---------- */
const TIERS = [[25, 8], [10, 5], [5, 3]];
export function BusinessPage() {
  const s = useSub(shop.store), [f, setF] = useState({ pc: 'dell-inspiron-14', n: 10, screen: true, keys: true }), set = patch => setF(x => ({ ...x, ...patch })); useTitle('For business, Lumora Computers');
  const pcs = onSale(s).filter(p => p.cat === 'laptops').sort((a, b) => offer(a, s).price - offer(b, s).price), pc = pcs.find(p => p.id === f.pc) || pcs[0], extras = [['screen', 'hp-24', 'A monitor each'], ['keys', 'cream-key-set', 'A keyboard and mouse each']].map(([k, id, t]) => ({ k, t, p: s.products[id] })).filter(x => x.p && !x.p.hidden);
  if (!pc) return html`<${NotFound}/>`;
  const each = offer(pc, s).price + extras.reduce((t, x) => t + (f[x.k] ? offer(x.p, s).price : 0), 0), off = TIERS.find(t => f.n >= t[0])?.[1] || 0, next = [...TIERS].reverse().find(t => t[0] > f.n), full = each * f.n, total = Math.round(full * (1 - off / 100) / 100) * 100;
  const text = `Hi Lumora, please quote for ${f.n} desks: ${pc.name}${extras.filter(x => f[x.k]).map(x => `, ${x.p.name}`).join('')}. Your website says LKR\u00a0${num(total)}.`;
  return html`<main id="main" class="biz"><header><img src=${shop.src('office')} alt="Hands typing on a white keyboard" fetchpriority="high" width="2200" height="1466"/><div><h1>A whole office, ready on Monday</h1><p>Tell us how many desks. We bring everything, sign people in, move their files and take the boxes away.</p></div></header>
    <div class="bgrid"><section class="bform"><div class="field"><label for="desks">How many desks? <b>${f.n}</b></label><input id="desks" class="slide" type="range" min="2" max="60" value=${f.n} aria-valuetext=${`${f.n} desks`} style=${`--v:${(f.n - 2) / 58}`} onInput=${e => set({ n: +e.target.value })}/><p class="hint" aria-live="polite">${off ? `${off}% off at this size.` : 'Five desks or more get a lower price.'}${next ? ` ${next[1]}% off from ${next[0]} desks.` : ''}</p></div>
        <${Field} label="Which laptop?">${a => html`<select ...${a} onChange=${e => set({ pc: e.target.value })}>${pcs.map(p => html`<option key=${p.id} value=${p.id} selected=${p.id === pc.id}>${p.name}, LKR\u00a0${num(offer(p, s).price)}</option>`)}</select>`}<//>
        ${extras.map(x => html`<label class="each" key=${x.k}><span><b>${x.t}</b><small>${x.p.name}, LKR\u00a0${num(offer(x.p, s).price)}</small></span><${Switch} on=${f[x.k]} label=${x.t} onChange=${v => set({ [x.k]: v })}/></label>`)}</section>
      <section class="bsum" aria-live="polite"><div class="bpics">${[pc, ...extras.filter(x => f[x.k]).map(x => x.p)].map(p => html`<${Photo} key=${p.id} img=${p.img} ar=${shape(p)} w=${300} style=${`--ar:${shape(p)}`}/>`)}</div><p class="big">LKR\u00a0${num(total)}</p><p>${plural(f.n, 'desk')} at LKR\u00a0${num(total / f.n)} each${off ? `, LKR\u00a0${num(full - total)} less than buying one by one` : ''}.${s.settings.vat > 0 ? ' VAT included.' : ''}</p>
        <a class="btn main" href=${shop.whatsapp(text)} target="_blank" rel="noopener"><${Icon} name="whatsapp"/>Send this on WhatsApp</a></section></div></main>`;
}

export const Track = ({ route }) => html`<${TrackPage} shop=${shop} q=${route.q.get('no') || ''}/>`;
export const NotFound = ({ title = 'That page is not here' }) => html`<main id="main" class="co-empty"><h1>${title}</h1><p>Try the search, or start again from the shop.</p><a class="btn main" href="#/shop">See everything</a></main>`;
