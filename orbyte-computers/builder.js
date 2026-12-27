/* The spec-sheet PC builder: one row per part, with the numbers that must match lined up in columns. The build lives in the address. */
import { html, useState, useSub, useTitle, Icon, Switch, cx, go, toast, tied } from '../shop-core/ui.js';
import { SLOTS, partsFor, power, check, clash, repair, buildPrice } from '../shop-core/catalogue.js';
import { offer, sum } from '../shop-core/pricing.js';
import { num, longDate } from '../shop-core/format.js';
import { shop, bus, Copy, Fig } from './kit.js';

export const PRESETS = [
  { id: 'office', name: 'Office and study', text: 'Quiet, cheap, no graphics card', parts: ['i5-9400', 'tuf-z370', 'sp-ddr4', 'none', 'samsung-870evo', 'pentawave-tower', 'deepcool-650', 'tower-black'] },
  { id: '1080p', name: '1080p gamer', text: 'Used chip and card, new everything else', parts: ['ryzen-3600', 'b450m', 'trident-z', 'rtx-3060ti', 'samsung-980pro', 'pentawave-tower', 'deepcool-650', 'tower-glass'] },
  { id: '1440p', name: '1440p beast', text: 'The one we would buy ourselves', parts: ['i5-12600k', 'z690-aero', 'netac-shadow', 'rtx-4070', 'samsung-980pro', 'valkyrie-e360', 'gigabyte-750', 'tower-white'] },
  { id: '4k', name: '4K creator', text: 'Top of the list, start to finish', parts: ['i7-14700kf', 'z690-aero', 'tforce-delta', 'rtx-5080', 'lexar-nm790', 'valkyrie-v360', 'chieftec-1050', 'geometric-5'] },
];
const KEYS = SLOTS.map(s => s[0]);
const fromIds = (s, ids) => Object.fromEntries(KEYS.map((k, i) => { if (ids[i] === 'none') return [k, null]; const p = s.products[ids[i]]; return [k, p && p.fit?.slot === k && !p.hidden ? p : partsFor(s, k)[0]]; }));
const pickOf = (s, x) => fromIds(s, x.parts);
export const presetPrice = (s, x) => buildPrice(pickOf(s, x), s) + (s.products.assembly?.price || 0);

function around(s, p) {
  for (const x of [PRESETS[2], PRESETS[1], PRESETS[3], PRESETS[0]]) { const b = repair({ ...pickOf(s, x), [p.fit.slot]: p }, s); if (b[p.fit.slot] === p && !check(b).length) return b; }
  return pickOf(s, PRESETS[2]);
}
function readBuild(s, q) {
  if (q.get('b')) return fromIds(s, q.get('b').split('.'));
  const w = s.products[q.get('with')]; if (w?.fit) return around(s, w);
  return pickOf(s, PRESETS.find(x => x.id === q.get('start')) || PRESETS[2]);
}

/* How well it should run, in words. The scores come with each processor and card; they compare parts, they do not promise frame rates. */
export function plays(pick) {
  const g = pick.gpu?.fit.score || (pick.cpu?.fit.graphics === false ? 0 : 5), c = pick.cpu?.fit.score || 0, cap = Math.min;
  const out = [['Esports at 1080p', cap(100, g * 3.4) * .6 + cap(100, c * 1.15) * .4], ['New games at 1440p', cap(100, g * 1.6) * .85 + c * .15], ['New games at 4K', cap(100, g) * .95 + c * .05], ['Video and 3D work', g * .45 + c * .55]];
  return out.map(([n, v]) => { const x = g ? Math.round(v) : 0; return [n, x, x >= 80 ? 'Very smooth' : x >= 58 ? 'Smooth' : x >= 38 ? 'Lower settings' : 'Not for this']; });
}

const Match = ({ v, bad }) => v ? html`<span class=${cx('fit', bad && 'bad')}><${Icon} name=${bad ? 'x' : 'check'} size=${15}/>${v}</span>` : null;

export function BuildPage({ route }) {
  const s = useSub(shop.store), pick = readBuild(s, route.q), win = route.q.get('win') === '1'; useTitle('PC builder, Orbyte Computers');
  const save = (b, w = win) => go(`build?b=${KEYS.map(k => b[k]?.id || 'none').join('.')}${w ? '&win=1' : ''}`, { replace: true, stay: true });
  const issues = check(pick), bad = new Set(issues.map(i => i.slot)), w = power(pick), chosen = KEYS.filter(k => pick[k]), gone = chosen.map(k => pick[k]).filter(p => p.stock <= 0 && !p.toOrder);
  const assembly = s.products.assembly, windows = s.products['windows-11'], total = buildPrice(pick, s) + assembly.price + (win ? windows.price : 0), preset = PRESETS.find(x => x.parts.every((id, i) => id === (pick[KEYS[i]]?.id || 'none')));
  const socketBad = pick.cpu && pick.board && pick.cpu.fit.socket !== pick.board.fit.socket, memBad = pick.board && pick.ram && pick.board.fit.mem !== pick.ram.fit.mem;
  const cells = { cpu: [html`<${Match} v=${pick.cpu.fit.socket} bad=${socketBad}/>`, '', `Uses ${pick.cpu.fit.watts}W`], board: [html`<${Match} v=${pick.board.fit.socket} bad=${socketBad}/>`, html`<${Match} v=${pick.board.fit.mem} bad=${memBad}/>`, ''], ram: ['', html`<${Match} v=${pick.ram.fit.mem} bad=${memBad}/>`, ''], gpu: ['', '', pick.gpu ? `Uses ${pick.gpu.fit.watts}W` : ''], ssd: ['', '', ''], cooler: ['', '', html`<${Match} v=${`Cools ${pick.cooler.fit.cools}W`} bad=${bad.has('cooler')}/>`], psu: ['', '', html`<${Match} v=${`Gives ${pick.psu.fit.power}W`} bad=${bad.has('psu')}/>`], case: ['', '', ''] };
  const add = () => {
    if (gone.length) { toast(`${gone[0].name} is sold out. Choose another one.`, { bad: true }); return; }
    const group = `pc${Date.now().toString(36)}`, groupName = preset ? `${preset.name} PC` : 'Your PC build';
    shop.cart.addAll([...chosen.map((k, i) => ({ id: pick[k].id, group, groupName, lead: i === 0 })), { id: 'assembly', group, groupName }, ...(win ? [{ id: 'windows-11', group, groupName }] : [])]); bus.cart();
  };
  const text = `Hi Orbyte, can you quote me for this PC?\n${SLOTS.map(([k, n]) => `${n}: ${pick[k] ? `${pick[k].name}, LKR\u00a0${num(offer(pick[k], s).price)}` : 'none'}`).join('\n')}\nAssembly and test: LKR\u00a0${num(assembly.price)}${win ? `\nWindows 11: LKR\u00a0${num(windows.price)}` : ''}\nTotal: LKR\u00a0${num(total)}`;
  const copy = async () => { try { await navigator.clipboard.writeText(location.href); toast('Link copied. Anyone who opens it sees this build.'); } catch { toast('Copy the address from your browser to share this build.'); } };
  const opts = k => { const l = partsFor(s, k).sort((a, b) => offer(a, s).price - offer(b, s).price), t = p => p === pick[k] ? p.name : `${p.name}, ${num(offer(p, s).price)}${p.stock <= 0 && !p.toOrder ? ' (sold out)' : ''}`, ok = l.filter(p => p === pick[k] ? !bad.has(k) : !clash(pick, k, p)), no = l.filter(p => !ok.includes(p)); const o = p => html`<option key=${p.id} value=${p.id} selected=${p === pick[k]}>${t(p)}</option>`; return html`${ok.length > 0 && html`<optgroup label="Fits this build">${ok.map(o)}</optgroup>`}${no.length > 0 && html`<optgroup label="Does not fit yet">${no.map(o)}</optgroup>`}${k === 'gpu' && html`<option value="none" selected=${!pick.gpu}>No graphics card</option>`}`; };

  return html`<main id="main" class="build"><header class="b-h"><h1>PC builder</h1><div class="presets" role="group" aria-label="Start from">${PRESETS.map(x => html`<button type="button" key=${x.id} aria-pressed=${preset === x ? 'true' : 'false'} onClick=${() => save(pickOf(s, x))}><b>${tied(x.name)}</b><small>${x.text}</small></button>`)}</div></header>
    <div class="b-g"><div class="b-s"><table class="spec-t" role="table"><caption class="sr">Your parts</caption><thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col" colspan="2">Part</th><th role="columnheader" scope="col">Socket</th><th role="columnheader" scope="col">Memory</th><th role="columnheader" scope="col">Power</th><th role="columnheader" scope="col" class="c-price">LKR</th></tr></thead>
        <tbody role="rowgroup">${SLOTS.map(([k, n]) => { const p = pick[k]; return html`<tr role="row" key=${k} class=${cx(bad.has(k) && 'bad')} data-slot=${k}><td role="cell" class="s-pic">${p ? html`<img key=${p.img} src=${shop.src(p.img, '@s')} alt="" width="120" height="90" decoding="async"/>` : html`<i/>`}</td>
          <th role="rowheader" scope="row"><label for=${`s-${k}`}>${n}</label><span class="sel"><b aria-hidden="true">${p ? tied(p.name) : 'No graphics card'}</b><select id=${`s-${k}`} onChange=${e => save({ ...pick, [k]: s.products[e.target.value] || null })}>${opts(k)}</select><${Icon} name="down" size=${18}/></span>${p ? html`<small>${tied(p.line)}</small>` : html`<small>Uses the graphics inside the processor</small>`}</th>
          ${cells[k].map((c, i) => html`<td role="cell" key=${i} class="s-x">${c}</td>`)}<td role="cell" class="c-price">${p ? html`<${Fig} n=${offer(p, s).price}/>` : '0'}</td></tr>`; })}
          <tr role="row" class="ex"><td role="cell" class="s-pic"/><th role="rowheader" scope="row" colspan="4">Assembly and 24-hour test</th><td role="cell" class="c-price"><${Fig} n=${assembly.price}/></td></tr>
          <tr role="row" class="ex"><td role="cell" class="s-pic"/><th role="rowheader" scope="row" colspan="4"><span class="sw"><${Switch} on=${win} label="Add Windows 11 Home" onChange=${v => save(pick, v)}/>Windows 11 Home, installed</span></th><td role="cell" class="c-price">${win ? html`<${Fig} n=${windows.price}/>` : '0'}</td></tr></tbody></table></div>
      <aside class="quote" aria-label="Your quote"><p class="q-h"><span>Your quote</span><span class="q-d">${longDate(Date.now())}</span></p><p class="q-t"><small>LKR</small><${Fig} n=${total}/></p>
        <div class=${cx('q-ok', issues.length && 'no')} aria-live="polite">${issues.length ? html`${issues.map(i => html`<p key=${i.text}><${Icon} name="warn" size=${22}/>${i.text}</p>`)}<button type="button" class="btn small" onClick=${() => save(repair(pick, s))}>Fix it for me</button>` : html`<p><${Icon} name="ok" size=${24}/>Everything fits together</p>`}</div>
        <div class="q-w"><p><span>Uses about ${w.draw}W</span><span>${w.have}W supply</span></p><i><b style=${`transform:scaleX(${Math.min(1, w.draw / w.have)})`}/></i></div>
        <dl class="q-p">${plays(pick).map(([n, v, t]) => html`<div key=${n}><dt>${n}</dt><dd>${t}</dd><i aria-hidden="true"><b style=${`transform:scaleX(${v / 100})`}/></i></div>`)}</dl>
        <p class="q-n">A rough guide to how it runs, not a promise.</p>
        <div class="q-a"><button type="button" class="btn inv" disabled=${issues.length > 0} onClick=${add}>Add this PC to cart</button><a class="btn" href=${shop.whatsapp(text)} target="_blank" rel="noopener"><${Icon} name="whatsapp" size=${20}/>Get a WhatsApp quote</a><p><button type="button" class="textbtn" onClick=${() => print()}>Print it</button><button type="button" class="textbtn" onClick=${copy}>Copy a link</button></p></div></aside></div>
    <div class="bbar">${issues.length ? html`<p>${issues[0].text}</p><button type="button" class="btn inv" onClick=${() => save(repair(pick, s))}>Fix it for me</button>` : html`<b><small>LKR</small><${Fig} n=${total}/></b><button type="button" class="btn inv" onClick=${add}>Add to cart</button>`}</div></main>`;
}
