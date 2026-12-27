/* The front page: the headline over a real fan, then the price list, the PC builder, combos and repairs. */
import { html, useState, useEffect, useRef, useSub, useEvery, useTitle, Icon, cx, calm, tied } from '../shop-core/ui.js';
import { onSale } from '../shop-core/shop.js';
import { monthly, waysOf } from '../shop-core/store.js';
import { openState, hoursLines, longDate, num } from '../shop-core/format.js';
import { shop, view, look, Copy, Fig } from './kit.js';
import { PriceList, SearchBox, Coupon, combos } from './list.js';
import { PRESETS, presetPrice } from './builder.js';

/* A real fan. Printed in black and white, its grille turns into the dots of a photocopy. */
function Fan() {
  const film = useRef(), [still, setStill] = useState(() => calm() || !!navigator.connection?.saveData), now = useEvery(60000);
  useEffect(() => { const v = film.current; v.muted = true; still ? v.pause() : v.play().catch(() => setStill(true)); }, [still]);
  useEffect(() => { const v = film.current, o = new IntersectionObserver(([e]) => { if (still) return; e.isIntersecting ? v.play().catch(() => {}) : v.pause(); }); o.observe(v); return () => o.disconnect(); }, [still]);
  return html`<div class="fan"><div class="disc"><video ref=${film} src="assets/fan.mp4" poster="assets/fan.webp" loop playsinline preload="auto" tabindex="-1" aria-hidden="true"/><p class="echo" aria-hidden="true">Every part,<br/>every price</p></div>
    <div class="hub"><p>${longDate(now).replace(/^(\S+) (.+) \d+$/, '$1')}<br/>${longDate(now).replace(/^(\S+) (.+) \d+$/, '$2').replace(' ', '\u00a0')}</p><small>Today’s prices</small><button type="button" aria-label=${still ? 'Spin the fan' : 'Stop the fan'} onClick=${() => setStill(x => !x)}><i class=${still ? 'go' : ''}/></button></div></div>`;
}

function Hero() {
  const s = useSub(shop.store), n = onSale(s).length;
  return html`<section class="hero"><${Fan}/><h1>Every part, <br/>every price</h1><p class="h-p">${n} lines on one list, with today’s stock. Pay online, or send us your list on WhatsApp.</p><${SearchBox} big/>
    <p class="h-try"><span>Or try</span>${['used under 50,000', 'DDR5', 'wireless mouse'].map(q => html`<button type="button" class="textbtn" key=${q} onClick=${() => { look({ q }); requestAnimationFrame(() => document.getElementById('list')?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' })); }}>${q}</button>`)}</p></section>`;
}

function Build() {
  const s = useSub(shop.store);
  return html`<section class="bpart"><div class="bp-t"><h2>Pick the parts. We check that they fit.</h2><p>Sockets, memory type, cooling and power are checked as you choose, so nothing comes back in the box.</p>
      <ul>${PRESETS.map(x => html`<li key=${x.id}><a href=${`#/build?start=${x.id}`}><b>${tied(x.name)}</b><span>${x.text}</span><em><${Fig} n=${presetPrice(s, x)}/></em></a></li>`)}</ul><a class="btn main" href="#/build">Open the PC builder</a></div>
    <div class="bp-p"><img class="copy" src="assets/hands.webp" srcset="assets/hands@s.webp 900w, assets/hands.webp 1700w" sizes="(max-width: 900px) 100vw, 50vw" alt="A hand lowering a Ryzen processor into its socket" width="1700" height="1134" loading="lazy" decoding="async"/></div></section>`;
}

function Combos() {
  const s = useSub(shop.store), l = combos(s).slice(0, 4);
  return l.length > 0 && html`<section class="combos"><header><h2>Combos</h2><p>Things that belong together, cheaper together.</p></header><ul>${l.map(b => html`<${Coupon} key=${b.id} b=${b}/>`)}</ul></section>`;
}

export const JOBS = [['Clean out dust, new thermal paste', '3,500', 'Same day'], ['Fit a part you bought here', 'Free', 'While you wait'], ['Windows reinstall, files kept', '5,500', '1 day'], ['Laptop screen', 'from 18,500', '1 to 3 days'], ['No power or no picture', 'from 4,500', 'Checked first, then a price'], ['Lost files', 'Free check', 'You pay only if we get them back']];
const Bench = () => html`<section class="bench"><div class="bn-p"><img class="copy" src="assets/bench.webp" srcset="assets/bench@s.webp 900w, assets/bench.webp 1700w" sizes="(max-width: 900px) 100vw, 45vw" alt="A technician repairing a desktop PC at a crowded bench" width="1700" height="1275" loading="lazy" decoding="async"/></div>
  <div class="bn-t"><h2>We fix them too</h2><table class="jobs" aria-label="Repair prices"><tbody>${JOBS.map(([a, b, c]) => html`<tr key=${a}><th scope="row">${a}<small>${c}</small></th><td>${b}</td></tr>`)}</tbody></table><p class="acts"><a class="btn main" href="#/repairs">Book a repair</a><a class="btn" href="#/track">Where is my repair?</a></p></div></section>`;

const faq = st => [['Are the parts genuine?', 'Yes. New parts come sealed with the maker’s warranty, and we handle any claim at our counter.'], ['What does “used” mean here?', 'We open it, clean it and run it at full load for 24 hours. You get the test photos and a written warranty.'], monthly(30000, st) && ['Can I pay in parts?', 'Yes, from LKR\u00a030,000. Most bank cards spread it over 3 to 24 months, and up to 6 months costs nothing extra.'],
  ['How long does delivery take?', `One day in Colombo and Gampaha, up to three elsewhere.${waysOf(st).includes('cod') ? ` Cash on delivery works for orders up to LKR\u00a0${num(st.codLimit)}.` : ''}`]].filter(Boolean);
const Ask = () => html`<section class="ask"><h2>Good to know</h2><dl>${faq(useSub(shop.store).settings).map(([q, a]) => html`<div key=${q}><dt>${q}</dt><dd>${a}</dd></div>`)}</dl></section>`;

export function Visit({ full = false }) {
  const x = shop.cfg.stores[0], o = openState(x.hours), H = full ? 'h1' : 'h2';
  return html`<section class=${cx('visit', full && 'full')}><div class="vs-p"><img class="copy" src="assets/colombo.webp" srcset="assets/colombo@s.webp 900w, assets/colombo.webp 1700w" sizes="100vw" alt="Colombo’s towers at night across the lake" width="1700" height="1133" loading=${full ? 'eager' : 'lazy'} decoding="async"/></div>
    <div class="vs-t"><${H}>Come to the counter<//><p class="vs-a">${x.address}, ${x.name}</p><p class="vs-o"><b>${o.text}</b></p><dl>${hoursLines(x.hours).map(([d, t]) => html`<div key=${d}><dt>${d}</dt><dd>${t}</dd></div>`)}<div><dt>Phone</dt><dd><a href=${`tel:${x.phone.replace(/\s/g, '')}`}>${x.phone}</a></dd></div></dl><a class="btn main" href=${shop.whatsapp('Hi Orbyte, I have a question.')} target="_blank" rel="noopener"><${Icon} name="whatsapp" size=${20}/>Message us</a></div></section>`;
}

export function Home() {
  useTitle('Orbyte Computers, every part and every price');
  return html`<main id="main" class="home"><${Hero}/><${PriceList}/><${Build}/><${Combos}/><${Bench}/><${Ask}/><${Visit}/></main>`;
}
