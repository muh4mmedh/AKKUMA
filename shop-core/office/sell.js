/* The counter: scan or tap, take the money, print the receipt. The sale is written on the same paper roll. */
import { html, useState, useEffect, useLayoutEffect, useRef, useSub, useMedia, useTitle, Icon, Qty, Swipe, cx, go, toast, calm, tied } from '../ui.js';
import { createList } from '../store.js';
import { priceCart, sum } from '../pricing.js';
import { num, plural } from '../format.js';
import { office, useShop, can, act, money, Seek, Pic, look, number } from './parts.js';
import { Receipt, printReceipt, printInvoice } from './docs.js';

const mem = { getItem: k => { try { return sessionStorage.getItem(k); } catch { return null; } }, setItem: (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* private window */ } } };
let sale = null;                                        // kept while you look something up on another screen
const EMPTY = { lines: [], name: '', phone: '', off: null };

export function Counter() {
  if (!sale) sale = createList(`shop-demo:${office.shop.cfg.id}:sale`, mem, EMPTY);
  const s = useShop(), v = useSub(sale), [q, setQ] = useState(''), [cat, setCat] = useState(''), [done, setDone] = useState(null), [step, setStep] = useState(''), [open, setOpen] = useState(false), [more, setMore] = useState(false), scan = useRef(), shelf = useRef(), added = useRef(0), keys = useMedia('(pointer: fine)'), over = useMedia('(max-width: 900px)') && (open || !!done); useTitle(`Counter, ${office.shop.cfg.name} back office`);
  const quote = priceCart(v.lines, s, { manual: v.off }), goods = Object.values(s.products).filter(p => !p.hidden && (!p.service || p.price > 0)), list = q.trim() ? look(s, q, goods) : goods.filter(p => cat === 'svc' ? p.service : !p.service && (!cat || p.cat === cat)).sort((a, b) => (b.stock > 0) - (a.stock > 0) || b.pop - a.pop);
  const put = patch => sale.set(x => ({ ...x, ...patch })), have = id => sum(v.lines.filter(l => l.id === id), l => l.qty);
  const add = p => {
    if (!p.service && !p.toOrder && have(p.id) + 1 > p.stock) { toast(p.stock > 0 ? `There are only ${p.stock} of ${p.name}` : `${p.name} is sold out`, { bad: true }); return; }
    setDone(null); setStep(''); sale.set(x => ({ ...x, lines: x.lines.some(l => l.id === p.id) ? x.lines.map(l => l.id === p.id ? { ...l, qty: l.qty + 1 } : l) : [...x.lines, { id: p.id, qty: 1 }] }));
  };
  const qty = (id, n) => put({ lines: n > 0 ? v.lines.map(l => l.id === id ? { ...l, qty: n } : l) : v.lines.filter(l => l.id !== id) });
  /* Enter adds the best match. With nothing typed it moves on to the money, so a sale is scan, Enter, Enter, amount, Enter.
     Some scanners send Enter twice, so one that follows a scan straight away does not count. */
  const enter = e => {
    if (e.key !== 'Enter') return; e.preventDefault();
    if (!q.trim()) { if (v.lines.length && !e.repeat && e.timeStamp - added.current > 300) { setOpen(true); requestAnimationFrame(() => document.querySelector('.pays .btn, #cash-got')?.focus()); } return; }
    const p = look(s, q, goods)[0]; if (p) { add(p); setQ(''); added.current = e.timeStamp; } else toast(`Nothing has the code ${q.trim()}`, { bad: true });
  };
  /* On a phone the open sale covers the screen, so nothing under it can be reached until it closes. */
  useLayoutEffect(() => {
    const under = [shelf.current, ...document.querySelectorAll('.demobar, .topm')]; under.forEach(e => { e.inert = over; });
    return () => under.forEach(e => { e.inert = false; });
  }, [over]);
  const uncover = () => { shelf.current.inert = false; setOpen(false); setDone(null); };
  /* A scanner types like a very fast keyboard. Whatever has the focus, its letters belong in the search box. */
  useEffect(() => {
    const f = e => {
      if (e.target.closest?.('dialog')) return;
      if (e.key === 'Escape' && shelf.current.inert) { uncover(); requestAnimationFrame(() => document.querySelector('.till-x')?.focus()); return; }
      if (e.key.length === 1 && e.key !== ' ' && e.key !== '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest?.('input,textarea,select')) { if (shelf.current.inert) uncover(); scan.current.querySelector('input').focus(); }
    };
    addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true);
  }, []);
  const named = () => { setMore(true); setOpen(true); requestAnimationFrame(() => document.getElementById('sale-name')?.focus()); };
  const finish = (pay, tendered = 0) => { const o = act('sell', { lines: v.lines, pay, tendered, manual: v.off, customer: { name: v.name, phone: v.phone } }); if (!o) return; sale.set(EMPTY); setMore(false); setStep(''); setDone(o); requestAnimationFrame(() => document.querySelector('.till .again')?.focus()); };
  const fresh = () => { uncover(); scan.current.querySelector('input').focus(); };
  const cats = s.categories.filter(c => goods.some(p => p.cat === c.id && !p.service));
  return html`<main id="main" class="counter"><section class="shelf" ref=${shelf}><header><h1 class="sr">Counter</h1><div ref=${scan} class="scan"><${Seek} value=${q} onInput=${setQ} label="Scan or search" hint=${v.lines.length && keys ? 'Scan the next one, or press Enter to pay' : 'Scan or type a name'} autofocus onKeyDown=${enter}/></div>
      <${Swipe} class="chips" role="group" aria-label="Category">${[['', 'Everything'], ...cats.map(c => [c.id, c.short || c.name]), ...(goods.some(p => p.service) ? [['svc', 'Services']] : [])].map(([k, t]) => html`<button type="button" key=${k} aria-pressed=${cat === k && !q.trim() ? 'true' : 'false'} onClick=${() => { setCat(k); setQ(''); }}>${t}</button>`)}<//></header>
    ${list.length ? html`<ul class="tiles">${list.slice(0, 60).map(p => { const o = office.shop.offer(p), out = !p.service && !p.toOrder && p.stock <= have(p.id), n = have(p.id); return html`<li key=${p.id}><button type="button" class=${cx('tile', out && 'out')} onClick=${() => add(p)}><${Pic} p=${p} size=${140}/><b>${tied(p.name)}</b><span><em>${num(o.price)}</em><small>${p.service ? 'Service' : p.toOrder && p.stock <= 0 ? 'To order' : p.stock > 0 ? `${p.stock - n} left` : 'Sold out'}</small></span>${n > 0 && html`<i>${n}</i>`}</button></li>`; })}</ul>` : html`<p class="tb-0">Nothing matches “${q.trim()}”.</p>`}</section>
    <aside class=${cx('till', open && 'open')} aria-label="This sale">${done ? html`<div class="till-d" key="done"><div class="till-c" role="status">${done.pay === 'cash' ? html`<span>Give back</span><b>${money(done.tendered - done.total)}</b>` : html`<span>${done.pay === 'account' ? 'On account' : 'Paid by card'}</span><b>${money(done.total)}</b>`}</div>
        <div class="till-a"><button type="button" class="btn main again" onClick=${fresh}>New sale</button><button type="button" class="btn" onClick=${() => printReceipt(done)}><${Icon} name="printer" size=${20}/>Receipt</button><button type="button" class="btn" onClick=${() => printInvoice(done)}>A4 invoice</button></div><div class="slip"><${Receipt} o=${done}/></div></div>`
      : html`<div class="slip" key="sale"><button type="button" class="till-x" aria-expanded=${open ? 'true' : 'false'} onClick=${() => setOpen(x => !x)}><span>${quote.count ? plural(quote.count, 'item') : 'No items yet'}</span><b>${money(quote.total)}</b><${Icon} name=${open ? 'down' : 'up'} size=${22}/></button>
        <div class="till-b"><header><h2>This sale</h2>${v.lines.length > 0 && html`<button type="button" class="textbtn" onClick=${() => { const was = v; sale.set(EMPTY); setStep(''); toast('Cleared the sale', { action: 'Undo', onAction: () => sale.set(was) }); }}>Clear</button>`}</header>
          ${quote.lines.length ? html`<ul class="sl">${quote.lines.map(l => html`<li key=${l.id}><span><b>${tied(l.p.name)}</b>${l.tags.map(t => html`<small key=${t.id}>${tied(t.name)}</small>`)}</span><b class="sl-n">${num(l.amount)}</b><span class="sl-q"><${Qty} value=${l.qty} max=${l.p.service || l.p.toOrder ? 99 : Math.max(1, l.p.stock)} label=${`Quantity of ${l.p.name}`} onChange=${n => qty(l.id, n)}/><button type="button" class="iconbtn" aria-label=${`Remove ${l.p.name}`} onClick=${() => qty(l.id, 0)}><${Icon} name="trash" size=${18}/></button></span></li>`)}</ul>` : html`<p class="sl-0">Scan the first item, or tap it in the list.</p>`}</div>
        <div class="till-f">${v.lines.length > 0 && html`<${Extras} v=${v} put=${put} more=${more || !!v.name || !!v.off} open=${named}/>`}<p class="till-t"><span>Total</span><b>${money(quote.total)}</b></p>${quote.saving > 0 && html`<p class="till-s"><span>Discounts</span><span>−${num(quote.saving)}</span></p>`}
          ${step === 'cash' ? html`<${Cash} total=${quote.total} onBack=${() => setStep('')} onDone=${t => finish('cash', t)}/>` : html`<div class="pays"><button type="button" class="btn main" disabled=${!v.lines.length} onClick=${() => setStep('cash')}><${Icon} name="cash" size=${22}/>Cash</button><button type="button" class="btn main" disabled=${!v.lines.length} onClick=${() => finish('card')}><${Icon} name="card" size=${22}/>Card</button><button type="button" class="btn" disabled=${!v.lines.length} onClick=${() => { if (!v.name.trim()) { toast('Add the customer’s name first', { bad: true }); named(); return; } finish('account'); }}>On account</button></div>`}</div></div>`}</aside></main>`;
}

function Extras({ v, put, more, open }) {
  const ok = can('discount');
  return html`<div class="extras">${!more ? html`<button type="button" class="textbtn" onClick=${open}>Add a customer or a discount</button>` : html`<label for="sale-name">Customer</label><div class="ex2"><input id="sale-name" placeholder="Name" autocomplete="off" value=${v.name} onInput=${e => put({ name: e.target.value })}/><input aria-label="Customer phone" type="tel" placeholder="Phone" autocomplete="off" value=${v.phone} onInput=${e => put({ phone: e.target.value })}/></div>
    <label for="sale-off">Discount by hand</label><div class="ex2"><input id="sale-off" inputmode="numeric" placeholder=${ok ? '0' : 'Not allowed'} disabled=${!ok} value=${v.off?.value || ''} onInput=${e => { const n = number(e.target.value); put({ off: n > 0 ? { type: v.off?.type || 'percent', value: n } : null }); }}/><select aria-label="Discount type" disabled=${!ok} onChange=${e => put({ off: { value: v.off?.value || 0, type: e.target.value } })}><option value="percent" selected=${v.off?.type !== 'amount'}>percent</option><option value="amount" selected=${v.off?.type === 'amount'}>${office.shop.cfg.currency} off</option></select></div>${!ok && html`<p class="ex-l"><${Icon} name="lock" size=${16}/>${office.shop.store.user().name} cannot give discounts. A manager can.</p>`}`}</div>`;
}

function Cash({ total, onBack, onDone }) {
  const [t, setT] = useState(''), got = number(t) || 0, box = useRef(), quick = [...new Set([total, Math.ceil(total / 1000) * 1000, Math.ceil(total / 5000) * 5000, Math.ceil(total / 10000) * 10000])].filter(n => n >= total).slice(0, 4);
  useEffect(() => box.current.focus(), []);
  return html`<form class="cash" onSubmit=${e => { e.preventDefault(); if (got >= total) onDone(got); }}><label for="cash-got">Cash received</label><input id="cash-got" ref=${box} inputmode="numeric" autocomplete="off" placeholder=${num(total)} value=${t} onInput=${e => setT(e.target.value)}/>
    <div class="quick">${quick.map((n, i) => html`<button type="button" key=${n} onClick=${() => setT(num(n))}>${i === 0 && n === total ? 'Exact' : num(n)}</button>`)}</div><p class="chg" aria-live="polite"><span>${got >= total ? 'Give back' : 'Still to pay'}</span><b>${money(Math.abs(got - total))}</b></p><div class="till-a"><button type="submit" class="btn main" disabled=${got < total}>Finish sale</button><button type="button" class="btn" onClick=${onBack}>Back</button></div></form>`;
}
