/* Catalogue, product, compare, saved, offers, repairs and the small pages. */
import { html, useState, useEffect, useRef, useSub, useEvery, useTitle, Icon, Dialog, Field, Qty, Swipe, Switch, cx, go, toast, attempt, canBuy, tied } from '../shop-core/ui.js';
import { offer, bundleOffer, isLive, freeFor } from '../shop-core/pricing.js';
import { onSale } from '../shop-core/shop.js';
import { filter, sort, count, SORTS, nextDelivery, span, PLANS, instalment } from '../shop-core/catalogue.js';
import { num, plural, lasting } from '../shop-core/format.js';
import { createList, monthly } from '../shop-core/store.js';
import { TrackPage } from '../shop-core/checkout.js';
import { shop, addToCart, toggleSaved, toggleCompare, Price, Rs, Stock, Card, Grid } from './kit.js';

const USES = { study: 'Study', work: 'Work', gaming: 'Gaming', create: 'Creating' };
const seen = createList('shop-demo:arcfield:seen');

/* ---------- catalogue ---------- */
const Band = ({ title, text, img, photo, children }) => html`<header class="band"><div><h1>${title}</h1>${text && html`<p>${text}</p>`}${children}</div>${img && !photo && html`<i class="q"/><img src=${shop.src(img)} alt="" decoding="async"/>`}</header>`;

function Filters({ base, f, set, s }) {
  const top = Math.max(...base.map(p => offer(p, s).price), 10000), steps = 40, val = f.max ? Math.min(steps, Math.ceil(Math.sqrt(f.max / top) * steps)) : steps, price = n => Math.ceil(top * (n / steps) ** 2 / 1000) * 1000;
  const flip = (k, v) => set({ [k]: f[k].includes(v) ? f[k].filter(x => x !== v) : [...f[k], v] });
  const box = (k, v, label, n) => html`<label class="tick" key=${v}><input type="checkbox" checked=${f[k].includes(v)} onChange=${() => flip(k, v)}/><span>${label}</span><small>${n}</small></label>`;
  const brands = count(base, p => p.brand), uses = count(base, p => p.uses);
  return html`<div class="filters"><label class="tick big"><input type="checkbox" checked=${f.stock} onChange=${e => set({ stock: e.target.checked })}/><span>In stock now</span></label><label class="tick big"><input type="checkbox" checked=${f.sale} onChange=${e => set({ sale: e.target.checked })}/><span>On offer</span></label>
    <div class="fg"><label for="max">Up to <b>${val === steps ? 'any price' : `Rs\u00a0${num(price(val))}`}</b></label><input id="max" type="range" min="4" max=${steps} value=${val} aria-valuetext=${val === steps ? 'Any price' : `Rs\u00a0${num(price(val))}`} style=${`--v:${(val - 4) / (steps - 4)}`} onInput=${e => set({ max: +e.target.value >= steps ? 0 : price(+e.target.value) })}/></div>
    ${uses.length > 1 && html`<fieldset class="fg"><legend>Good for</legend>${uses.map(([u, n]) => box('uses', u, USES[u] || u, n))}</fieldset>`}
    ${brands.length > 1 && html`<fieldset class="fg"><legend>Brand</legend>${brands.map(([b, n]) => box('brands', b, b, n))}</fieldset>`}</div>`;
}

export function ShopPage({ route }) {
  const s = useSub(shop.store), [sheet, setSheet] = useState(false), cat = s.categories.find(c => c.id === route.path[1]), q = route.q, list = x => (q.get(x) || '').split(',').filter(Boolean);
  const f = { cat: cat?.id, q: q.get('q') || '', sub: q.get('sub') || '', brands: list('brand'), uses: list('use'), max: +q.get('max') || 0, stock: q.get('stock') === '1', sale: q.get('sale') === '1' }, how = q.get('sort') || 'popular', rows = q.get('view') === 'list';
  const set = patch => { const n = { ...f, sort: how, rows, ...patch }, u = new URLSearchParams(); if (n.q) u.set('q', n.q); if (n.sub) u.set('sub', n.sub); if (n.brands.length) u.set('brand', n.brands.join(',')); if (n.uses.length) u.set('use', n.uses.join(',')); if (n.max) u.set('max', n.max); if (n.stock) u.set('stock', 1); if (n.sale) u.set('sale', 1); if (n.sort !== 'popular') u.set('sort', n.sort); if (n.rows) u.set('view', 'list'); go(`shop${cat ? `/${cat.id}` : ''}${u.size ? `?${u}` : ''}`, { replace: true, stay: true }); };
  const all = onSale(s), base = filter(all, s, { cat: f.cat, sub: f.sub, q: f.q }), out = sort(filter(all, s, f), s, how, !!f.q), subs = cat ? count(all.filter(p => p.cat === cat.id), p => p.sub) : [];
  const title = f.q ? `Results for “${f.q}”` : f.sub || cat?.name || 'Everything we sell'; useTitle(`${title}, Arcfield Computers`);
  const chips = [...f.brands.map(b => [b, { brands: f.brands.filter(x => x !== b) }]), ...f.uses.map(u => [USES[u] || u, { uses: f.uses.filter(x => x !== u) }]), ...(f.max ? [[`Up to Rs\u00a0${num(f.max)}`, { max: 0 }]] : []), ...(f.stock ? [['In stock now', { stock: false }]] : []), ...(f.sale ? [['On offer', { sale: false }]] : [])], clear = { brands: [], uses: [], max: 0, stock: false, sale: false };
  const panel = html`<${Filters} base=${base} f=${f} set=${set} s=${s}/>`;
  const star = f.q || f.sub ? out.find(p => !p.photo) : !cat && [...all].sort((a, b) => b.pop - a.pop).find(p => !p.photo && p.cat === 'desktops');
  return html`<main id="main" class="shop"><${Band} title=${title} img=${star?.img || cat?.img} text=${!cat && !f.q ? 'Every price and stock number here comes straight from the back office.' : ''}>
      ${cat ? subs.length > 1 && html`<${Swipe} class="tabs" role="group" aria-label="Type"><button type="button" aria-pressed=${f.sub ? 'false' : 'true'} onClick=${() => set({ sub: '', ...clear })}>All</button>${subs.map(([x]) => html`<button type="button" key=${x} aria-pressed=${f.sub === x ? 'true' : 'false'} onClick=${() => set({ sub: x, ...clear })}>${x}</button>`)}<//>`
      : html`<${Swipe} as="nav" class="tabs" aria-label="Departments">${s.categories.map(c => html`<a key=${c.id} href=${`#/shop/${c.id}`}>${tied(c.name)}</a>`)}<//>`}<//>
    <div class="cat"><aside class="side" aria-label="Filters">${panel}</aside><section aria-label="Products"><div class="bar"><p aria-live="polite"><b>${plural(out.length, 'product')}</b></p><button type="button" class="btn small fbtn" onClick=${() => setSheet(true)}><${Icon} name="filter" size=${18}/>Filters${chips.length ? ` (${chips.length})` : ''}</button>
        <label class="sortby"><span>Sort by</span><select aria-label="Sort by" value=${how} onChange=${e => set({ sort: e.target.value })}>${Object.entries(SORTS).map(([k, v]) => html`<option key=${k} value=${k} selected=${k === how}>${v}</option>`)}</select></label>
        <div class="views" role="group" aria-label="View"><button type="button" class="iconbtn" aria-label="Grid" aria-pressed=${rows ? 'false' : 'true'} onClick=${() => set({ rows: false })}><${Icon} name="grid"/></button><button type="button" class="iconbtn" aria-label="List" aria-pressed=${rows ? 'true' : 'false'} onClick=${() => set({ rows: true })}><${Icon} name="rows"/></button></div></div>
      ${chips.length > 0 && html`<p class="chips">${chips.map(([t, p]) => html`<button type="button" key=${t} aria-label=${`Remove ${t}`} onClick=${() => set(p)}>${t}<${Icon} name="x" size=${14}/></button>`)}<button type="button" class="textbtn" onClick=${() => set(clear)}>Clear all</button></p>`}
      ${out.length ? html`<div class=${rows ? 'aslist' : ''}><h2 class="sr">Products</h2><${Grid} list=${out} eager=${6}/></div>` : html`<div class="none"><h2>Nothing matches yet</h2><p>${f.q ? 'Try a shorter word, a brand, or a part name such as “SSD”.' : 'Loosen a filter and we will have something.'}</p><button type="button" class="btn main" onClick=${() => f.q ? go('shop') : set(clear)}>${f.q ? 'See everything' : 'Clear the filters'}</button></div>`}</section></div>
    <${Dialog} open=${sheet} onClose=${() => setSheet(false)} class="drawer fsheet" label="Filters"><div class="fs-h"><h2>Filters</h2><button type="button" class="iconbtn" aria-label="Close" autofocus onClick=${() => setSheet(false)}><${Icon} name="x" size=${22}/></button></div><div class="fs-b">${panel}</div><div class="fs-f"><button type="button" class="btn main wide" onClick=${() => setSheet(false)}>Show ${plural(out.length, 'product')}</button></div><//></main>`;
}

/* ---------- product ---------- */
export function ProductPage({ id }) {
  const s = useSub(shop.store), p = s.products[id], [pic, setPic] = useState(0), [n, setN] = useState(1), [plan, setPlan] = useState(2), saved = useSub(shop.wish).includes(id), comparing = useSub(shop.compare).includes(id);
  useEvery(60000); useTitle(p ? `${p.name}, Arcfield Computers` : 'Not found, Arcfield Computers');
  useEffect(() => { setPic(0); setN(1); if (p) seen.set(l => [id, ...l.filter(x => x !== id)].slice(0, 9)); }, [id]);
  if (!p || p.hidden || p.service) return html`<${NotFound} title="We no longer sell this"/>`;
  const o = shop.offer(p), pics = [p.img, ...(p.imgs || [])], photo = p.photo || /^data:/.test(pics[pic]), ok = canBuy(p), go2 = nextDelivery(), cat = s.categories.find(c => c.id === p.cat);
  const sets = s.discounts.filter(d => d.kind === 'bundle' && isLive(d) && d.items.some(i => i.id === id)).map(b => ({ b, o: bundleOffer(b, s) })).filter(x => x.o?.beats);
  const near = onSale(s).filter(x => x.id !== id && x.cat === p.cat && (!p.sub || x.sub === p.sub)), like = (near.length > 2 ? near : onSale(s).filter(x => x.id !== id && x.cat === p.cat)).sort((a, b) => Math.abs(a.price - p.price) - Math.abs(b.price - p.price)).slice(0, 4);
  const past = seen.get().filter(x => x !== id).map(x => s.products[x]).filter(x => x && !x.hidden).slice(0, 6), max = p.toOrder ? 5 : Math.max(1, Math.min(p.stock, 10));
  return html`<main id="main" class="prod"><div class="ptop"><section class=${cx('stand', photo && 'photo')} data-p=${id} aria-label="Photos"><div class="disc"/><img class="big" data-focus-photo style="view-transition-name:product-photo" src=${shop.src(pics[pic])} alt=${p.name} fetchpriority="high" decoding="async"/>
        ${pics.length > 1 && html`<div class="thumbs">${pics.map((x, i) => html`<button type="button" key=${i} aria-label=${`Photo ${i + 1}`} aria-pressed=${i === pic ? 'true' : 'false'} onClick=${() => setPic(i)}><img src=${shop.src(x, '@s')} alt=""/></button>`)}</div>`}</section>
      <section class="info"><nav aria-label="You are here"><a href=${`#/shop/${p.cat}`}>${cat?.name}</a>${p.sub && html`<a href=${`#/shop/${p.cat}?sub=${encodeURIComponent(p.sub)}`}>${p.sub}</a>`}</nav><h1>${tied(p.name)}</h1>${p.line && html`<p class="lead">${tied(p.line)}</p>`}
        <div class="pp"><${Price} p=${p}/>${o.by && html`<span class="flag">${o.by.name}, save Rs\u00a0${num(o.saving)}</span>`}</div>
        <div class="buyrow">${ok && html`<${Qty} value=${Math.min(n, max)} max=${max} onChange=${setN}/>`}<button type="button" class="btn main" disabled=${!ok} onClick=${() => addToCart(p, Math.min(n, max))}>${ok ? 'Add to cart' : 'Sold out'}</button>
          <button type="button" class=${cx('iconbtn like', saved && 'on')} aria-pressed=${saved ? 'true' : 'false'} aria-label="Save for later" onClick=${() => toggleSaved(p)}><${Icon} name=${saved ? 'hearted' : 'heart'} size=${24}/></button></div>
        <ul class="know"><li><${Stock} p=${p}/><span>${p.toOrder ? 'Made for you. We send photos as we go.' : p.stock > 0 ? `${p.stock} in our Colombo stockroom` : 'Ask us when it is back'}</span></li>
          ${ok && !p.toOrder && html`<li><${Icon} name="truck" size=${22}/><span>${go2.left ? html`Order in the next <b>${span(go2.left)}</b> and it reaches Colombo <b>${go2.day}</b>` : html`Order now and it reaches Colombo <b>${go2.day}</b>`}. ${freeFor(o.price, s.settings) ? 'Free delivery.' : ''}</span></li>`}
          <li><${Icon} name="shield" size=${22}/><span>${p.warranty ? `${lasting(p.warranty)} warranty, handled in our own shops` : 'Warranty handled in our own shops'}</span></li>
          ${monthly(o.price, s.settings) && html`<li><${Icon} name="card" size=${22}/><label>Or <b>Rs\u00a0${num(instalment(o.price, PLANS[plan]))}</b> a month for <select aria-label="Number of months" onChange=${e => setPlan(+e.target.value)}>${PLANS.map(([m], i) => html`<option key=${m} value=${i} selected=${i === plan}>${m} months</option>`)}</select>${PLANS[plan][1] ? ` including the bank’s ${PLANS[plan][1]}% charge` : ' with no interest'}</label></li>`}</ul>
        <div class="more"><a class="btn" href=${shop.whatsapp(`Hi Arcfield, is the ${p.name} (Rs\u00a0${num(o.price)}) available?`)} target="_blank" rel="noopener"><${Icon} name="whatsapp"/>Ask on WhatsApp</a><button type="button" class="btn" aria-pressed=${comparing ? 'true' : 'false'} onClick=${() => toggleCompare(p)}><${Icon} name="scales"/>${comparing ? 'In your comparison' : 'Compare'}</button>${p.fit && html`<a class="btn" href=${`#/build?with=${id}`}><${Icon} name="wrench"/>Build a PC around it</a>`}</div></section></div>
    <div class="pmid">${p.desc && html`<section><h2>About it</h2><p>${tied(p.desc)}</p></section>`}<section><h2>Details</h2><dl class="spec">${p.specs.map(([k, v]) => html`<div key=${k}><dt>${k}</dt><dd>${v}</dd></div>`)}<div><dt>Item code</dt><dd>${p.sku}</dd></div></dl></section></div>
    ${sets.length > 0 && html`<section class="sets"><h2>Cheaper as a set</h2><ul>${sets.map(({ b, o }) => html`<li key=${b.id}><div>${o.items.map(i => html`<a key=${i.id} href=${`#/p/${i.id}`} aria-label=${i.p.name}><img class=${i.p.photo ? 'photo' : ''} src=${shop.src(i.p.img, '@s')} alt="" loading="lazy"/></a>`)}</div><h3>${tied(b.name)}</h3><p>${tied(o.items.map(i => i.p.name).join(', '))}</p><div class="row"><span><${Rs} n=${o.price}/><span class="sv">You save Rs\u00a0${num(o.saving)}</span></span><button type="button" class="btn main" onClick=${() => { shop.cart.addAll(b.items.map(x => ({ id: x.id, qty: x.qty }))); toast(`Added the ${b.name}`); }}>Add the set</button></div></li>`)}</ul></section>`}
    ${like.length > 0 && html`<section class="like"><h2>Similar things</h2><${Grid} list=${like}/></section>`}
    ${past.length > 1 && html`<section class="past"><h2>You looked at</h2><ul>${past.map(x => html`<li key=${x.id} data-p=${x.id}><a href=${`#/p/${x.id}`}><img data-morph class=${x.photo ? 'photo' : ''} src=${shop.src(x.img, '@s')} alt="" loading="lazy"/><span>${tied(x.name)}</span></a></li>`)}</ul></section>`}</main>`;
}

/* ---------- compare ---------- */
export function ComparePage() {
  const s = useSub(shop.store), ids = useSub(shop.compare), list = ids.map(i => s.products[i]).filter(p => p && !p.hidden), [diff, setDiff] = useState(false); useTitle('Compare, Arcfield Computers');
  if (list.length < 1) return html`<main id="main"><${Band} title="Compare"/><div class="none"><h2>Nothing to compare yet</h2><p>Tick “Compare” on two or more products and they line up here.</p><a class="btn main" href="#/shop/laptops">Start with laptops</a></div></main>`;
  const keys = [...new Set(list.flatMap(p => p.specs.map(x => x[0])))], val = (p, k) => p.specs.find(x => x[0] === k)?.[1] || '', rows = [['Warranty', list.map(p => p.warranty || '')], ...keys.map(k => [k, list.map(p => val(p, k))])].filter(r => !diff || new Set(r[1]).size > 1), low = Math.min(...list.map(p => shop.offer(p).price));
  return html`<main id="main" class="comp"><${Band} title="Compare"><div class="bandrow"><label class="inline"><${Switch} on=${diff} label="Show only the differences" onChange=${setDiff}/>Show only the differences</label><button type="button" class="textbtn" onClick=${() => { shop.compare.set([]); }}>Clear all</button></div><//>
    <div class="tw" tabindex="0" role="region" aria-label="Comparison table"><table style=${`--n:${list.length}`}><thead><tr><td/>${list.map(p => html`<th key=${p.id} scope="col" data-p=${p.id}><a class=${cx('pic', p.photo && 'photo')} href=${`#/p/${p.id}`} tabindex="-1" aria-hidden="true"><img data-morph src=${shop.src(p.img, '@s')} alt=""/></a><a href=${`#/p/${p.id}`}>${tied(p.name)}</a><button type="button" class="iconbtn" aria-label=${`Remove ${p.name}`} onClick=${() => toggleCompare(p)}><${Icon} name="x" size=${18}/></button></th>`)}</tr></thead>
      <tbody><tr><th scope="row">Price</th>${list.map(p => html`<td key=${p.id}><${Price} p=${p}/>${list.length > 1 && shop.offer(p).price === low && html`<small class="good">Lowest price</small>`}</td>`)}</tr><tr><th scope="row">Stock</th>${list.map(p => html`<td key=${p.id}><${Stock} p=${p}/></td>`)}</tr>${rows.map(([k, v]) => html`<tr key=${k}><th scope="row">${k}</th>${v.map((x, i) => html`<td key=${i}>${x || html`<span class="dim">Not listed</span>`}</td>`)}</tr>`)}
      <tr><td/>${list.map(p => html`<td key=${p.id}><button type="button" class="btn main" disabled=${!canBuy(p)} onClick=${() => addToCart(p)} aria-label=${canBuy(p) ? `Add to cart: ${p.name}` : `Sold out: ${p.name}`}>${canBuy(p) ? 'Add to cart' : 'Sold out'}</button></td>`)}</tr></tbody></table></div></main>`;
}

export function SavedPage() {
  const s = useSub(shop.store), list = useSub(shop.wish).map(i => s.products[i]).filter(p => p && !p.hidden); useTitle('Saved, Arcfield Computers');
  return html`<main id="main"><${Band} title="Saved for later"/>${list.length ? html`<div class="plain"><h2 class="sr">Products</h2><${Grid} list=${list}/></div>` : html`<div class="none"><h2>Nothing saved yet</h2><p>Tap the heart on anything you want to come back to.</p><a class="btn main" href="#/shop">Look around</a></div>`}</main>`;
}
export function OffersPage() {
  const s = useSub(shop.store), list = sort(filter(onSale(s), s, { sale: true }), s, 'save'); useTitle('Offers, Arcfield Computers');
  return html`<main id="main"><${Band} title="Offers today" text=${`${plural(list.length, 'product')} with money off right now. The lower price is already shown.`}/><div class="plain">${list.length ? html`<h2 class="sr">Products</h2><${Grid} list=${list} eager=${6}/>` : html`<div class="none"><h2>No offers right now</h2><p>New ones start most mornings.</p></div>`}</div></main>`;
}
export function CollectionPage({ id }) {
  const s = useSub(shop.store), c = s.collections.find(c => c.id === id); useTitle(`${c?.name || 'Not found'}, Arcfield Computers`);
  if (!c) return html`<${NotFound} title="That collection has ended"/>`;
  const list = c.ids.map(i => s.products[i]).filter(p => p && !p.hidden), d = s.discounts.find(d => d.kind === 'collection' && d.collection === id && isLive(d));
  return html`<main id="main"><${Band} title=${c.name} text=${c.blurb} img=${c.img} photo=${s.products[c.ids.find(i => s.products[i]?.img === c.img)]?.photo}>${d && html`<p class="flag">${d.type === 'percent' ? `${d.value}% off everything here` : `Rs\u00a0${num(d.value)} off each`}</p>`}<//><div class="plain"><h2 class="sr">Products</h2><${Grid} list=${list} eager=${6}/></div></main>`;
}

/* ---------- repairs ---------- */
const JOBS = [['Laptop screen', 'from Rs\u00a018,500', 'Most sizes in stock, done the same day'], ['Laptop battery', 'from Rs\u00a014,000', 'Tested before and after'], ['Slow computer', 'Rs\u00a04,500', 'Clean-up, updates and a health check'], ['Dust and new thermal paste', 'Rs\u00a03,500', 'For loud, hot laptops and PCs'], ['Faster SSD or more memory', 'fitting Rs\u00a01,500', 'Everything on your drive moves across'], ['Data recovery', 'free check', 'You pay only if we get your files back']];
export function RepairsPage() {
  const [f, setF] = useState({ customer: '', phone: '', item: '', fault: '' }), [err, setErr] = useState({}), [done, setDone] = useState(null), form = useRef(); useTitle('Repairs, Arcfield Computers');
  const set = k => e => { setF(x => ({ ...x, [k]: e.target.value })); setErr(x => ({ ...x, [k]: null })); };
  const send = e => { e.preventDefault(); const r = attempt(() => shop.store.act('bookRepair', f), p => { setErr({ [p.field]: p.message }); requestAnimationFrame(() => form.current.querySelector('[aria-invalid]')?.focus()); }); if (r) setDone(r.no); };
  return html`<main id="main" class="repairs"><${Band} title="Repairs" text="Bring it in, or book first and skip the queue. We tell you the price before we start."><a class="btn" href="#/track">Where is my repair?</a><//>
    <div class="rgrid"><section><h2>What it usually costs</h2><ul class="jobs">${JOBS.map(([a, b, c]) => html`<li key=${a}><b>${a}</b><em>${b}</em><span>${c}</span></li>`)}</ul></section>
      <section class="book">${done ? html`<div role="status"><h2>Booked. Your number is ${done}</h2><p>Bring it to either shop and give us that number. You can follow the repair online.</p><a class="btn main" href=${`#/track?no=${done}`}>Follow ${done}</a></div>`
      : html`<h2>Book a repair</h2><form ref=${form} onSubmit=${send} novalidate><${Field} label="What are you bringing?" error=${err.item}>${a => html`<input ...${a} value=${f.item} onInput=${set('item')} placeholder="HP laptop" autocomplete="off"/>`}<//><${Field} label="What is wrong with it?">${a => html`<textarea ...${a} rows="3" value=${f.fault} onInput=${set('fault')}/>`}<//><div class="two"><${Field} label="Name" error=${err.customer}>${a => html`<input ...${a} value=${f.customer} onInput=${set('customer')} autocomplete="name"/>`}<//><${Field} label="Phone" error=${err.phone}>${a => html`<input ...${a} type="tel" value=${f.phone} onInput=${set('phone')} autocomplete="tel"/>`}<//></div><button type="submit" class="btn main wide">Book it in</button></form>`}</section></div></main>`;
}
export const Track = ({ route }) => html`<${TrackPage} shop=${shop} q=${route.q.get('no') || ''}/>`;
export const NotFound = ({ title = 'That page is not here' }) => html`<main id="main" class="co-empty"><h1>${title}</h1><p>Try the search, or start again from the shop.</p><a class="btn main" href="#/shop">See everything</a></main>`;
