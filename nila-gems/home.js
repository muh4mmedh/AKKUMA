/* The front page: a hand sets a sapphire down as the dot of the i, and then the page goes through every colour the island gives. */
import { html, useEffect, useRef, useState, useSub, useTitle, calm, canBuy, tied } from '../shop-core/ui.js';
import { isLive } from '../shop-core/pricing.js';
import { shop, enter, title, carats, told, stoneOf, long, Price, Photo, Stone, PieceTile } from './kit.js';
import { Visit, Clip, until } from './pages.js';

/* ---------- the hand. Three photos of one stone in three lights lie on top of each other, and wedges of them show as the light moves. ---------- */
export function Hero() {
  useSub(shop.store); const box = useRef(), p = stoneOf(shop.product('blue-sapphire'));
  useEffect(() => {
    if (calm()) return; const el = box.current; let raf = 0, a = 0;
    const put = v => { a = v; raf ||= requestAnimationFrame(() => { raf = 0; el.style.setProperty('--a', `${a.toFixed(1)}deg`); }); };
    const move = e => { if (e.pointerType !== 'touch') put((e.clientX / innerWidth - .5) * 260 + (e.clientY / innerHeight - .5) * 90); }, roll = () => { if (scrollY < innerHeight) put(scrollY * .55); };
    addEventListener('pointermove', move, { passive: true }); addEventListener('scroll', roll, { passive: true });
    return () => { removeEventListener('pointermove', move); removeEventListener('scroll', roll); cancelAnimationFrame(raf); };
  }, []);
  return html`<section class="hero" data-room="sapphire" ref=${box}>
    <h1><span class="sr">Nila Gems</span><span class="word" aria-hidden="true">N<i>ı<span class="hand"><img src="assets/hand.webp" srcset="assets/hand@s.webp 1000w, assets/hand.webp 2000w" sizes="(min-aspect-ratio: 3/2) 138svh, 122vw" alt="" width="2000" height="1429" fetchpriority="high"/><img class="lb" src="assets/light-b.webp" alt="" width="880" height="912"/><img class="lc" src="assets/light-c.webp" alt="" width="880" height="912"/></span></i>la</span></h1>
    <div class="hero-t"><p>Loose Ceylon stones, and the rings we set them in.</p><div class="acts"><a class="btn main" href="#/stones">Choose a stone</a><a class="btn" href="#/set">Have one set</a></div>
      ${p && !p.hidden && html`<a class="held" href=${`#/p/${p.id}`}><span>In the hand</span><b>${title(p)}, ${carats(p)}</b><span>${canBuy(p) ? shop.money(shop.offer(p).price) : 'Sold'}</span></a>`}</div></section>`;
}

/* ---------- the wheel of colours: scrolling rolls one stone after another through the middle, and each brings its own colour ---------- */
const WHEEL = ['violet-spinel', 'rhodolite', 'pink-sapphire', 'padparadscha', 'garnet-oval', 'hessonite', 'yellow-sapphire', 'mint-tourmaline', 'aquamarine'];
const hold = f => { const t = Math.min(1, Math.max(0, (f - .22) / .56)); return t * t * (3 - 2 * t); };      // a stone rests in the middle before the next one comes
export function Wheel() {
  const s = useSub(shop.store), list = WHEEL.map(id => s.products[id]).filter(p => p && !p.hidden).map(stoneOf), box = useRef(), [i, setI] = useState(0), still = calm() || list.length < 3, p = list[Math.min(i, list.length - 1)];
  useEffect(() => {
    if (still) return; const el = box.current, gems = [...el.querySelectorAll('.wh-s > li')], ink = gems.map(g => { const c = getComputedStyle(g); return [c.getPropertyValue('--g'), c.getPropertyValue('--i')]; }); let raf = 0, was = -1;
    const draw = () => {
      raf = 0; const r = el.getBoundingClientRect(), H = r.height - innerHeight; if (r.top > innerHeight || r.bottom < 0) return;
      const t = Math.min(1, Math.max(0, -r.top / H)) * (gems.length - 1), k = Math.min(gems.length - 2, Math.floor(t)), f = hold(t - k), at = k + f, n = Math.round(at);
      gems.forEach((g, j) => { const d = j - at, off = Math.abs(d) > 2.2; g.style.visibility = off ? 'hidden' : ''; if (!off) { g.style.setProperty('--d', d.toFixed(4)); g.style.setProperty('--n', Math.min(1, Math.abs(d)).toFixed(4)); } });
      el.style.setProperty('--g', `color-mix(in oklab, ${ink[k][0]}, ${ink[k + 1][0]} ${(f * 100).toFixed(1)}%)`); el.style.setProperty('--i', ink[n][1]);
      if (n !== was) { was = n; setI(n); el.dataset.now = gems[n].dataset.room; dispatchEvent(new Event('bands')); }
    };
    const go = () => { raf ||= requestAnimationFrame(draw); }; draw();
    addEventListener('scroll', go, { passive: true }); addEventListener('resize', go);
    return () => { removeEventListener('scroll', go); removeEventListener('resize', go); cancelAnimationFrame(raf); };
  }, [still, list.length]);
  const jump = j => { const el = box.current, r = el.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + (r.height - innerHeight) * j / (list.length - 1), behavior: 'smooth' }); };
  if (!list.length) return null;
  if (still) return html`<section class="wh calm"><h2 class="sr">Stones by colour</h2><ul class="wh-l">${list.map(x => html`<li key=${x.id} data-room=${x.room} data-p=${x.id}><a href=${`#/p/${x.id}`}><${Stone} p=${x}/><b>${title(x)}</b><span>${carats(x)}</span><${Price} p=${x}/></a></li>`)}</ul></section>`;
  return html`<section class="wh" ref=${box} data-room=${list[0].room} style=${`--n-s:${list.length}`}><div class="wh-v"><h2 class="sr">Stones by colour</h2>
    <ul class="wh-s">${list.map((x, j) => html`<li key=${x.id} data-room=${x.room} data-p=${x.id} style=${`--d:${j};--n:${Math.min(1, j)};--big:${x.mm[0] / x.mm[1] > 1.6 ? 1.12 : 1}`}><a href=${`#/p/${x.id}`} tabindex=${j === i ? undefined : -1} aria-label=${`${title(x)}, ${carats(x)}`}><${Stone} p=${x} eager=${j < 2} data-morph/></a></li>`)}</ul>
    <div class="wh-t" aria-live="polite"><div key=${p.id} class="wh-n"><h3>${title(p)}</h3><p>${[told(p), p.heat === 'None' ? 'Never treated' : p.heat, p.from && `Found near ${p.from}`].filter(Boolean).join('. ')}.</p></div></div>
    <div class="wh-b"><${Price} p=${p}/><a class="btn main" href=${`#/p/${p.id}`}>See this stone</a></div>
    <ol class="wh-r" aria-label="Go to a colour">${list.map((x, j) => html`<li key=${x.id}><button type="button" aria-label=${title(x)} aria-current=${j === i ? 'true' : undefined} onClick=${() => jump(j)}><${Stone} p=${x} small eager=${j < 9}/></button></li>`)}</ol></div></section>`;
}

/* The bar at the top takes the colour of whatever is under it. */
export function useBands() {
  useEffect(() => {
    let raf = 0; const look = () => { raf = 0; const b = document.querySelector('.top').getBoundingClientRect(), y = b.top + b.height / 2, el = [...document.querySelectorAll('main > [data-room]')].find(x => { const r = x.getBoundingClientRect(); return r.top <= y && r.bottom > y; }); if (!el) return; enter(el.dataset.now || el.dataset.room);
      const r = el.getBoundingClientRect(); document.documentElement.toggleAttribute('data-clear', el.matches('.hero') ? r.top > -r.height * .16 : el.matches('.wh') && !el.matches('.calm') && r.bottom >= innerHeight - 1); };
    const go = () => { raf ||= requestAnimationFrame(look); }; look();
    addEventListener('scroll', go, { passive: true }); addEventListener('bands', go); addEventListener('resize', go);
    return () => { removeEventListener('scroll', go); removeEventListener('bands', go); removeEventListener('resize', go); cancelAnimationFrame(raf); document.documentElement.removeAttribute('data-clear'); };
  }, []);
}

/* ---------- the same stone, set: it leaves the wheel loose and lies here in its box ---------- */
function Set() {
  const p = useSub(shop.store).products.aquamarine;
  return html`<section class="setb" data-room="sea"><div class="setb-p"><${Photo} img="boxed" ar=${1.505} w="(max-width: 1000px) 100vw, 66vw"/>${p && !p.hidden && html`<${Stone} p=${p} class="setb-g"/>`}</div>
    <div class="setb-t"><h2>Loose today, in its box three weeks from now</h2><p>Pick a stone, what goes round it and the metal. You see the drawing first, and you can follow the ring while it is on the bench.</p><div class="acts"><a class="btn main" href=${`#/set${p && canBuy(p) ? '?stone=aquamarine&setting=halo' : ''}`}>Have one set</a><a class="btn" href="#/size">Find a ring size</a></div></div></section>`;
}

/* ---------- finished pieces ---------- */
const READY = ['garnet-ring', 'halo-ring', 'green-drops', 'moonstone-ring', 'deco-drops', 'emerald-pendant', 'full-moon', 'araliya-ring', 'night-sky-ring', 'sapphire-set'];
function Ready() {
  const s = useSub(shop.store), list = READY.map(i => s.products[i]).filter(p => p && !p.hidden && canBuy(p));
  return html`<section class="shelf" data-room="night"><header><h2>Ready to wear</h2><a class="btn" href="#/shop">All the jewellery</a></header><ul class="rw">${list.map((p, i) => html`<${PieceTile} key=${p.id} p=${p} w=${i % 5 < 2 ? '(max-width: 620px) 96vw, 50vw' : '(max-width: 620px) 48vw, 33vw'} on="night"/>`)}</ul></section>`;
}

/* ---------- the birthstone of the month, to scale with each other ---------- */
function Month() {
  const s = useSub(shop.store), c = s.collections.find(x => x.id === 'garnet-month'), d = c && s.discounts.find(x => x.kind === 'collection' && x.collection === c.id && isLive(x)); if (!c || c.hidden) return null;
  const list = c.ids.map(i => s.products[i]).filter(p => p && !p.hidden && p.cat === 'stones' && canBuy(p)).map(stoneOf).slice(0, 5).sort((a, b) => long(a) - long(b)), up = list.length > 1 ? long(list.at(-1)) - long(list.at(-2)) : 0; if (!list.length) return null;   // the tallest stands on the right, beside the words
  return html`<section class="month" data-room="garnet"><div class="mo-t"><h2>${tied(c.name)}</h2><p>${d ? `${d.type === 'percent' ? `${d.value}% off` : `${shop.money(d.value)} off`} every garnet we have, loose or set${d.to ? `, until ${until(d)}` : ''}.` : c.blurb}</p><a class="btn main" href=${`#/c/${c.id}`}>See the garnets</a></div>
    <ul style=${`--up:${up}`}>${list.map(p => html`<li key=${p.id} data-p=${p.id} style=${`--mm:${long(p)}`}><a href=${`#/p/${p.id}`}><span><${Stone} p=${p} data-morph/></span><b>${title(p)}</b><small>${carats(p)}</small><${Price} p=${p}/></a></li>`)}</ul></section>`;
}

/* ---------- from the field to the ring: photographs stacked edge to edge, like a cut through the ground ---------- */
const LAYERS = [
  ['field', .852, 'It starts under a rice field', 'Around Ratnapura the stones lie in old river beds, a few metres under the paddy. The pit is dug by hand, and when it is empty it is filled and the field is planted again.'],
  ['gravel', 1.777, 'Then there is the gravel', 'It is called illam. Baskets of it are turned in water until only the heaviest stones are left at the bottom. On most days that is where the story ends.'],
  ['on-stick', .827, 'The cutter looks for the colour', 'Cutting can take away half of a stone’s weight. Ours gives up weight before colour, one flat side at a time.'],
  ['wheel', 1.777, 'And the last wheel is soft', 'By now the claws are closed and the stone sits still. A cotton wheel takes off the tool marks, and the ring goes into its box.'],
];
function Ground() {
  return html`<section class="ground" data-room="leaf"><h2 class="sr">From the field to the ring</h2>${LAYERS.map(([img, ar, h, t]) => html`<div class="lay" key=${img} style=${`--ar:${ar}`}><div class="lay-p">${img === 'wheel' ? html`<${Clip} src="assets/wheel.mp4" poster="assets/wheel.webp" w=${1280} h=${720} label="A ring held against a polishing wheel"/>` : html`<${Photo} img=${img} ar=${ar} w="(max-width: 900px) 100vw, 56vw"/>`}</div><div class="lay-t"><h3>${h}</h3><p>${t}</p></div></div>`)}</section>`;
}

/* ---------- old jewellery ---------- */
const Old = () => html`<section class="old" data-room="honey"><${Photo} img="antique-row" ar=${2.267} w="100vw"/><div><h2>Your grandmother’s ring is welcome here</h2><p>We tighten the claws of any ring while you wait, free, wherever it was bought. Resizing, cleaning and lost stones take a day or two.</p><div class="acts"><a class="btn main" href="#/workshop">Prices and booking</a><a class="btn" href="#/track">Follow a job</a></div></div></section>`;

export function Home() {
  useSub(shop.store); useTitle('Nila Gems, loose Ceylon stones and jewellery'); useBands();
  return html`<main id="main" class="home"><${Hero}/><${Wheel}/><${Set}/><${Ready}/><${Month}/><${Ground}/><${Old}/><${Visit}/></main>`;
}
