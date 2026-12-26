/* The PC builder. The whole build lives in the address, so a link always opens the same PC. */
import { html, useState, useRef, useSub, useTitle, Icon, Switch, cx, go, toast, calm, tied } from '../shop-core/ui.js';
import { SLOTS, partsFor, power, check, clash, repair, buildPrice } from '../shop-core/catalogue.js';
import { offer } from '../shop-core/pricing.js';
import { num } from '../shop-core/format.js';
import { shop, bus, Rs, Stock } from './kit.js';

export const PRESETS = [
  { id: 'esports', name: 'Esports', text: 'Fast, light games at 1080p', parts: ['ryzen-5-5600', 'b450m-pro-vdh', 'irdm-pro-16', 'rtx-3060ti-fe', 'firecuda-520', 'pccooler-tower', 'be-quiet-650', 'mesh-tower'] },
  { id: '1440p', name: '1440p gaming', text: 'Big new games on high settings', parts: ['ryzen-7-9700x', 'x870e-aorus-pro', 'tforce-delta-32', 'rtx-4080s-fe', 'firecuda-520', 'pccooler-tower', 'valkyrie-850', 'lian-li-tower'] },
  { id: 'creator', name: 'Creator', text: 'Video, 3D and heavy photo work', parts: ['ryzen-9-9950x', 'x870e-aorus-pro', 'tforce-delta-32', 'rtx-3070-gaming-oc', 'firecuda-pair', 'valkyrie-360', 'valkyrie-850', 'geometric-tower'] },
  { id: 'no-limits', name: 'No limits', text: 'The best thing on every shelf', parts: ['ryzen-9-9950x', 'x870e-aorus-pro', 'tforce-delta-32', 'rtx-5080-fe', 'firecuda-pair', 'valkyrie-360', 'valkyrie-850', 'white-glass-tower'] },
];
const KEYS = SLOTS.map(s => s[0]);
const fromIds = (s, ids) => Object.fromEntries(KEYS.map((k, i) => { const p = s.products[ids[i]]; return [k, p && p.fit?.slot === k && !p.hidden ? p : partsFor(s, k)[0]]; }));
export const presetPick = (s, preset) => fromIds(s, preset.parts);

/* Start from a part someone was looking at: the preset that can keep it, with the rest made to fit. */
function around(s, p) {
  for (const x of PRESETS) { const b = repair({ ...presetPick(s, x), [p.fit.slot]: p }, s); if (b[p.fit.slot] === p && !check(b).length) return b; }
  return presetPick(s, PRESETS[1]);
}
function readBuild(s, q) {
  if (q.get('b')) return fromIds(s, q.get('b').split('.'));
  const w = s.products[q.get('with')]; if (w?.fit) return around(s, w);
  return presetPick(s, PRESETS.find(x => x.id === q.get('start')) || PRESETS[1]);
}

export function BuildPage({ route }) {
  const s = useSub(shop.store), pick = readBuild(s, route.q), win = route.q.get('win') === '1', [open, setOpen] = useState('cpu'), list = useRef();
  useTitle('Build a PC, Arcfield Computers');
  const save = (b, w = win) => go(`build?b=${KEYS.map(k => b[k].id).join('.')}${w ? '&win=1' : ''}`, { replace: true, stay: true });
  const issues = check(pick), w = power(pick), gone = Object.values(pick).filter(p => p.stock <= 0 && !p.toOrder);
  const parts = buildPrice(pick, s), assembly = s.products.assembly, windows = s.products['windows-11'], total = parts + assembly.price + (win ? windows.price : 0);
  const preset = PRESETS.find(x => x.parts.every((id, i) => id === pick[KEYS[i]].id));
  const show = k => { setOpen(k); requestAnimationFrame(() => list.current.querySelector(`[data-slot="${k}"]`)?.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' })); };
  const add = () => {
    if (gone.length) { toast(`${gone[0].name} is sold out. Choose another one.`, { bad: true }); show(gone[0].fit.slot); return; }
    const group = `pc${Date.now().toString(36)}`, groupName = preset ? `${preset.name} PC` : 'Your PC build';
    shop.cart.addAll([...KEYS.map((k, i) => ({ id: pick[k].id, group, groupName, lead: i === 0 })), { id: 'assembly', group, groupName }, ...(win ? [{ id: 'windows-11', group, groupName }] : [])]);
    bus.cart();
  };
  const text = `Hi Arcfield, can you build this PC?\n${SLOTS.map(([k, n]) => `${n}: ${pick[k].name}, Rs\u00a0${num(offer(pick[k], s).price)}`).join('\n')}\nAssembly and test: Rs\u00a0${num(assembly.price)}${win ? `\nWindows 11: Rs\u00a0${num(windows.price)}` : ''}\nTotal: Rs\u00a0${num(total)}`;
  const copy = async () => { try { await navigator.clipboard.writeText(location.href); toast('Link copied. Anyone who opens it sees this build.'); } catch { toast('Copy the address from your browser to share this build.'); } };

  return html`<main id="main" class="build"><header><h1>Build a PC</h1><div class="tabs" role="group" aria-label="Starting points">${PRESETS.map(x => html`<button type="button" key=${x.id} aria-pressed=${preset === x ? 'true' : 'false'} onClick=${() => save(presetPick(s, x))}>${tied(x.name)}</button>`)}</div></header>
    <div class="bgrid"><section class="tray" aria-label="Your parts, laid out"><ul>${SLOTS.map(([k, n]) => { const p = pick[k]; return html`<li key=${k} class=${cx(`s-${k}`, open === k && 'on', issues.some(i => i.slot === k) && 'bad')}><button type="button" onClick=${() => show(k)} aria-label=${`${n}: ${p.name}. Change`}><img key=${p.id} class=${p.photo ? 'photo' : ''} src=${shop.src(p.img, '@s')} alt="" decoding="async"/></button></li>`; })}</ul>
        <div class="sum"><div class=${cx('fits', issues.length && 'no')} aria-live="polite">${issues.length ? html`<div>${issues.map(i => html`<p key=${i.text}><${Icon} name="warn" size=${20}/>${i.text}</p>`)}</div><button type="button" class="btn small main" onClick=${() => save(repair(pick, s))}>Fix it for me</button>` : html`<p><${Icon} name="ok" size=${22}/>Everything fits</p>`}</div>
          <div class="watt"><span>Uses about ${w.draw}W</span><span>${w.have}W supply</span><i><b style=${`transform:scaleX(${Math.min(1, w.draw / w.have)})`}/></i></div>
          <div class="tot"><${Rs} n=${total}/><small>Built, tested for 24 hours and ready in 2 to 3 days</small></div>
          <div class="acts"><button type="button" class="btn main" disabled=${issues.length > 0} onClick=${add}>Add this PC to cart</button><a class="btn" href=${shop.whatsapp(text)} target="_blank" rel="noopener"><${Icon} name="whatsapp"/>Ask on WhatsApp</a><button type="button" class="textbtn" onClick=${copy}>Copy a link to this build</button></div></div></section>
      <section class="slots" ref=${list} aria-label="Choose your parts">${SLOTS.map(([k, n]) => { const p = pick[k], on = open === k, now = offer(p, s).price; return html`<div key=${k} data-slot=${k} class=${cx('slot', on && 'on')}><button type="button" class="sh" aria-expanded=${on ? 'true' : 'false'} onClick=${() => setOpen(on ? '' : k)}><span><small>${n}</small><b>${tied(p.name)}</b></span><em>Rs\u00a0${num(now)}</em><${Icon} name=${on ? 'up' : 'down'} size=${20}/></button>
          ${on && html`<div class="opts" role="radiogroup" aria-label=${n}>${partsFor(s, k).sort((a, b) => a.price - b.price).map(x => { const why = x === p ? '' : clash(pick, k, x), out = x.stock <= 0 && !x.toOrder, d = offer(x, s).price - now; return html`<label key=${x.id} class=${cx('opt', x === p && 'on', (why || out) && 'off')}><input type="radio" name=${k} checked=${x === p} disabled=${out} onChange=${() => save({ ...pick, [k]: x })}/><img class=${x.photo ? 'photo' : ''} src=${shop.src(x.img, '@s')} alt="" width="84" height="84" loading="lazy" decoding="async"/><span><b>${tied(x.name)}</b><small>${tied(x.line)}</small>${why ? html`<small class="why">${why}</small>` : html`<${Stock} p=${x}/>`}</span><em>${x === p ? 'Chosen' : d === 0 ? 'Same price' : `${d > 0 ? '+' : '−'} Rs\u00a0${num(Math.abs(d))}`}</em></label>`; })}</div>`}</div>`; })}
        <div class="slot extra"><div class="sh"><span><small>Service</small><b>Assembly and 24-hour test</b></span><em>Rs\u00a0${num(assembly.price)}</em></div></div>
        <div class="slot extra"><div class="sh"><span><small>Optional</small><b>Windows 11 Home, installed</b></span><em>Rs\u00a0${num(windows.price)}</em><${Switch} on=${win} label="Add Windows 11 Home" onChange=${v => save(pick, v)}/></div></div></section></div>
    <div class="bbar">${issues.length ? html`<p>${issues[0].text}</p><button type="button" class="btn main" onClick=${() => save(repair(pick, s))}>Fix it for me</button>` : html`<${Rs} n=${total}/><button type="button" class="btn main" onClick=${add}>Add to cart</button>`}</div></main>`;
}
