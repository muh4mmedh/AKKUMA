/* Have it set: a stone, what goes round it, the metal and the size. The picture is the stone itself beside a ring we made that way. */
import { html, useSub, useTitle, Icon, Swipe, cx, go, canBuy, toast, tied } from '../shop-core/ui.js';
import { shop, bus, useRoom, title, told, isCut, Photo, Stone, SIZES, mine, sizeNote, inBag, stonesOn, glide } from './kit.js';
import { METALS, holds, called } from './data.js';
import { wear } from './stones.js';


export function SetPage({ route }) {
  const s = useSub(shop.store), me = useSub(mine), stones = stonesOn(s).filter(canBuy), kinds = Object.values(s.products).filter(p => p.cat === 'settings'), q = route.q; useSub(shop.cart);
  const p = stones.find(x => x.id === q.get('stone')) || stones.find(x => x.id === 'blue-zircon') || stones[0], x = kinds.find(k => k.id === `set-${q.get('setting')}`) || (p && kinds.find(k => holds(p, k) && k.id === 'set-halo')) || kinds.find(k => p && holds(p, k)) || kinds[0], metal = METALS.find(m => m[0] === q.get('metal')) || METALS[1], size = q.get('size') ?? me.size ?? '';
  useRoom(p?.room); useTitle('Have a stone set, Nila Gems');
  if (!p || !x) return html`<main id="main" class="co-empty"><h1>Every stone is sold today</h1><p>New ones are cut each week.</p><a class="btn main" href="#/shop">See finished jewellery</a></main>`;
  const pick = more => { const n = new URLSearchParams({ stone: p.id, setting: x.id.slice(4), metal: metal[0], ...(size && { size }), ...more }); glide(() => go(`set?${n}`, { replace: true, stay: true })); };
  const gold = metal[0] === 'silver' ? 0 : x.gold, stone = shop.offer(p).price, work = shop.offer(x).price + gold, pend = x.id === 'set-pendant', have = inBag(p.id), full = have + 1 > p.stock;
  const name = called(title(p), x);
  const add = () => {
    if (full) { toast(p.single ? 'This stone is already in your bag' : `We have only ${p.stock} of these, and they are in your bag`, { bad: true, action: 'Open bag', onAction: () => bus.cart() }); return; }
    const group = `set-${Date.now().toString(36)}`, groupName = name;
    shop.cart.addAll([{ id: p.id, group, groupName, lead: true }, { id: x.id, group, groupName, extra: gold, note: `${metal[1]}${pend ? '' : `, ${sizeNote(size).toLowerCase().replace(/^size .$/, t => `size ${t.at(-1).toUpperCase()}`)}`}` }]);
    toast(`Added ${name}`, { action: 'Open bag', onAction: () => bus.cart() });
  };
  return html`<main id="main" class="setp"><div class="set-v"><div class="set-p"><${Photo} key=${x.img} img=${x.img} ar=${x.ar} w="(max-width: 1000px) 78vw, 44vw" eager alt=${`${x.short || x.name}, a piece we made this way`}/></div>${p.img && html`<img class=${cx('set-g', !isCut(p) && 'ph')} src=${shop.src(p.img)} alt=${`${title(p)}, ${told(p)}`} data-morph/>`}
      <p class="set-n">The photo shows another piece with this setting. Yours is drawn for your stone, and you see the drawing before we start.</p></div>
    <div class="set-c"><h1>Have it set</h1><p class="set-t" aria-live="polite">${tied(name)}, ${metal[1].toLowerCase()}</p>
      <section><h2>The stone</h2><${Swipe} class="set-s" role="group" aria-label="Stones">${stones.map(y => html`<button type="button" key=${y.id} data-room=${y.room} aria-pressed=${y.id === p.id ? 'true' : 'false'} aria-label=${`${y.name}, ${shop.money(shop.offer(y).price)}`} onClick=${() => pick({ stone: y.id })}><${Stone} p=${y} small/></button>`)}<//><p class="set-w"><b>${title(p)}</b>, ${[told(p), shop.money(stone)].filter(Boolean).join(', ')}. ${wear(p)}</p></section>
      <section><h2>What goes round it</h2><ul class="set-k">${kinds.map(k => html`<li key=${k.id}><button type="button" aria-pressed=${k.id === x.id ? 'true' : 'false'} onClick=${() => pick({ setting: k.id.slice(4) })}><b>${k.short || k.name}</b><small>${k.line}</small><span>${shop.money(shop.offer(k).price + (metal[0] === 'silver' ? 0 : k.gold))}</span>${!holds(p, k) && html`<em>Not our choice for this stone</em>`}</button></li>`)}</ul></section>
      <section class="set-m"><div><h2>The metal</h2><div class="opts" role="group" aria-label="Metal">${METALS.map(([m, t, k]) => html`<button type="button" key=${m} aria-pressed=${m === metal[0] ? 'true' : 'false'} onClick=${() => pick({ metal: m })}>${t}<small>${k}</small></button>`)}</div></div>
        ${!pend && html`<div><h2>The size</h2><div class="set-z"><label class="pk"><span class="sr">Ring size</span><select onChange=${e => { mine.set(o => ({ ...o, size: e.target.value })); pick({ size: e.target.value }); }}><option value="">Not sure yet</option>${SIZES.map(z => html`<option key=${z.l} value=${z.l} selected=${z.l === size}>${z.l}, ${z.mm.toFixed(1)} mm</option>`)}</select><${Icon} name="down" size=${16}/></label><a class="textbtn" href="#/size">Find my size</a></div></div>`}</section>
      <div class="set-b"><p><span>Stone and setting</span><b>${shop.money(stone + work)}</b></p><button type="button" class="btn main" onClick=${add}>${full && p.single ? 'It is in your bag' : 'Add to bag'}</button></div>
      <p class="set-f">Ready in about three weeks. You can follow it on the bench, and we send photos at each step.</p></div></main>`;
}
