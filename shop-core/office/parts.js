/* Pieces every back office screen uses: tables, search boxes, product pictures, printing and downloads. */
import { html, render, useState, useEffect, useLayoutEffect, useRef, useSub, Icon, Dialog, Swipe, cx, go, toast, attempt, calm, tied } from '../ui.js';
import { createList } from '../store.js';
import { num, plural, matches } from '../format.js';
import { haystack } from '../catalogue.js';

/* Set once when the office opens (app.js). */
export const office = { shop: null, tried: null, switchTo() {} };
export const useShop = () => useSub(office.shop.store);
export const can = right => office.shop.store.can(right);
export const money = n => office.shop.money(n);
export const openTried = id => { office.tried = createList(`shop-demo:${id}:tried`, undefined, []); };
export const tick = name => { const t = office.tried.get(); if (!t.includes(name)) office.tried.set([...t, name]); };

/* Do something to the shop. A refusal shows its reason; a success is ticked off on the "things to try" list. */
export function act(name, payload, onError) {
  const r = attempt(() => office.shop.store.act(name, payload), onError);
  if (r !== null) tick(name === 'saveProduct' && payload.price !== undefined ? 'price' : name);
  return r;
}

/* ---------- page furniture ---------- */
export const Page = ({ title, sub, actions, children, class: c, back }) => html`<main id="main" class=${cx('pg', c)}>${back && html`<a class="pg-back" href=${back[0]}><${Icon} name="left" size=${18}/>${back[1]}</a>`}
  <header class="pg-h"><div><h1>${typeof title === 'string' ? tied(title) : title}</h1>${sub && html`<p>${sub}</p>`}</div>${actions && html`<div class="pg-a">${actions}</div>`}</header>${children}</main>`;
export const Seg = ({ label, value, onChange, items }) => html`<${Swipe} class="seg" role="group" aria-label=${label}>${items.map(([k, t, n]) => html`<button type="button" key=${k} aria-pressed=${value === k ? 'true' : 'false'} onClick=${() => onChange(k)}>${t}${n > 0 && html`<b>${num(n)}</b>`}</button>`)}<//>`;
export const Seek = ({ value, onInput, label, id, hint = label, ...rest }) => html`<div class="seek"><${Icon} name="search" size=${20}/><input type="search" id=${id} aria-label=${label} placeholder=${hint} autocomplete="off" spellcheck="false" value=${value} onInput=${e => onInput(e.target.value)} ...${rest}/>${value && html`<button type="button" class="iconbtn" aria-label="Clear" onClick=${e => { onInput(''); e.currentTarget.parentNode.querySelector('input').focus(); }}><${Icon} name="x" size=${16}/></button>`}</div>`;
const MARK = { good: 'ok', warn: 'clock', bad: 'warn', info: 'info', plain: null };
export const Status = ({ kind = 'plain', icon = MARK[kind], children }) => html`<span class=${`stt ${kind}`}>${icon && html`<${Icon} name=${icon} size=${16}/>`}${children}</span>`;
export const Pic = ({ p, img = p?.img, size = 48 }) => html`<span class=${cx('pic', p && p.photo !== true && !/^data:/.test(img || '') && 'cut')} style=${`--s:${size}px`}>${img ? html`<img src=${office.shop.src(img, '@s')} alt="" loading="lazy" decoding="async"/>` : html`<${Icon} name=${p?.service ? 'wrench' : 'image'} size=${20}/>`}</span>`;
export const Item = ({ p, sub }) => html`<span class="itm"><${Pic} p=${p}/><span><b>${tied(p.name)}</b>${sub && html`<small>${sub}</small>`}</span></span>`;
export const Nothing = ({ children, title }) => html`<div class="nothing"><h2>${title}</h2><p>${children}</p></div>`;

/* ---------- tables ----------
   cols: { h: heading, s: shorter heading for phones, v: row => cell, n: true for numbers, c: class }. The first column names the row.
   When the columns do not fit, each row folds into a small block, so nothing ever scrolls sideways. */
export function Table({ label, cols, rows, keyOf = r => r.no || r.id, to, onRow, limit = 40, empty = 'Nothing here yet.', foot }) {
  const [show, setShow] = useState(limit), [fold, setFold] = useState(false), wrap = useRef(); useEffect(() => setShow(limit), [label]);
  useLayoutEffect(() => {
    const w = wrap.current; if (!w) return; let last = 0;
    const fit = () => { const t = w.querySelector('table'), room = w.clientWidth; if (!t || !room) return; last = room; t.classList.remove('fold'); const no = room < cols.length * 96 || t.scrollWidth > room + 1; t.classList.toggle('fold', no); setFold(no); };
    fit(); const r = new ResizeObserver(() => { if (w.clientWidth !== last) fit(); }); r.observe(w); return () => r.disconnect();
  }, [label, cols.length, rows.length > 0]);
  if (!rows.length) return html`<p class="tb-0">${empty}</p>`;
  const open = r => e => { if (e.target.closest('a,button,input,select,label')) return; if (to) go(to(r)); else onRow?.(r); };
  return html`<div class="tb-w" ref=${wrap}><table role="table" class=${cx('tb', (to || onRow) && 'go', fold && 'fold')}><caption class="sr">${label}</caption><thead role="rowgroup"><tr role="row">${cols.map((c, i) => html`<th key=${i} role="columnheader" scope="col" class=${cx(c.n && 'n', c.c)}>${c.h || html`<span class="sr">${c.sr}</span>`}</th>`)}</tr></thead>
    <tbody role="rowgroup">${rows.slice(0, show).map(r => html`<tr role="row" key=${keyOf(r)} onClick=${to || onRow ? open(r) : undefined}>${cols.map((c, i) => i === 0 ? html`<th key=${i} role="rowheader" scope="row" class=${cx(c.c)}>${to ? html`<a href=${`#/${to(r)}`}>${c.v(r)}</a>` : onRow ? html`<button type="button" class="tb-b" onClick=${() => onRow(r)}>${c.v(r)}</button>` : c.v(r)}</th>` : html`<td key=${i} role="cell" class=${cx(c.n && 'n', c.c)} data-h=${c.s || c.h}>${c.v(r)}</td>`)}</tr>`)}</tbody>${foot && html`<tfoot>${foot}</tfoot>`}</table></div>
    ${rows.length > show && html`<p class="tb-more"><button type="button" class="btn small" onClick=${() => setShow(n => n + 60)}>Show more</button><span>${num(show)} of ${num(rows.length)}</span></p>`}`;
}

/* ---------- find a product by name, brand or code ---------- */
export const look = (s, q, list = Object.values(s.products)) => { const t = q.trim(); if (!t) return []; const code = t.toLowerCase(); return list.filter(p => p.sku.toLowerCase() === code || matches(haystack(p) + ' ' + p.sku, t)).sort((a, b) => (b.sku.toLowerCase() === code) - (a.sku.toLowerCase() === code) || b.name.toLowerCase().startsWith(code) - a.name.toLowerCase().startsWith(code) || b.pop - a.pop); };
let pickId = 0;
export function Picker({ onPick, label = 'Add a product', hint = 'Type a name or scan a code', not = [], services = false, error }) {
  const s = useShop(), [q, setQ] = useState(''), [at, setAt] = useState(0), id = useRef(`pk${++pickId}`).current;
  const hits = look(s, q, Object.values(s.products).filter(p => (services || !p.service) && !not.includes(p.id))).slice(0, 7), open = q.trim() !== '';
  const take = p => { if (!p) return; onPick(p); setQ(''); setAt(0); };
  const keys = e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setAt(i => Math.max(0, Math.min(hits.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))); } else if (e.key === 'Enter') { e.preventDefault(); take(hits[at]); } else if (e.key === 'Escape' && q) { e.preventDefault(); e.stopPropagation(); setQ(''); } };
  return html`<div class=${cx('picker', error && 'bad')}><label for=${id}>${label}</label><div class="seek"><${Icon} name="barcode" size=${22}/><input id=${id} role="combobox" aria-expanded=${open ? 'true' : 'false'} aria-controls=${`${id}l`} aria-autocomplete="list" aria-activedescendant=${open && hits[at] ? `${id}-${at}` : undefined} autocomplete="off" spellcheck="false" aria-invalid=${error ? 'true' : 'false'} aria-describedby=${error ? `${id}e` : undefined} placeholder=${hint} value=${q} onInput=${e => { setQ(e.target.value); setAt(0); }} onKeyDown=${keys} onBlur=${() => setTimeout(() => setQ(''), 180)}/>
    ${open && html`<ul id=${`${id}l`} role="listbox" aria-label="Matches">${hits.length ? hits.map((p, i) => html`<li key=${p.id} id=${`${id}-${i}`} role="option" aria-selected=${i === at ? 'true' : 'false'} onMouseDown=${e => { e.preventDefault(); take(p); }} onMouseEnter=${() => setAt(i)}><${Pic} p=${p} size=${40}/><span><b>${tied(p.name)}</b><small>${p.sku}</small></span><em>${p.service ? '' : p.stock}</em></li>`) : html`<li class="none">Nothing matches “${q.trim()}”.</li>`}</ul>`}</div>${error && html`<p id=${`${id}e`} class="hint">${error}</p>`}</div>`;
}

/* Numbers show their commas until you step into the box. Then they are plain digits, all selected, so typing replaces them. */
export function useDigits() {
  const [t, setT] = useState(null), ref = useRef();
  useLayoutEffect(() => { if (t !== null) ref.current?.select(); }, [t === null]);
  return [t, setT, ref];
}
/* A number box that saves when you leave it or press Enter. Escape puts the old number back. */
export function Num({ value, onSave, label, min = 0, max = 99999999, disabled }) {
  const [t, setT, ref] = useDigits();
  const keep = () => { if (t === null) return; const v = Math.round(+String(t).replace(/,/g, '')); setT(null); if (Number.isFinite(v) && String(t).trim() !== '' && v !== value && v >= min && v <= max) onSave(v); };
  return html`<input ref=${ref} class="numbox" inputmode="numeric" aria-label=${label} disabled=${disabled} value=${t ?? num(value)} onFocus=${() => setT(String(value))} onInput=${e => setT(e.target.value)} onBlur=${keep} onKeyDown=${e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } if (e.key === 'Escape') { setT(null); requestAnimationFrame(() => ref.current.blur()); } }}/>`;
}
/* A plain number field for forms: keeps what was typed, gives back a number or null. */
export const number = t => { const v = parseFloat(String(t).replace(/,/g, '')); return Number.isFinite(v) ? v : null; };

/* ---------- are you sure? ---------- */
export function Ask({ open, onClose, title, children, yes, onYes, no = 'Go back', bad }) {
  return html`<${Dialog} open=${open} onClose=${onClose} class="sheet ask" labelledby="ask-t"><div class="ask-b"><h2 id="ask-t">${title}</h2>${children}<div class="ask-f"><button type="button" class="btn" autofocus onClick=${onClose}>${no}</button><button type="button" class=${cx('btn main', bad && 'danger')} onClick=${() => { onClose(); onYes(); }}>${yes}</button></div></div><//>`;
}

/* ---------- paper ---------- */
/* Prints one document and nothing else: it is drawn into its own layer, and the rest of the page hides (office.css). */
export async function printOut(doc) {
  const box = document.getElementById('paper'), root = document.documentElement; render(null, box); render(doc, box); root.classList.add('printing');
  await document.fonts.ready;
  /* Receipt paper comes off a roll, so the page is made exactly as long as the receipt. */
  const roll = box.querySelector('.p-receipt'); let size = document.getElementById('roll-size'); if (!size) { size = document.createElement('style'); size.id = 'roll-size'; document.head.append(size); }
  if (roll) { box.classList.add('measure'); size.textContent = `@page receipt { size: 80mm ${Math.ceil(roll.offsetHeight * 25.4 / 96) + 10}mm; margin: 4mm; }`; box.classList.remove('measure'); }
  /* iPhones say "printed" while they are still drawing the preview. So the paper, which never shows on the screen, stays until the person does something again. */
  const next = ['pointerdown', 'keydown', 'hashchange'], done = () => { root.classList.remove('printing'); render(null, box); next.forEach(e => removeEventListener(e, done, true)); };
  next.forEach(e => addEventListener(e, done, true)); print();
}

/* ---------- spreadsheets ---------- */
export function saveCsv(name, head, rows) {
  /* A cell that starts like a formula is quoted as text, so opening the file can never run anything. */
  const cell = v => { let t = String(v ?? ''); if (/^[=+\-@\t\r]/.test(t) && !/^-?\d+(\.\d+)?$/.test(t)) t = `'${t}`; return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + [head, ...rows].map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' })); a.download = `${name}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast(`Saved ${name}.csv`);
}
export { html, plural };
