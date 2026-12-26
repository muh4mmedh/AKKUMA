/* Photos: upload from the phone or computer, or pick one the shop already has. Nothing is sent anywhere. */
import { html, useState, useRef, Icon, Dialog, cx, toast } from '../ui.js';
import { matches } from '../format.js';
import { office, useShop, Seek, tick } from './parts.js';

const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
/* Its shape, and whether it is a cut-out with a see-through background: the shops place the two kinds differently. */
async function inspect(img) {
  try {
    const i = await load(office.shop.src(img)), c = document.createElement('canvas'); c.width = c.height = 24; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0, 24, 24);
    const at = (x, y) => g.getImageData(x, y, 1, 1).data[3]; return { ar: +(i.naturalWidth / i.naturalHeight).toFixed(3), photo: Math.max(at(0, 0), at(23, 0), at(0, 23)) > 20 };
  } catch { return { ar: 1, photo: true }; }
}
/* A phone photo is far bigger than a shop needs. This keeps the longest side under `max` and the file small enough for the browser to store. */
async function shrink(file, max = 1000) {
  const b = await createImageBitmap(file), k = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
  c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); let out = '';
  for (const q of [.82, .7, .55, .4]) { out = c.toDataURL('image/webp', q); if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/jpeg', q); if (out.length < 240000) break; }
  return out;
}
export async function readPhotos(files) {
  const out = []; for (const f of files) { if (!/^image\//.test(f.type)) { toast(`${f.name} is not a photo`, { bad: true }); continue; } try { out.push(await shrink(f)); } catch { toast(`${f.name} could not be opened`, { bad: true }); } } return out;
}

export function library(s) {
  const m = new Map(), add = (img, name) => { if (img && !m.has(img)) m.set(img, { img, name }); }, all = Object.values(s.products);
  all.forEach(p => add(p.img, p.name)); all.forEach(p => (p.imgs || []).forEach(i => add(i, p.name))); [...s.categories, ...s.collections].forEach(c => add(c.img, c.name)); return [...m.values()];
}
export function Library({ open, onClose, onPick, title = 'Choose a photo' }) {
  return html`<${Dialog} open=${open} onClose=${onClose} class="sheet lib" labelledby="lib-t">${open && html`<${Shelf} ...${{ onClose, onPick, title }}/>`}<//>`;
}
function Shelf({ onClose, onPick, title }) {
  const s = useShop(), [q, setQ] = useState(''), file = useRef(), list = library(s).filter(x => !q || matches(x.name, q)), take = img => { onPick(img); onClose(); };
  const read = async e => { const [img] = await readPhotos([...e.target.files].slice(0, 1)); if (img) { tick('photo'); take(img); } };
  return html`<div class="lib-b"><header><h2 id="lib-t">${title}</h2><button type="button" class="iconbtn" aria-label="Close" onClick=${onClose}><${Icon} name="x" size=${22}/></button></header>
    <div class="bar"><button type="button" class="btn main" autofocus onClick=${() => file.current.click()}><${Icon} name="upload" size=${20}/>Upload a photo</button><${Seek} value=${q} onInput=${setQ} label="Find a photo" hint="Search the shop’s photos"/></div><input ref=${file} type="file" accept="image/*" hidden onChange=${read}/>
    <ul>${list.map(x => html`<li key=${x.img}><button type="button" onClick=${() => take(x.img)}><img src=${office.shop.src(x.img, '@s')} alt=${x.name} loading="lazy" decoding="async"/></button></li>`)}</ul></div>`;
}

/* The photos of one product. The first is the one shoppers see in lists. */
export function Photos({ img, imgs = [], onChange }) {
  const all = [img, ...imgs].filter(Boolean), [lib, setLib] = useState(false), [over, setOver] = useState(false), [busy, setBusy] = useState(false), file = useRef();
  const put = async list => { const [a = '', ...rest] = list; onChange({ img: a, imgs: rest, ...(a && a !== img ? await inspect(a) : {}) }); };
  const read = async files => { setBusy(true); const got = await readPhotos([...files].slice(0, 4)); setBusy(false); if (got.length) { tick('photo'); put([...got, ...all]); } };
  return html`<div class=${cx('photos', over && 'over')} onDragOver=${e => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); setOver(true); } }} onDragLeave=${e => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false); }} onDrop=${e => { e.preventDefault(); setOver(false); read(e.dataTransfer.files); }}>
    ${all.length > 0 && html`<ul>${all.map((x, i) => html`<li key=${x.slice(0, 80) + x.length} class=${i ? '' : 'first'}><img src=${office.shop.src(x)} alt=${i ? `Photo ${i + 1}` : 'Main photo'}/><span>${i > 0 && html`<button type="button" class="iconbtn" aria-label=${`Make photo ${i + 1} the main one`} title="Make this the main photo" onClick=${() => put([x, ...all.filter(y => y !== x)])}><${Icon} name="star" size=${18}/></button>`}<button type="button" class="iconbtn" aria-label=${`Remove photo ${i + 1}`} title="Remove" onClick=${() => put(all.filter(y => y !== x))}><${Icon} name="trash" size=${18}/></button></span></li>`)}</ul>`}
    <div class="photos-a"><button type="button" class="btn" disabled=${busy} onClick=${() => file.current.click()}><${Icon} name="upload" size=${20}/>${busy ? 'Reading the photo' : 'Upload a photo'}</button><button type="button" class="btn" onClick=${() => setLib(true)}><${Icon} name="image" size=${20}/>Choose from the shop</button><p>Or drop photos here. They are made smaller for you.</p></div>
    <input ref=${file} type="file" accept="image/*" multiple hidden onChange=${e => { read(e.target.files); e.target.value = ''; }}/><${Library} open=${lib} onClose=${() => setLib(false)} onPick=${x => put([x, ...all.filter(y => y !== x)])}/></div>`;
}
/* One photo, for a category or a collection. */
export function OnePhoto({ img, onChange, label }) {
  const [lib, setLib] = useState(false);
  return html`<button type="button" class="one" aria-label=${label} title=${label} onClick=${() => setLib(true)}>${img ? html`<img src=${office.shop.src(img, '@s')} alt=""/>` : html`<${Icon} name="image" size=${28}/>`}<i><${Icon} name="edit" size=${16}/></i></button><${Library} open=${lib} onClose=${() => setLib(false)} onPick=${onChange}/>`;
}
