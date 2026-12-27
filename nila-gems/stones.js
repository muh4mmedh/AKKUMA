/* Loose stones: the wall of colour, and the page of one stone. */
import { html, useState, useEffect, useRef, useSub, useTitle, useEvery, Icon, Swipe, cx, go, canBuy, tied } from '../shop-core/ui.js';
import { freeFor } from '../shop-core/pricing.js';
import { createList, monthly } from '../shop-core/store.js';
import { nextDelivery, span, PLANS, instalment } from '../shop-core/catalogue.js';
import { num } from '../shop-core/format.js';
import { shop, useRoom, title, told, isCut, stockWords, HUES, Price, Photo, Stone, Heart, StoneTile, stoneOf, stonesOn, long, addToBag, inBag, mine, glide, bus } from './kit.js';

const START = { cut: '', max: 0, sort: 'hue', real: false };
export const view = createList('nila:view', (() => { try { return sessionStorage; } catch { return undefined; } })(), START);
const LIMITS = [0, 50000, 100000, 250000, 1000000], SORTS = [['hue', 'By colour'], ['low', 'Lowest price first'], ['high', 'Highest price first'], ['big', 'Largest first']];
const CUTS = p => p.cut.replace(' dome', '');
const Pick = ({ label, value, options, onChange }) => html`<label class="pk"><span class="sr">${label}</span><select onChange=${e => onChange(e.target.value)}>${options.map(([v, t]) => html`<option key=${v} value=${v} selected=${String(v) === String(value)}>${t}</option>`)}</select><${Icon} name="down" size=${16}/></label>`;

export function StonesPage({ hue = '' }) {
  const s = useSub(shop.store), v = useSub(view), all = stonesOn(s), h = HUES.find(x => x[0] === hue), price = p => shop.offer(p).price;
  useRoom(h ? h[2] : 'moon'); useTitle(`${h ? `${h[1]} stones` : 'Loose stones'}, Nila Gems`);
  const set = x => glide(() => view.set(o => ({ ...o, ...x }))), order = x => HUES.findIndex(y => y[0] === x.hue);
  let list = all.filter(p => (!h || p.hue === hue) && (!v.cut || CUTS(p) === v.cut) && (!v.max || price(p) <= v.max));
  list = [...list].sort({ hue: (a, b) => order(a) - order(b), low: (a, b) => price(a) - price(b), high: (a, b) => price(b) - price(a), big: (a, b) => b.ct - a.ct }[v.sort] || (() => 0)).sort((a, b) => canBuy(b) - canBuy(a));
  const cuts = [...new Set(all.map(CUTS))].filter(Boolean).sort();
  return html`<main id="main" class="stones"><header class="s-h"><h1>${h ? `${h[1]} stones` : 'Loose stones'}</h1><p>${h ? { red: 'Garnet, from wine to near black.', orange: 'Hessonite, topaz and an opal with a fire in it.', yellow: 'Butter, honey and one that is nearly lime.', green: 'Pale greens with a lot of light in them.', blue: 'What the island is known for, and a few cousins.', violet: 'Mostly amethyst, and one spinel that thinks it is.', pink: 'Orchid, rose and the colour of a lotus.', white: 'No colour, or all of them at once.' }[hue] : 'Every stone is photographed on its own, and the photo is of the stone that you get.'}</p></header>
    <${Swipe} as="nav" class="hues" aria-label="Colours"><a href="#/stones" aria-current=${h ? undefined : 'page'}>All ${all.length}</a>${HUES.map(([k, t]) => { const l = all.filter(p => p.hue === k); return l.length > 0 && html`<a key=${k} href=${`#/stones/${k}`} aria-current=${k === hue ? 'page' : undefined}><${Stone} p=${l.reduce((a, b) => b.pop > a.pop ? b : a)} small eager/>${t}</a>`; })}<//>
    <div class="s-f"><${Pick} label="Cut" value=${v.cut} options=${[['', 'Every cut'], ...cuts.map(c => [c, c])]} onChange=${x => set({ cut: x })}/><${Pick} label="Price" value=${v.max} options=${LIMITS.map(n => [n, n ? `Up to LKR\u00a0${num(n)}` : 'Any price'])} onChange=${x => set({ max: +x })}/><${Pick} label="Order" value=${v.sort} options=${SORTS} onChange=${x => set({ sort: x })}/>
      <button type="button" class="btn real" aria-pressed=${v.real ? 'true' : 'false'} onClick=${() => view.set(o => ({ ...o, real: !o.real }))}><${Icon} name="scales" size=${22}/>${v.real ? 'Show them all large' : 'Compare real sizes'}</button></div>
    ${list.length ? html`<h2 class="sr">Stones</h2><ul class=${cx('wall', v.real && 'real')} aria-label=${h ? `${h[1]} stones` : 'Loose stones'}>${list.map((p, i) => html`<${StoneTile} key=${p.id} p=${p} scale eager=${i < 8}/>`)}</ul>${v.real && html`<p class="s-n" role="status">The stones are to scale with each other. To see one at its real size on this screen, <a href="#/size">set your screen first</a>.</p>`}`
      : html`<div class="none"><p>No ${h ? h[1].toLowerCase() : ''} stone matches that today.</p><button type="button" class="btn main" onClick=${() => set({ cut: '', max: 0 })}>Show every cut and price</button></div>`}
    <section class="s-g"><h2>New to this?</h2><p>Five questions will tell you more than any certificate. Ask them here, and ask them everywhere else.</p><a class="btn" href="#/guide">Before you buy a stone</a></section></main>`;
}

/* ---------- a loupe: the photograph is larger than it is shown, so the glass has something to find ---------- */
function Loupe({ p }) {
  const box = useRef(), pic = useRef(), [on, setOn] = useState(false), at = useRef([.5, .5]);
  const put = (x, y) => { const r = pic.current.getBoundingClientRect(), b = box.current.getBoundingClientRect(), fx = Math.min(1, Math.max(0, (x - r.left) / r.width)), fy = Math.min(1, Math.max(0, (y - r.top) / r.height)); at.current = [fx, fy]; const st = box.current.style; st.setProperty('--lx', `${r.left - b.left + fx * r.width}px`); st.setProperty('--ly', `${r.top - b.top + fy * r.height}px`); st.setProperty('--fx', fx); st.setProperty('--fy', fy); st.setProperty('--w', `${r.width}px`); st.setProperty('--h', `${r.height}px`); };
  const step = (dx, dy) => { const r = pic.current.getBoundingClientRect(); put(r.left + (at.current[0] + dx) * r.width, r.top + (at.current[1] + dy) * r.height); };
  useEffect(() => { if (on && pic.current) step(0, 0); }, [on]);
  const move = e => { if (e.pointerType === 'mouse' || on) { if (e.pointerType !== 'mouse' && e.type === 'pointerdown') e.currentTarget.setPointerCapture?.(e.pointerId); put(e.clientX, e.clientY); } };
  const keys = e => { const d = { ArrowLeft: [-.05, 0], ArrowRight: [.05, 0], ArrowUp: [0, -.05], ArrowDown: [0, .05] }[e.key]; if (on && d) { e.preventDefault(); e.stopPropagation(); step(...d); } else if (on && e.key === 'Escape') setOn(false); };
  if (!p.img) return html`<div class="lp"><${Stone} p=${p}/></div>`;
  return html`<div class=${cx('lp', on && 'on', !isCut(p) && 'ph')} ref=${box}><div class="lp-s" onPointerMove=${move} onPointerDown=${move}><img ref=${pic} class="lp-p" style="view-transition-name:product-photo" src=${shop.src(p.img)} alt=${`${title(p)}, ${told(p)}`} fetchpriority="high" decoding="async"/><span class="lens" aria-hidden="true"><img src=${shop.src(p.img)} alt=""/></span></div>
    <button type="button" class="btn small lp-b" aria-pressed=${on ? 'true' : 'false'} onClick=${() => setOn(!on)} onKeyDown=${keys}><${Icon} name="search" size=${20}/>${on ? 'Put the loupe down' : 'Look through a loupe'}</button></div>`;
}

/* ---------- how a stone is protected, in one honest sentence ---------- */
export const wear = p => p.frail ? 'It is hard but it can chip, so give it a rim or wear it as a pendant.' : p.hard >= 8 ? 'Hard enough for every day, in any setting.' : p.hard >= 7 ? 'Fine for every day. A halo or a rim keeps the edges safe.' : 'It is soft, so we would wear it as a pendant or give it a rim.';

export function StonePage({ p: raw }) {
  const p = stoneOf(raw), s = useSub(shop.store), px = useSub(mine).mm, [plan, setPlan] = useState(2), o = shop.offer(p), ok = canBuy(p), next = nextDelivery(), mine1 = inBag(p.id) > 0; useSub(shop.cart); useEvery(60000);
  useRoom(p.room); useTitle(`${p.name}, Nila Gems`);
  const ring = stonesOn(s).sort((a, b) => HUES.findIndex(y => y[0] === a.hue) - HUES.findIndex(y => y[0] === b.hue)), i = ring.findIndex(x => x.id === p.id), side = d => ring[(i + d + ring.length) % ring.length];
  useEffect(() => { const f = e => { if (e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.querySelector('dialog[open]')) return; if (e.key === 'ArrowRight') go(`p/${side(1).id}`); if (e.key === 'ArrowLeft') go(`p/${side(-1).id}`); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [p.id]);
  const near = ring.filter(x => x.id !== p.id && canBuy(x)).map(x => [x, (x.hue === p.hue ? 0 : 4) + Math.abs(Math.log(x.price / p.price))]).sort((a, b) => a[1] - b[1]).slice(0, 4).map(x => x[0]);
  return html`<main id="main" class="gem"><i class="fl"></i><div class="gem-w">
    <div class="gem-1"><nav aria-label="You are here"><a href="#/stones">Loose stones</a><a href=${`#/stones/${p.hue}`}>${HUES.find(x => x[0] === p.hue)?.[1]}</a></nav><h1>${title(p)}</h1></div>
    <div class="gem-l">${p.ct > 0 && html`<p class="gem-c"><b>${p.ct.toFixed(2)}</b> carats</p>`}<p>${tied(p.desc)}</p>${p.sized && html`<p class="gem-r"><span class="rs" style=${`--mm:${long(p)};--a:${(p.mm[0] / p.mm[1]).toFixed(3)};--px:${px || 3.78}px`}><${Stone} p=${p} small eager/></span><span>${px ? 'Its real size on your screen' : 'About its real size'}<a href="#/size">${px ? 'Change that' : 'Make it exact'}</a></span></p>`}</div>
    <${Loupe} key=${p.id} p=${p}/>
    <div class="gem-b"><${Price} p=${p} big/><p class=${cx('stk', !ok && 'out')}>${o.by ? `${o.by.name}. ` : ''}${stockWords(p)}</p>
      <div class="acts">${ok ? html`<a class="btn main" href=${`#/set?stone=${p.id}`}>Have it set</a><button type="button" class="btn" onClick=${() => mine1 && p.single ? bus.cart() : addToBag(p)}>${mine1 && p.single ? 'It is in your bag' : 'Buy it loose'}</button>` : html`<a class="btn main" href=${`#/stones/${p.hue}`}>See others like it</a>`}<${Heart} p=${p} words/><a class="btn" href=${shop.whatsapp(`Hi Nila, may I see the ${p.name} (${shop.money(o.price)}) in daylight?`)} target="_blank" rel="noopener"><${Icon} name="whatsapp" size=${20}/>Ask for a video</a></div>
      ${ok && html`<ul class="know"><li><${Icon} name="truck" size=${22}/><span>${next.left ? html`Order in the next <b>${span(next.left)}</b> and it reaches Colombo <b>${next.day}</b>` : html`It reaches Colombo <b>${next.day}</b>`}, insured${freeFor(o.price, s.settings) ? ' and free' : ''}.</span></li><li><${Icon} name="undo" size=${22}/><span>${p.warranty || '14 days to change your mind'}.</span></li>
        ${monthly(o.price, s.settings) && html`<li><${Icon} name="card" size=${22}/><label>Or <b>LKR\u00a0${num(instalment(o.price, PLANS[plan]))}</b> a month for <select aria-label="Number of months" onChange=${e => setPlan(+e.target.value)}>${PLANS.map(([m], j) => html`<option key=${m} value=${j} selected=${j === plan}>${m} months</option>`)}</select></label></li>`}</ul>`}</div>
    <dl class="gem-f">${p.specs.filter(([k]) => k !== 'Weight').map(([k, x]) => html`<div key=${k}><dt>${k}</dt><dd>${x}</dd></div>`)}<div><dt>Wearing it</dt><dd>${wear(p)}</dd></div></dl>
    <nav class="gem-n" aria-label="Next stones by colour"><a href=${`#/p/${side(-1).id}`} aria-label=${title(side(-1))}><${Icon} name="left" size=${22}/><${Stone} p=${side(-1)} small/><span>${title(side(-1))}</span></a><a href=${`#/p/${side(1).id}`} aria-label=${title(side(1))}><span>${title(side(1))}</span><${Stone} p=${side(1)} small/><${Icon} name="right" size=${22}/></a></nav></div>
    ${p.imgs?.length > 0 && html`<section class="gem-i" aria-label="More photos">${p.imgs.map(x => html`<${Photo} key=${x} img=${x} ar=${1.35} w="(max-width: 700px) 100vw, 34vw" alt=${`${title(p)} from another side`}/>`)}</section>`}
    ${ok && html`<section class="gem-s"><h2>What goes round it?</h2><p>We make the setting for this stone. It takes about three weeks.</p><ul>${Object.values(s.products).filter(x => x.cat === 'settings').map(x => html`<li key=${x.id}><a href=${`#/set?stone=${p.id}&setting=${x.id.slice(4)}`}><${Photo} img=${x.img} ar=${x.ar} w=${300}/><b>${x.short || x.name}</b><span>from ${shop.money(o.price + shop.offer(x).price)}</span></a></li>`)}</ul></section>`}
    <section class="near"><h2>Close to it</h2><ul class="wall four">${near.map(x => html`<${StoneTile} key=${x.id} p=${x}/>`)}</ul></section></main>`;
}
