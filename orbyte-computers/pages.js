/* Departments, product, combos, repairs and the small pages. */
import { html, useState, useEffect, useRef, useSub, useMedia, useEvery, useTitle, Icon, Field, Qty, Swipe, cx, toast, attempt, canBuy, tied } from '../shop-core/ui.js';
import { isLive, offer, freeFor } from '../shop-core/pricing.js';
import { onSale } from '../shop-core/shop.js';
import { monthly } from '../shop-core/store.js';
import { nextDelivery, span, PLANS, instalment } from '../shop-core/catalogue.js';
import { num, plural, lasting } from '../shop-core/format.js';
import { TrackPage } from '../shop-core/checkout.js';
import { shop, addToCart, active, view, look, find, partners, Price, Rows, Copy } from './kit.js';
import { PriceList, Peek, Coupon, combos } from './list.js';
import { JOBS } from './home.js';

/* ---------- one department, or the whole list ---------- */
export function ShopPage({ cat }) {
  const s = useSub(shop.store), v = useSub(view), wide = useMedia('(min-width: 1180px)'), c = s.categories.find(x => x.id === cat);
  useTitle(`${c?.name || 'Price list'}, Orbyte Computers`);
  if (!c) return html`<main id="main" class="shop"><${PriceList} lead=${false}/></main>`;
  const all = onSale(s).filter(p => p.cat === c.id), list = find(s, { ...v, q: '' }, all), used = all.filter(p => p.sub === 'Used').length;
  return html`<main id="main" class="shop"><section class="list solo"><header class="l-h"><div><h1>${tied(c.name)}</h1><p class="l-d">${plural(all.length, 'line')}${used ? `, ${used} of them used and tested` : ''}</p></div><${Swipe} as="nav" class="other" aria-label="Departments">${s.categories.map(x => html`<a key=${x.id} href=${`#/shop/${x.id}`} aria-current=${x.id === c.id ? 'page' : undefined}>${x.short || x.name}</a>`)}<//></header>
    <div class="l-t"><div class="tools-l">${used > 0 && used < all.length && html`<div class="seg" role="group" aria-label="Condition">${[['', 'All'], ['New', 'New'], ['Used', 'Used']].map(([k, t]) => html`<button type="button" key=${t} aria-pressed=${v.sub === k ? 'true' : 'false'} onClick=${() => look({ sub: k })}>${t}</button>`)}</div>`}
      <label class="tick"><input type="checkbox" checked=${v.stock} onChange=${e => look({ stock: e.target.checked })}/>In stock</label><label class="tick"><input type="checkbox" checked=${v.sale} onChange=${e => look({ sale: e.target.checked })}/>On offer</label>
      <label class="pick-s"><span class="sr">Order</span><select onChange=${e => look({ sort: e.target.value })}>${[['popular', 'Best sellers first'], ['low', 'Cheapest first'], ['high', 'Dearest first']].map(([k, t]) => html`<option key=${k} value=${k} selected=${v.sort === k}>${t}</option>`)}</select><${Icon} name="down" size=${16}/></label></div></div>
    ${list.length ? html`<h2 class="sr">Parts</h2><div class="l-g"><div class="depts"><${Rows} list=${list} label=${c.name} eager/></div>${wide && html`<${Peek} first=${list[0].id}/>`}</div>` : html`<div class="none"><p>Nothing here matches those settings.</p><button type="button" class="btn main" onClick=${() => look({ sub: '', stock: false, sale: false })}>Show them all</button></div>`}</section></main>`;
}

/* ---------- product ---------- */
export function ProductPage({ id }) {
  const s = useSub(shop.store), p = s.products[id], [n, setN] = useState(1), [plan, setPlan] = useState(2);
  useEvery(60000); useTitle(p ? `${p.name}, Orbyte Computers` : 'Not found, Orbyte Computers');
  if (!p || p.hidden || p.service) return html`<${NotFound} title="We no longer sell this"/>`;
  const o = shop.offer(p), ok = canBuy(p), next = nextDelivery(), c = s.categories.find(x => x.id === p.cat), max = p.toOrder ? 5 : Math.max(1, Math.min(p.stock, 10));
  const sets = combos(s).filter(b => b.items.some(i => i.id === id)), mates = partners(p, s), near = onSale(s).filter(x => x.id !== id && x.cat === p.cat).sort((a, b) => Math.abs(a.price - p.price) - Math.abs(b.price - p.price)).slice(0, 4);
  return html`<main id="main" class="prod"><div class="ptop"><figure class="shot" data-p=${id}><img style="view-transition-name:product-photo" src=${shop.src(p.img)} alt=${p.name} width="1200" height="900" fetchpriority="high" decoding="async"/></figure>
      <section class="info"><nav aria-label="You are here"><a href="#/shop">Price list</a><a href=${`#/shop/${p.cat}`}>${c?.name}</a></nav><h1>${tied(p.name)}</h1>${p.line && html`<p class="lead">${tied(p.line)}</p>`}
        <div class="pp"><${Price} p=${p} big/>${o.by && html`<span class="flag">${o.by.name}, ${num(o.saving)} off</span>`}</div>
        <div class="buyrow">${ok && html`<${Qty} value=${Math.min(n, max)} max=${max} onChange=${setN}/>`}<button type="button" class="btn main" disabled=${!ok} onClick=${() => addToCart(p, Math.min(n, max))}>${ok ? 'Add to cart' : 'Sold out'}</button>
          <a class="btn" href=${shop.whatsapp(`Hi Orbyte, is the ${p.name} (LKR\u00a0${num(o.price)}) available?`)} target="_blank" rel="noopener"><${Icon} name="whatsapp" size=${22}/>Ask about it</a></div>
        <ul class="know"><li><${Icon} name="box" size=${22}/><span>${p.toOrder && p.stock <= 0 ? 'Made for you in 3 to 5 days' : p.stock > 0 ? html`<b>${p.stock}</b> in stock at the counter` : 'Sold out. Ask us when more arrive.'}</span></li>
          ${ok && html`<li><${Icon} name="truck" size=${22}/><span>${p.toOrder ? 'Delivered once it passes a 24-hour test.' : next.left ? html`Order in the next <b>${span(next.left)}</b> and Colombo gets it <b>${next.day}</b>.` : html`Order now and Colombo gets it <b>${next.day}</b>.`} ${freeFor(o.price, s.settings) ? 'Free delivery.' : ''}</span></li>`}
          <li><${Icon} name="shield" size=${22}/><span>${!p.warranty || p.warranty === 'None' ? 'No warranty on this one' : `${lasting(p.warranty)} warranty, claimed at our counter`}</span></li>
          ${monthly(o.price, s.settings) && html`<li><${Icon} name="card" size=${22}/><label>Or <b>LKR\u00a0${num(instalment(o.price, PLANS[plan]))}</b> a month for <select aria-label="Number of months" onChange=${e => setPlan(+e.target.value)}>${PLANS.map(([m], i) => html`<option key=${m} value=${i} selected=${i === plan}>${m} months</option>`)}</select>${PLANS[plan][1] ? ` with the bank’s ${PLANS[plan][1]}% charge` : ' with no charge'}</label></li>`}</ul></section></div>
    <div class="pmid">${(p.desc || p.fit) && html`<section>${p.desc && html`<h2>What we think</h2><p>${tied(p.desc)}</p>`}${p.fit && html`<a class="btn" href=${`#/build?with=${id}`}><${Icon} name="wrench" size=${20}/>Build a PC around it</a>`}</section>`}<section><h2>Spec sheet</h2><dl class="spec">${(p.specs || []).map(([k, v]) => html`<div key=${k}><dt>${k}</dt><dd>${v}</dd></div>`)}<div><dt>Condition</dt><dd>${p.sub === 'Used' ? 'Used, tested' : 'New'}</dd></div><div><dt>Item code</dt><dd>${p.sku}</dd></div></dl></section></div>
    ${sets.length > 0 && html`<section class="combos"><header><h2>Cheaper in a combo</h2></header><ul>${sets.map(b => html`<${Coupon} key=${b.id} b=${b}/>`)}</ul></section>`}
    ${mates.map(([t, l]) => html`<section class="more" key=${t}><h2>${t}</h2><${Rows} list=${l} label=${t}/></section>`)}
    ${near.length > 0 && html`<section class="more"><h2>Close to it in price</h2><${Rows} list=${near} label="Close in price"/></section>`}</main>`;
}

/* ---------- combos and price drops ---------- */
export function OffersPage() {
  const s = useSub(shop.store), sale = onSale(s).filter(p => offer(p, s).saving > 0).sort((a, b) => offer(b, s).saving - offer(a, s).saving); useTitle('Combos and price drops, Orbyte Computers');
  return html`<main id="main" class="offers"><header class="l-h"><div><h1>Combos and price drops</h1><p class="l-d">Every lower price here is already on the list.</p></div></header>
    <section class="combos"><h2 class="sr">Combos</h2><ul>${combos(s).map(b => html`<${Coupon} key=${b.id} b=${b}/>`)}</ul></section>
    ${sale.length > 0 && html`<section class="more"><h2>Price drops</h2><${Rows} list=${sale} label="Price drops"/></section>`}
    <section class="picks-c"><h2>Lists we made for you</h2><ul>${s.collections.map(c => html`<li key=${c.id}><a href=${`#/c/${c.id}`}><${Copy} img=${c.img} w=${1200}/><b>${tied(c.name)}</b><span>${c.blurb}</span></a></li>`)}</ul></section></main>`;
}
export function CollectionPage({ id }) {
  const s = useSub(shop.store), c = s.collections.find(x => x.id === id), wide = useMedia('(min-width: 1180px)'); useTitle(`${c?.name || 'Not found'}, Orbyte Computers`);
  if (!c) return html`<${NotFound} title="That list has ended"/>`;
  const list = c.ids.map(i => s.products[i]).filter(p => p && !p.hidden), d = s.discounts.find(x => x.kind === 'collection' && x.collection === id && isLive(x));
  return html`<main id="main" class="shop"><section class="list solo"><header class="l-h"><div><h1>${tied(c.name)}</h1><p class="l-d">${c.blurb}</p></div>${d && html`<p class="flag">${d.type === 'percent' ? `${d.value}% off everything here` : `LKR\u00a0${num(d.value)} off each`}</p>`}</header><h2 class="sr">Parts</h2><div class="l-g"><div class="depts"><${Rows} list=${list} label=${c.name} eager/></div>${wide && list[0] && html`<${Peek} first=${list[0].id}/>`}</div></section></main>`;
}

/* ---------- repairs ---------- */
export function RepairsPage() {
  const [f, setF] = useState({ customer: '', phone: '', item: '', fault: '' }), [err, setErr] = useState({}), [done, setDone] = useState(null), form = useRef(); useTitle('Repairs, Orbyte Computers');
  const set = k => e => { setF(x => ({ ...x, [k]: e.target.value })); setErr(x => ({ ...x, [k]: null })); };
  const send = e => { e.preventDefault(); const r = attempt(() => shop.store.act('bookRepair', f), p => { setErr({ [p.field]: p.message }); requestAnimationFrame(() => form.current.querySelector('[aria-invalid]')?.focus()); }); if (r) setDone(r.no); };
  return html`<main id="main" class="repairs"><header class="rp-h"><img class="copy" src="assets/bench.webp" alt="" width="1700" height="1275" fetchpriority="high"/><div><h1>Repairs</h1><p>We look first and tell you the price before we touch anything.</p><a class="btn main" href="#/track">Where is my repair?</a></div></header>
    <div class="rgrid"><section><h2>What it costs</h2><table class="jobs" aria-label="Repair prices"><tbody>${JOBS.map(([a, b, c]) => html`<tr key=${a}><th scope="row">${a}<small>${c}</small></th><td>${b}</td></tr>`)}</tbody></table></section>
      <section class="book">${done ? html`<div role="status"><h2>Booked. Your number is ${done}</h2><p>Bring it to the counter and give us that number. You can follow the repair online.</p><a class="btn main" href=${`#/track?no=${done}`}>Follow ${done}</a></div>`
      : html`<h2>Book it in</h2><form ref=${form} onSubmit=${send} novalidate><${Field} label="What are you bringing?" error=${err.item}>${a => html`<input ...${a} value=${f.item} onInput=${set('item')} placeholder="Gaming PC" autocomplete="off"/>`}<//><${Field} label="What is wrong with it?">${a => html`<textarea ...${a} rows="3" value=${f.fault} onInput=${set('fault')}/>`}<//><div class="two"><${Field} label="Name" error=${err.customer}>${a => html`<input ...${a} value=${f.customer} onInput=${set('customer')} autocomplete="name"/>`}<//><${Field} label="Phone" error=${err.phone}>${a => html`<input ...${a} type="tel" value=${f.phone} onInput=${set('phone')} autocomplete="tel"/>`}<//></div><button type="submit" class="btn main wide">Book the repair</button></form>`}</section></div></main>`;
}
export const Track = ({ route }) => html`<${TrackPage} shop=${shop} q=${route.q.get('no') || ''}/>`;
export const NotFound = ({ title = 'That page is not here' }) => html`<main id="main" class="co-empty"><h1>${title}</h1><p>Everything we sell is on the price list.</p><a class="btn main" href="#/shop">Open the price list</a></main>`;
