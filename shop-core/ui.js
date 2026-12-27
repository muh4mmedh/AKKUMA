/* Shared building blocks for every screen: routing with page transitions, dialogs, toasts and small controls. */
import { html, render, useState, useEffect, useLayoutEffect, useRef } from './vendor/preact.js';
export * from './vendor/preact.js';

/* ---------- small things ---------- */
export const cx = (...a) => a.filter(Boolean).join(' ');
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/* Keeps words like “13-inch”, “i5-12600K” and “Wi-Fi” on one line. A long one, like “noise-cancelling”, may still break at its hyphen.
   <bdi> rather than <span>: it means nothing more than “a name”, and no style meant for a span can reach it. */
export const tied = text => String(text ?? '').split(/([\w.]+(?:-[\w.]+)+)/).map((w, i) => i % 2 && (w.length < 12 || /\d/.test(w)) ? html`<bdi class="nb">${w}</bdi>` : w);

let ICONS = {};
export const setIcons = map => { ICONS = map; };
export const Icon = ({ name, size = 20, class: c }) => html`<svg class=${cx('ic', c)} width=${size} height=${size} viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d=${ICONS[name] || ''}/></svg>`;

/* Re-draw when a store or list changes. */
export function useSub(source) {
  const [, tick] = useState(0);
  useEffect(() => source.sub(() => tick(n => n + 1)), [source]);
  return source.get();
}
export function useMedia(query) {
  const [on, set] = useState(() => matchMedia(query).matches);
  useEffect(() => { const m = matchMedia(query), f = () => set(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, [query]);
  return on;
}
export function useEvery(ms, on = true) {
  const [now, set] = useState(Date.now());
  useEffect(() => { if (!on) return; const t = setInterval(() => set(Date.now()), ms); return () => clearInterval(t); }, [ms, on]);
  return now;
}

/* ---------- routing: addresses look like #/shop/laptops?brand=HP ---------- */
function parse() {
  const raw = location.hash.replace(/^#\/?/, ''), [path, q = ''] = raw.split('?');
  return { raw, path: path.split('/').filter(Boolean).map(decodeURIComponent), q: new URLSearchParams(q) };
}
let route = parse(), draw = () => {}, here = 0;
const spots = new Map(), watchers = new Set(), stamp = () => Date.now() + Math.random();   // spots: how far down each page in the history was left
export const getRoute = () => route;
export const onLeave = f => { watchers.add(f); return () => watchers.delete(f); };

const MORPH = 'product-photo';
function show(change, { from, back } = {}) {
  const lead = from?.querySelector?.('[data-morph]');
  const settle = () => {
    document.querySelectorAll('[data-morph][style*="view-transition-name"]').forEach(e => { e.style.viewTransitionName = ''; });
    const h = document.querySelector('[data-focus]') || document.querySelector('main h1');
    if (h) { if (h.tabIndex < 0) h.tabIndex = -1; h.focus({ preventScroll: true }); }
  };
  if (!document.startViewTransition || calm() || document.visibilityState === 'hidden') { change(); settle(); return; }
  if (lead) lead.style.viewTransitionName = MORPH;
  const t = document.startViewTransition(() => {
    if (lead) lead.style.viewTransitionName = '';
    change();
    const target = back && [...document.querySelectorAll(`[data-p="${CSS.escape(back)}"] [data-morph]`)].find(e => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width; });
    if (target) target.style.viewTransitionName = MORPH;
  });
  t.ready.catch(() => {}); t.finished.finally(settle);
}
export function go(to, { replace = false, stay = false, from } = {}) {
  const next = '#/' + String(to).replace(/^#?\/?/, '');
  if (next === (location.hash || '#/') && !replace) { if (!stay) scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); watchers.forEach(f => f(route)); return; }
  const old = route;
  spots.set(here, scrollY);
  if (replace) history.replaceState({ k: here }, '', next); else { here = stamp(); history.pushState({ k: here }, '', next); }
  const change = () => { route = parse(); watchers.forEach(f => f(route, old)); draw(); if (!stay) { scrollTo(0, 0); hush(); } };
  if (stay) change(); else show(change, { from });
}
export function mount(App, root) {
  history.scrollRestoration = 'manual';
  /* An address typed by hand comes without a stamp: it gets one, and starts at the top like any new page. */
  const arrive = k => { here = k || stamp(); if (!k) history.replaceState({ k: here }, ''); }, KEEP = 'shop-demo:spots';
  try { JSON.parse(sessionStorage.getItem(KEEP) || '[]').forEach(([k, y]) => spots.set(k, y)); } catch { /* private window: every page starts at the top */ }
  arrive(history.state?.k);
  draw = () => render(html`<${App} route=${route}/>`, root);
  root.textContent = '';
  draw();
  if (spots.get(here)) scrollTo(0, spots.get(here));
  if (parent === window) addEventListener('pagehide', () => { spots.set(here, scrollY); try { sessionStorage.setItem(KEEP, JSON.stringify([...spots].slice(-60))); } catch { /* as above */ } });
  addEventListener('popstate', e => {
    spots.set(here, scrollY); arrive(e.state?.k);
    const back = route.path[0] === 'p' ? route.path[1] : null, old = route;
    show(() => { route = parse(); watchers.forEach(f => f(route, old)); draw(); scrollTo(0, spots.get(here) || 0); }, { back });
  });
  document.addEventListener('click', e => {
    const a = e.target.closest?.('a[href^="#/"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target) return;
    e.preventDefault(); go(a.getAttribute('href'), { from: a.closest('[data-p]') });
  });
}

/* The keyboard's first stop: past the menus, straight to the page. */
export const SkipLink = () => html`<a class="skip" href="#main" onClick=${e => { e.preventDefault(); const m = document.getElementById('main'); m.tabIndex = -1; m.focus(); }}>Skip to the page</a>`;

export function useTitle(title) { useEffect(() => { document.title = title; }, [title]); }

/* ---------- dialogs: the browser's own <dialog>, so focus, Escape and screen readers just work ---------- */
const canClickAway = typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype;
export function Dialog({ open, onClose, label, labelledby, class: c, children, away = true }) {
  const ref = useRef(), last = useRef(null), [shown, setShown] = useState(open);
  if (open) last.current = children;
  useLayoutEffect(() => {
    const d = ref.current;
    if (open) { setShown(true); if (!d.open) d.showModal(); return; }
    if (d.open) d.close();
    const t = setTimeout(() => { last.current = null; setShown(false); }, 340); return () => clearTimeout(t);
  }, [open]);
  useEffect(() => {
    if (canClickAway || !away) return;
    const d = ref.current; let pressed = false;
    const outside = e => { const r = d.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
    const down = e => { pressed = outside(e); }, up = e => { if (pressed && outside(e)) d.close(); };
    d.addEventListener('pointerdown', down); d.addEventListener('pointerup', up);
    return () => { d.removeEventListener('pointerdown', down); d.removeEventListener('pointerup', up); };
  }, [away]);
  return html`<dialog ref=${ref} class=${c} aria-label=${labelledby ? undefined : label} aria-labelledby=${labelledby} closedby=${away ? 'any' : 'closerequest'}
    onClose=${e => { if (e.target === ref.current && open) onClose?.(); }}>${open ? children : shown ? last.current : null}</dialog>`;
}

/* ---------- toasts: short confirmations, with one optional action ---------- */
const toasts = { list: [], subs: new Set(), n: 0 };
const tell = () => toasts.subs.forEach(f => f());
export function toast(text, { action, onAction, bad = false, ms = 4200 } = {}) {
  const t = { id: ++toasts.n, at: Date.now(), text, action, onAction, bad }; toasts.list = [t]; tell();
  setTimeout(() => { toasts.list = toasts.list.filter(x => x !== t); tell(); }, bad ? 6500 : ms);
}
/* Clear messages that belong to what the person was doing before. One that has only just appeared stays. */
export function hush() { const l = toasts.list.filter(t => Date.now() - t.at < 600); if (l.length !== toasts.list.length) { toasts.list = l; tell(); } }
export function Toasts() {
  const ref = useRef(), [, tick] = useState(0);
  useEffect(() => { const f = () => tick(n => n + 1); toasts.subs.add(f); return () => toasts.subs.delete(f); }, []);
  useEffect(() => {                                    // stay above an open dialog
    const e = ref.current; if (!e?.showPopover) return;
    if (e.matches(':popover-open')) e.hidePopover();
    if (toasts.list.length) e.showPopover();
  });
  return html`<div class="toasts" ref=${ref} popover="manual" role="status" aria-live="polite">${toasts.list.map(t => html`<div class=${cx('toast', t.bad && 'bad')} key=${t.id}><span>${t.text}</span>${t.action && html`<button type="button" onClick=${() => { t.onAction(); toasts.list = toasts.list.filter(x => x !== t); tell(); }}>${t.action}</button>`}</div>`)}</div>`;
}
/* What is wrong in a form.
   `wrong(form)` takes a refusal from the store: each box shows its own mistake and the person lands on the first one. What no box can show is said in a message.
   `fixed('name')` takes back what was said about the boxes being changed; `fixed()` takes back everything. */
export function useMistakes() {
  const [err, setErr] = useState({});
  return {
    err,
    wrong: form => p => {
      setErr(p.fields);
      requestAnimationFrame(() => { const at = form?.querySelector('[aria-invalid=true],.formerr'); if (at) at.focus(); else toast(p.message, { bad: true }); });
    },
    fixed: (...boxes) => setErr(({ form, ...rest }) => { if (!boxes.length) return {}; for (const b of boxes) delete rest[b]; return rest; }),
  };
}
/* Run an action and show the reason if it is refused. */
export function attempt(fn, onError) { try { return fn(); } catch (e) { if (e.name !== 'Problem') throw e; if (onError) onError(e); else toast(e.message, { bad: true }); return null; } }

/* ---------- form controls ---------- */
export function Qty({ value, onChange, min = 1, max = 99, label = 'Quantity' }) {
  return html`<div class="qty" role="group" aria-label=${label}>
    <button type="button" aria-label="One less" disabled=${value <= min} onClick=${() => onChange(value - 1)}><${Icon} name="minus" size=${16}/></button>
    <output aria-live="polite">${value}</output>
    <button type="button" aria-label="One more" disabled=${value >= max} onClick=${() => onChange(value + 1)}><${Icon} name="plus" size=${16}/></button></div>`;
}
let fieldId = 0;
export function Field({ label, hint, error, children, class: c }) {
  const id = useRef(`f${++fieldId}`).current;
  return html`<div class=${cx('field', error && 'bad', c)}><label for=${id}>${label}</label>${children({ id, 'aria-invalid': error ? 'true' : 'false', 'aria-describedby': error || hint ? id + 'h' : undefined })}${(error || hint) && html`<p id=${id + 'h'} class="hint">${error || hint}</p>`}</div>`;
}
/* A row that may be wider than the screen (or, with `down`, a list that may be taller): it fades out where there is more of it, and brings the chosen item into view. */
export function Swipe({ as = 'div', down, class: c, children, ...rest }) {
  const box = useRef(), eye = useRef(), seen = useRef({});
  useEffect(() => () => eye.current?.disconnect(), []);
  useEffect(() => {
    const el = box.current, first = el.firstElementChild, last = el.lastElementChild, on = el.querySelector('[aria-pressed=true],[aria-current=page]'), was = seen.current; seen.current = { first, last, on };
    if (first && (first !== was.first || last !== was.last)) {
      eye.current?.disconnect(); eye.current = new IntersectionObserver(l => l.forEach(x => { if (x.target === first) el.classList.toggle('more-start', x.intersectionRatio < 1); if (x.target === last) el.classList.toggle('more-end', x.intersectionRatio < 1); }), { root: el, rootMargin: '1px', threshold: 1 });
      eye.current.observe(first); eye.current.observe(last);
    }
    if (on && on !== was.on && down) clear(el, on);
    else if (on && on !== was.on && el.scrollWidth > el.clientWidth) { const a = on.getBoundingClientRect(), b = el.getBoundingClientRect(); el.scrollTo({ left: el.scrollLeft + a.left - b.left - (b.width - a.width) / 2, behavior: was.on && !calm() ? 'smooth' : 'auto' }); }
  });
  return html`<${as} ref=${box} class=${cx('swipe', down && 'down', c)} ...${rest}>${children}<//>`;
}
/* Move a list just far enough that this item is clear of its faded ends. */
function clear(list, item) {
  const a = item.getBoundingClientRect(), b = list.getBoundingClientRect(), pad = parseFloat(getComputedStyle(list).scrollPaddingTop) || 0, up = a.top - b.top - pad, dn = a.bottom - b.bottom + pad;
  if (up < 0 || dn > 0) list.scrollBy({ top: up < 0 ? up : dn });
}
/* Coming by keyboard to something half out of a sideways row brings all of it into view. The browser itself only does that when nothing of it shows. */
let byKeys = false;
addEventListener('pointerdown', () => { byKeys = false; }, true); addEventListener('keydown', () => { byKeys = true; }, true);
addEventListener('focusin', ({ target: t }) => {
  const list = byKeys && t.closest('.swipe.down'); if (list) return clear(list, t);
  let row = byKeys ? t.parentElement : null; while (row && !(row.scrollWidth > row.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(row).overflowX))) row = row.parentElement;
  if (!row || row === document.documentElement) return;
  const item = [...row.children].find(c => c.contains(t)), a = (item.offsetWidth < row.clientWidth ? item : t).getBoundingClientRect(), b = row.getBoundingClientRect(), css = getComputedStyle(row), pad = parseFloat(css.scrollPaddingLeft) || 16;
  if (a.left >= b.left && a.right <= b.right) return;
  const start = a.left - b.left - pad, end = a.right - b.right + pad;
  row.scrollTo({ left: row.scrollLeft + (css.scrollSnapType !== 'none' || a.left < b.left ? start : Math.min(start, end)), behavior: calm() ? 'auto' : 'smooth' });
});
export const Switch = ({ on, onChange, label, disabled, small }) => html`<button type="button" class=${cx('switch', small && 'small')} role="switch" aria-checked=${on ? 'true' : 'false'} aria-label=${label} disabled=${disabled} onClick=${() => onChange(!on)}><i/></button>`;

export const stockText = p => p.service ? '' : p.toOrder && p.stock <= 0 ? 'Order in, 3 to 5 days' : p.stock <= 0 ? 'Sold out' : p.stock <= 3 ? `Only ${p.stock} left` : 'In stock';
export const stockClass = p => p.toOrder && p.stock <= 0 ? 'wait' : p.stock <= 0 ? 'out' : p.stock <= 3 ? 'low' : 'in';
export const canBuy = p => p.service || p.toOrder || p.stock > 0;
