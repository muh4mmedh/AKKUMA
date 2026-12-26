/* The Lumora One configurator. The parts are ordinary products (hidden from the shop), so their prices can be changed in the back office. */
import { html, useSub, useTitle, Icon, Switch, cx, toast, tied } from '../shop-core/ui.js';
import { sum } from '../shop-core/pricing.js';
import { num, lasting } from '../shop-core/format.js';
import { createList, monthly } from '../shop-core/store.js';
import { PLANS, instalment } from '../shop-core/catalogue.js';
import { shop, bus, toggleSaved } from './kit.js';

export const build = createList('lumora:one', (() => { try { return sessionStorage; } catch { return undefined; } })(), {});
export const setBuild = patch => build.set(b => ({ ...b, ...patch }));

/* slot, title, why it matters, then the part that is already in the price */
const SLOTS = [
  ['cpu', 'Processor', 'How quickly everything happens', 'Ryzen 5 7600', '6 cores, quick at everyday work'],
  ['gpu', 'Graphics', 'Games, video exports and 3D', 'GeForce RTX 5060 8GB', 'Smooth 1080p games'],
  ['ram', 'Memory', 'How much you can keep open at once', '16GB DDR5', 'Plenty for most people'],
  ['ssd', 'Storage', 'Room for games, photos and files', '1TB NVMe SSD', 'About ten big games'],
];
const options = (s, slot) => Object.values(s.products).filter(p => p.opt === slot && !p.hidden).sort((a, b) => a.price - b.price);

export function onePrice(s, b) {
  const base = shop.offer(s.products['lumora-one']).price, ids = [...SLOTS.map(x => b[x[0]]), b.finish, ...(b.extras || [])].filter(id => id && s.products[id] && !s.products[id].hidden), parts = ids.map(id => s.products[id]), extra = sum(parts, p => p.price);
  const names = SLOTS.map(([k, , , name]) => s.products[b[k]]?.name || name), note = [...names, s.products[b.finish]?.name || 'Graphite finish', ...(b.extras || []).map(id => s.products[id]?.name).filter(Boolean)].join(', ');
  return { base, extra, total: base + extra, names, note };
}
/* What the chosen parts are good at, in plain words. */
export function suits(b) {
  const out = [b.gpu === 'one-gpu-5080' ? '4K gaming' : b.gpu ? '1440p gaming' : '1080p gaming'], ram = b.ram === 'one-ram-64' ? 64 : b.ram ? 32 : 16;
  if (b.cpu && ram > 16) out.push('streaming while you play');
  if (b.cpu === 'one-cpu-9950x' && ram > 16) out.push('4K video editing'); else if (ram > 16) out.push('photo and video editing'); else out.push('everyday work');
  if (b.gpu === 'one-gpu-5080' && ram === 64) out.push('3D work');
  if (b.ssd) out.push(b.ssd === 'one-ssd-4' ? 'years of video and photos' : 'a big game library');
  return out.length > 1 ? `${out.slice(0, -1).join(', ')} and ${out[out.length - 1]}` : out[0];
}

const Choice = ({ slot, id, name, line, price, now, on }) => { const gap = price - now; return html`<label class=${cx('choice', on && 'on')}><input type="radio" name=${slot} checked=${on} onChange=${() => setBuild({ [slot]: id })}/><span><b>${name}</b><small>${line}</small></span><em>${on ? 'Chosen' : gap > 0 ? `Add ${num(gap)}` : gap < 0 ? `Save ${num(-gap)}` : 'Same price'}</em></label>`; };

export function Configure() {
  const s = useSub(shop.store), b = useSub(build), p = s.products['lumora-one'], saved = useSub(shop.wish).includes('lumora-one'); useTitle('Lumora One, Lumora Computers');
  if (!p || p.hidden) return html`<main id="main" class="co-empty"><h1>We are not building Lumora One right now</h1><a class="btn main" href="#/shop/desktops">See our desktops</a></main>`;
  const r = onePrice(s, b), chalk = b.finish === 'one-chalk', finish = [{ id: '', name: 'Graphite', price: 0, line: 'Black case, white light' }, ...options(s, 'finish').map(x => ({ ...x, name: x.name.replace(' finish', '') }))], price = id => s.products[id]?.price || 0;
  const add = () => { shop.cart.add({ id: p.id, extra: r.extra, note: r.note }); toast('Added your Lumora One', { action: 'Open cart', onAction: () => bus.cart() }); };
  const extra = id => setBuild({ extras: (b.extras || []).includes(id) ? b.extras.filter(x => x !== id) : [...(b.extras || []), id] });
  return html`<main id="main" class="conf"><section class=${cx('wallside', chalk && 'chalk')} aria-label="Your Lumora One"><div class="pcs" data-focus-photo><img class=${chalk ? '' : 'on'} src=${shop.src('one-graphite')} alt=${chalk ? '' : 'Lumora One in graphite'} fetchpriority="high" width="851" height="1200"/><img class=${chalk ? 'on' : ''} src=${shop.src('one-chalk')} alt=${chalk ? 'Lumora One in chalk' : ''} width="915" height="1200"/></div></section>
    <section class="parts"><h1>Lumora One</h1><p class="lead" aria-live="polite">Good for ${suits(b)}.</p>
      ${SLOTS.map(([slot, title, why, name, line]) => html`<fieldset key=${slot}><legend>${title}</legend><p>${why}</p><div class="choices">${[{ id: '', name, line, price: 0 }, ...options(s, slot)].map(x => html`<${Choice} key=${x.id} slot=${slot} id=${x.id} name=${x.name} line=${x.line} price=${x.price} now=${price(b[slot])} on=${(b[slot] || '') === x.id}/>`)}</div></fieldset>`)}
      <fieldset><legend>Finish</legend><div class="choices two2">${finish.map(x => html`<${Choice} key=${x.id} slot="finish" id=${x.id} name=${x.name} line=${x.line} price=${x.price} now=${price(b.finish)} on=${(b.finish || '') === x.id}/>`)}</div></fieldset>
      <fieldset><legend>Have it ready to use</legend><ul class="extras">${options(s, 'extra').map(x => { const on = (b.extras || []).includes(x.id); return html`<li key=${x.id}><span><b>${tied(x.name)}</b><small>${x.line || 'Sign in and start'}</small></span><em>LKR\u00a0${num(x.price)}</em><${Switch} on=${on} label=${x.name} onChange=${() => extra(x.id)}/></li>`; })}</ul></fieldset>
      <p class="promise"><${Icon} name="wrench" size=${24}/><span>Built and tested in our Colombo workshop in about three days, with a ${tied(lasting(p.warranty))} warranty. We send you a photo before it leaves.</span></p></section>
    <aside class="total" aria-label="Your total"><p aria-live="polite"><b>LKR\u00a0${num(r.total)}</b>${monthly(r.total, s.settings) && html`<span>or LKR\u00a0${num(instalment(r.total, PLANS[2]))} a month for 12 months</span>`}</p>
      <div><button type="button" class="btn main" onClick=${add}>Add to cart</button><a class="btn" href=${shop.whatsapp(`Hi Lumora, I would like a Lumora One: ${r.note}. LKR\u00a0${num(r.total)}.`)} target="_blank" rel="noopener" aria-label="Send on WhatsApp"><${Icon} name="whatsapp"/><span>Send on WhatsApp</span></a><button type="button" class=${cx('iconbtn heart', saved && 'on')} aria-pressed=${saved ? 'true' : 'false'} aria-label="Save Lumora One" onClick=${() => toggleSaved(p)}><${Icon} name=${saved ? 'hearted' : 'heart'} size=${24}/></button></div></aside></main>`;
}
