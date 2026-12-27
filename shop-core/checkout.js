/* Cart, checkout, demo payment, order page and tracking. Each shop gives these their own look through CSS. */
import { html, useState, useEffect, useRef, Icon, Qty, Field, cx, go, toast, hush, attempt, useMistakes, useSub, useTitle, calm, tied } from './ui.js';
import { sum, deliveryFee, freeFor, vatInside, almostBundles } from './pricing.js';
import { waysOf, monthly, due, ORDER_STEPS, PAY, jobsOf } from './store.js';
import { PLANS, instalment } from './catalogue.js';
import { DISTRICTS } from './seed.js';
import { when, date, whereTo, DAY, openState, plural } from './format.js';

/* ---------- the lines of a cart, with things that belong together kept together ---------- */
export function groupLines(lines) {
  const out = [], seen = new Map();
  for (const l of lines) {
    if (!l.group) { out.push({ line: l }); continue; }
    if (!seen.has(l.group)) { const g = { group: l.group, name: l.groupName, lines: [] }; seen.set(l.group, g); out.push(g); }
    seen.get(l.group).lines.push(l);
  }
  return out;
}

const Face = ({ shop, p, size }) => html`<img src=${shop.pic(p)} class=${shop.cut(p)} alt="" width=${size} height=${size}/>`;
export function CartLines({ shop, quote, edit = true }) {
  const { money, cart, words: T } = shop;
  return html`<ul class="cl">${groupLines(quote.lines).map(x => x.line ? html`<${CartLine} key=${x.line.key} l=${x.line} shop=${shop} edit=${edit}/>` : html`
    <li class="cl-build" key=${x.group}>
      <details><summary><span class="cl-pic"><${Face} shop=${shop} p=${(x.lines.find(l => l.p.fit?.slot === 'case') || x.lines[0]).p} size="72"/></span>
        <span class="cl-t"><b>${x.name || T.set}</b><small>${T.parts(x.lines.filter(l => !l.p.service).length)}</small></span>
        <span class="cl-p"><b>${money(sum(x.lines, l => l.amount))}</b></span></summary>
        <ul>${x.lines.map(l => html`<li key=${l.key}><span>${l.p.name}${l.qty > 1 ? ` × ${l.qty}` : ''}</span><span>${l.amount ? money(l.amount) : 'Free'}</span></li>`)}</ul></details>
      ${edit && html`<button type="button" class="textbtn" onClick=${() => cart.removeGroup(x.group)}>${T.unset}</button>`}</li>`)}</ul>`;
}
function CartLine({ l, shop, edit }) {
  const { money, cart } = shop, max = l.p.toOrder || l.p.service ? 99 : Math.max(l.p.stock, l.qty), short = !l.p.toOrder && !l.p.service && l.qty > l.p.stock;
  return html`<li class="cl-row">
    <a class="cl-pic" href=${`#/p/${l.id}`} tabindex="-1" aria-hidden="true"><${Face} shop=${shop} p=${l.p} size="72"/></a>
    <span class="cl-t"><a href=${`#/p/${l.id}`}><b>${tied(l.p.name)}</b></a>${l.note && html`<small>${l.note}</small>`}
      ${l.tags.map(t => html`<small class="offer" key=${t.id}>${tied(t.name)}</small>`)}
      ${short && html`<small class="warn">${l.p.stock > 0 ? `Only ${l.p.stock} left. Lower the quantity to order.` : 'Sold out. Remove it to order.'}</small>`}</span>
    <span class="cl-p">${l.saving > 0 && html`<s>${money(l.gross)}</s>`}<b>${money(l.amount)}</b></span>
    ${edit ? html`<span class="cl-e"><${Qty} value=${l.qty} max=${max} label=${`Quantity of ${l.p.name}`} onChange=${q => cart.qty(l.key, q)}/>
      <button type="button" class="iconbtn" aria-label=${`Remove ${l.p.name}`} onClick=${() => { const was = cart.get(); cart.remove(l.key); toast(`Removed ${l.p.name}`, { action: 'Undo', onAction: () => cart.set(was) }); }}><${Icon} name="trash" size=${18}/></button></span>` : l.qty > 1 && html`<span class="cl-e">Quantity ${l.qty}</span>`}</li>`;
}

export const cartText = (shop, quote, opening) => `${opening}\n${quote.lines.map(l => `${l.qty} x ${l.p.name}${l.note ? ` (${l.note})` : ''}: ${shop.money(l.amount)}`).join('\n')}\nTotal: ${shop.money(quote.subtotal)}`;

export function BundleHints({ shop, quote, max = 1 }) {
  const s = useSub(shop.store), hints = almostBundles(shop.cart.get(), s).filter(h => h.missing.stock > 0).sort((a, b) => b.saving - a.saving).slice(0, max);
  return hints.map(h => html`<div class="hintbox" key=${h.bundle.id}><${Face} shop=${shop} p=${h.missing} size="56"/><p>Add the <b>${tied(h.missing.name)}</b> and the ${h.bundle.name} saves you <b>${shop.money(h.saving)}</b>.</p>
    <button type="button" class="btn small" onClick=${() => shop.cart.add({ id: h.missing.id })}>Add</button></div>`);
}

export function FreeDelivery({ shop, quote }) {
  const limit = shop.store.get().settings.freeOver, left = limit - quote.subtotal;
  if (!limit || !quote.count) return null;
  return html`<div class=${cx('freebar', left <= 0 && 'full')}><p>${left > 0 ? html`Spend <b>${shop.money(left)}</b> more for free delivery` : 'Delivery is free on this order'}</p><i><b style=${`transform:scaleX(${Math.min(1, quote.subtotal / limit)})`}/></i></div>`;
}

export function CartPanel({ shop, onClose, title = 'Your cart', empty, opening = `Hi ${shop.cfg.short}, I would like to order:` }) {
  useSub(shop.cart); const set = useSub(shop.store).settings, quote = shop.quote(), { money, words: T } = shop; useEffect(hush, []);
  const blocked = quote.lines.some(l => !l.p.toOrder && !l.p.service && l.qty > l.p.stock);
  return html`<div class="cartp"><header><h2 id="cart-title">${title}</h2><button type="button" class="iconbtn" aria-label="Close" autofocus onClick=${onClose}><${Icon} name="x" size=${22}/></button></header>
    ${quote.count ? html`<div class="cartp-b"><${FreeDelivery} shop=${shop} quote=${quote}/><${CartLines} shop=${shop} quote=${quote}/><${BundleHints} shop=${shop} quote=${quote}/></div>
    <footer>${quote.saving > 0 && html`<p class="saveline"><span>You save</span><span>${money(quote.saving)}</span></p>`}
      <p class="totline"><span>Total</span><b>${money(quote.subtotal)}</b></p><small>${[set.vat > 0 && 'VAT included.', !freeFor(quote.subtotal, set) && 'Delivery is added at checkout.'].filter(Boolean).join(' ')}</small>
      <a class=${cx('btn main', blocked && 'off')} href="#/checkout" aria-disabled=${blocked ? 'true' : undefined} onClick=${e => { if (blocked) { e.preventDefault(); toast(`Something in your ${T.cart} is out of stock. Change it first.`, { bad: true }); } else onClose(); }}>Check out</a>
      <a class="btn ghost" href=${shop.whatsapp(cartText(shop, quote, opening))} target="_blank" rel="noopener"><${Icon} name="whatsapp"/>Order on WhatsApp</a></footer>`
    : html`<div class="cartp-e">${empty || html`<p>Your ${T.cart} is empty.</p>`}<button type="button" class="btn main" onClick=${onClose}>Keep looking</button></div>`}</div>`;
}

/* ---------- totals ---------- */
function Totals({ shop, quote, fee, total, vat, delivery }) {
  const { money } = shop;
  return html`<dl class="tot">
    ${quote.saving > 0 && html`<div><dt>Normal price</dt><dd>${money(quote.gross)}</dd></div>
    ${quote.bundles.map(b => html`<div class="off" key=${b.id}><dt>${b.name}${b.times > 1 ? ` × ${b.times}` : ''}</dt><dd>−${money(b.saving)}</dd></div>`)}
    ${quote.saving - sum(quote.bundles, b => b.saving) > 0 && html`<div class="off"><dt>Offers</dt><dd>−${money(quote.saving - sum(quote.bundles, b => b.saving))}</dd></div>`}`}
    <div><dt>${delivery.method === 'pickup' ? 'Collect in store' : 'Delivery'}</dt><dd>${fee ? money(fee) : 'Free'}</dd></div>
    <div class="grand"><dt>Total</dt><dd>${money(total)}</dd></div>
    ${vat > 0 && html`<div class="tiny"><dt>Includes ${shop.store.get().settings.vat}% VAT</dt><dd>${money(vat)}</dd></div>`}</dl>`;
}

const Pick = ({ f, set, k, v, title, text, off, icon }) => html`<label class=${cx('pick', f[k] === v && 'on', off && 'off')}><input type="radio" name=${k} value=${v} checked=${f[k] === v} disabled=${!!off} onChange=${() => set(k)(v)}/><${Icon} name=${icon} size=${24}/><span><b>${title}</b><small>${off || text}</small></span></label>`;

const SAMPLE = { name: 'Nimal Perera', phone: '077 123 4567', email: 'nimal@example.com', address: 'No. 24, Temple Road, Maharagama', district: 'Colombo' };
let pending = null;                      // the order waiting for the payment step

/* ---------- checkout ---------- */
export function CheckoutPage({ shop }) {
  useSub(shop.cart); const s = useSub(shop.store), { cfg, money, words: T } = shop, st = s.settings;
  const [f, setF] = useState(() => ({ name: '', phone: '', email: '', address: '', district: 'Colombo', method: 'courier', store: 0, note: '', pay: 'card', ...shop.me.get() }));
  const { err, wrong, fixed } = useMistakes(), form = useRef();
  useTitle(`Checkout, ${cfg.name}`);
  const set = k => e => { const v = e?.target ? e.target.value : e; setF(x => ({ ...x, [k]: v })); fixed(k); };
  const quote = shop.quote(), delivery = f.method === 'pickup' ? { method: 'pickup', store: f.store } : { method: 'courier', district: f.district, address: f.address };
  const made = quote.lines.some(l => l.p.bench), fee = deliveryFee(quote.subtotal, delivery, st), total = quote.subtotal + fee, vat = vatInside(total, st.vat), codOff = total > st.codLimit, ways = waysOf(st), can = w => ways.includes(w) && !(w === 'cod' && codOff);
  useEffect(() => { if (!can(f.pay)) setF(x => ({ ...x, pay: ways.find(can) || ways[0] })); }, [codOff, ways.join()]);

  if (!quote.count) return html`<main id="main" class="co-empty"><h1>Your ${T.cart} is empty</h1><p>Add something and come back to check out.</p><a class="btn main" href=${T.shelves[1]}>${T.shelves[0]}</a></main>`;

  const submit = e => {
    e.preventDefault();
    const order = { lines: shop.cart.get(), customer: { name: f.name, phone: f.phone, email: f.email, note: f.note }, delivery, pay: { method: f.pay } };
    if (!attempt(() => shop.store.tryOut('placeOrder', order), wrong(form.current))) return;      // nobody pays for an order the shop cannot take
    const { note, ...keep } = f; shop.me.set(keep);
    if (f.pay === 'card' || f.pay === 'split') { pending = { order, total }; go('pay'); return; }
    finish(shop, order, wrong(form.current));
  };
  const input = (k, props) => a => html`<input ...${a} ...${props} name=${k} value=${f[k]} onInput=${set(k)}/>`;

  return html`<main id="main" class="co"><h1>Checkout</h1>
    <form ref=${form} onSubmit=${submit} novalidate>
      <button type="button" class="textbtn fill" onClick=${() => { setF(x => ({ ...x, ...SAMPLE })); fixed(); }}>Fill in sample details</button>
      <fieldset><legend>Your details</legend><div class="two">
        <${Field} label="Name" error=${err.name}>${input('name', { autocomplete: 'name', required: true })}<//>
        <${Field} label="Phone" error=${err.phone} hint="We send delivery updates here">${input('phone', { type: 'tel', autocomplete: 'tel', inputmode: 'tel', required: true })}<//></div>
        <${Field} label="Email (optional)" error=${err.email} hint="For your invoice">${input('email', { type: 'email', autocomplete: 'email' })}<//></fieldset>
      <fieldset><legend>Delivery</legend><div class="picks">
        <${Pick} f=${f} set=${set} k="method" v="courier" icon="truck" title="Deliver to me" text=${T.courier(made, !fee && f.method !== 'pickup')}/>
        <${Pick} f=${f} set=${set} k="method" v="pickup" icon="store" title="Collect in store" text=${T.pickup(made)}/></div>
        ${f.method === 'courier' ? html`<${Field} label="Address" error=${err.address}>${a => html`<textarea ...${a} name="address" rows="2" autocomplete="street-address" required value=${f.address} onInput=${set('address')}></textarea>`}<//>
        <${Field} label="District" hint=${freeFor(quote.subtotal, st) ? '' : `${money(st.feeNear)} in ${st.nearDistricts.join(' and ')}, ${money(st.feeFar)} elsewhere`}>${a => html`<select ...${a} name="district" autocomplete="address-level1" value=${f.district} onChange=${set('district')}>${DISTRICTS.map(d => html`<option key=${d} value=${d} selected=${d === f.district}>${d}</option>`)}</select>`}<//>`
      : html`<div class="picks">${cfg.stores.map((x, i) => html`<label key=${i} class=${cx('pick', f.store === i && 'on')}><input type="radio" name="store" checked=${f.store === i} onChange=${() => set('store')(i)}/><${Icon} name="pin" size=${24}/><span><b>${tied(x.name)}</b><small>${x.address}. ${openState(x.hours).text}.</small></span></label>`)}</div>`}
        <${Field} label="Note for us (optional)">${input('note', { autocomplete: 'off' })}<//></fieldset>
      <fieldset><legend>Payment</legend><div class="picks tall">
        ${ways.includes('card') && html`<${Pick} f=${f} set=${set} k="pay" v="card" icon="card" title="Card" text="Visa, Mastercard or Amex"/>`}
        ${ways.includes('split') && html`<${Pick} f=${f} set=${set} k="pay" v="split" icon="split" title="Pay in 3, no interest" text=${`${money(total - 2 * Math.floor(total / 3))} today, the rest over two months`}/>`}
        ${ways.includes('cod') && html`<${Pick} f=${f} set=${set} k="pay" v="cod" icon="cash" title=${f.method === 'pickup' ? 'Pay when you collect' : 'Cash on delivery'} text="Pay in cash when you get it" off=${codOff && `For orders up to ${money(st.codLimit)}`}/>`}
        ${ways.includes('bank') && html`<${Pick} f=${f} set=${set} k="pay" v="bank" icon="bank" title="Bank transfer" text="We hold your items for 24 hours"/>`}</div></fieldset>
      ${(err.form || err.pay) && html`<p class="formerr" role="alert" tabindex="-1">${err.form || err.pay}</p>`}
      <button class="btn main wide" type="submit">${f.pay === 'card' || f.pay === 'split' ? 'Continue to payment' : `Place order for ${money(total)}`}</button>
    </form>
    <aside class="co-sum" aria-label="Order summary"><h2>${plural(shop.cart.count(), 'item')}</h2><${CartLines} shop=${shop} quote=${quote} edit=${false}/><${BundleHints} shop=${shop} quote=${quote}/><${Totals} shop=${shop} quote=${quote} fee=${fee} total=${total} vat=${vat} delivery=${delivery}/></aside></main>`;
}

function finish(shop, order, bad) {
  const o = attempt(() => shop.store.act('placeOrder', order), bad);
  if (!o) return false;
  shop.mine.set(l => [o.no, ...l].slice(0, 12)); shop.cart.clear(); pending = null;
  go(`order/${o.no}?new=1`, { replace: true });
  return true;
}

/* ---------- the demo payment step ----------
   This stands in for the shop's real payment gateway. The card is a fixed test number that cannot be edited,
   and nothing is sent anywhere. */
export function PayPage({ shop }) {
  const { cfg, money } = shop, [step, setStep] = useState('ready'), [plan, setPlan] = useState(-1), box = useRef(), p = pending;
  useTitle(`Demo payment, ${cfg.name}`);
  useEffect(() => { if (!p) go('checkout', { replace: true }); }, []);
  useEffect(() => { if (step === 'declined') box.current?.focus(); }, [step]);
  if (!p) return html`<main id="main" class="pay"><h1>Payment</h1></main>`;
  const months = plan >= 0 && PLANS[plan][0], charge = plan >= 0 && PLANS[plan][1], each = plan >= 0 && instalment(p.total, PLANS[plan]);
  const third = Math.floor(p.total / 3), today = p.order.pay.method === 'split' ? p.total - 2 * third : p.total;
  const pay = ok => {
    setStep('working');
    setTimeout(() => {
      if (!ok) { setStep('declined'); return; }
      setStep('done');
      setTimeout(() => { if (!finish(shop, { ...p.order, pay: { ...p.order.pay, ref: `Visa ending 4242${months ? `, over ${months} months` : ''}` } }, e => { toast(e.message, { bad: true }); go('checkout', { replace: true }); })) setStep('ready'); }, calm() ? 200 : 800);
    }, calm() ? 400 : 1500);
  };
  const busy = step === 'working' || step === 'done';
  return html`<main id="main" class="pay"><div class="pay-box">
    <p class="pay-demo"><${Icon} name="info"/><span><b>This is a demo payment.</b> In your real shop, your bank’s payment page opens here. No card is charged and nothing leaves this browser.</span></p>
    <h1>Pay ${cfg.name}</h1><p class="pay-amt">${money(today)}</p>
    ${p.order.pay.method === 'split' && html`<ol class="pay-3"><li><b>${money(today)}</b>today</li><li><b>${money(third)}</b>${date(Date.now() + 30 * DAY)}</li><li><b>${money(third)}</b>${date(Date.now() + 60 * DAY)}</li></ol>`}
    ${p.order.pay.method === 'card' && monthly(p.total, shop.store.get().settings) && html`<${Field} label="How to pay it" hint=${months ? `Your bank pays us today and puts ${money(each)} on your card statement each month. ${charge ? `That includes its ${charge}% charge.` : 'It adds no interest.'}` : ''}>${a => html`<select ...${a} disabled=${step === 'working' || step === 'done'} onChange=${e => setPlan(+e.target.value)}><option value="-1">All at once</option>${PLANS.map(([m], i) => html`<option key=${m} value=${i} selected=${i === plan}>${m} months, ${money(instalment(p.total, PLANS[i]))} a month</option>`)}</select>`}<//>`}
    ${step === 'declined' && html`<p class="formerr" role="alert" tabindex="-1" ref=${box}>The bank declined the card. Nothing was charged and your ${shop.words.cart} is safe. Try again, or go back and choose another way to pay.</p>`}
    <div class="pay-card" role="group" aria-label="Test card, already filled in"><${Field} label="Card number">${a => html`<input ...${a} readonly value="4242 4242 4242 4242"/>`}<//>
      <div class="two"><${Field} label="Expiry">${a => html`<input ...${a} readonly value="12 / 30"/>`}<//><${Field} label="Security code">${a => html`<input ...${a} readonly value="123"/>`}<//></div><small><${Icon} name="lock" size=${15}/>Test card, filled in for you</small></div>
    <button type="button" class=${cx('btn main wide', step)} disabled=${busy} onClick=${() => pay(true)}>${step === 'working' ? 'Checking with the bank' : step === 'done' ? 'Payment approved' : months ? `Pay over ${months} months` : `Pay ${money(today)}`}</button>
    <button type="button" class="btn ghost wide" disabled=${busy} onClick=${() => pay(false)}>Try a declined card</button>
    <a class="textbtn" href="#/checkout">Back to checkout</a></div></main>`;
}

/* ---------- order page ---------- */
export function Timeline({ steps }) {
  return html`<ol class="tl">${steps.map((x, i) => html`<li key=${i} class=${cx(x.done && 'done', x.now && 'now', x.bad && 'bad')} aria-current=${x.now ? 'step' : undefined}><i>${x.done && html`<${Icon} name=${x.bad ? 'x' : 'check'} size=${14}/>`}</i><b>${x.label}</b><small>${x.text}</small></li>`)}</ol>`;
}
/* `jobs`: what the bench still makes for this order. It stands between receiving and packing. */
export function orderTimeline(o, jobs = [], T) {
  const plan = ORDER_STEPS[o.delivery.method] || ORDER_STEPS.pickup;
  if (o.status === 'cancelled') return [...o.steps.map(x => ({ label: x.s === 'cancelled' ? 'Cancelled' : plan.find(p => p[0] === x.s)?.[1], text: when(x.at), done: true, bad: x.s === 'cancelled' }))];
  const at = plan.findIndex(p => p[0] === o.status);
  const list = plan.map(([k, label], i) => { const s = o.steps.find(x => x.s === k); return { label, text: s ? when(s.at) : '', done: i <= at, now: i === at }; });
  if (jobs.length) { list[0].now = false; list.splice(1, 0, { label: T.making, text: at > 0 ? '' : T.steps[Math.min(...jobs.map(r => r.step))], done: true, now: at === 0 }); }
  return list;
}
export function OrderPage({ shop, no, fresh }) {
  const s = useSub(shop.store), { cfg, money, words: T } = shop, o = s.orders.find(x => x.no === no), jobs = o ? jobsOf(s, o) : [];
  useTitle(o ? `Order ${no}, ${cfg.name}` : `Order not found, ${cfg.name}`);
  if (!o) return html`<main id="main" class="co-empty"><h1>We cannot find order ${no}</h1><p>Check the number on your message or receipt.</p><a class="btn main" href="#/track">Track an order</a></main>`;
  const store = cfg.stores[o.delivery.store || 0], first = o.customer.name.split(' ')[0];
  const next = o.status === 'cancelled' ? 'This order was cancelled.' : o.delivery.method === 'pickup' ? `Collect from ${store.name}, ${store.address}. We will message you when it is ready.` : `We deliver to ${whereTo(o.delivery)}, ${T.arrives(jobs.length > 0)}.`;
  return html`<main id="main" class="ord"><header><h1>${fresh ? `Thank you, ${first}` : `Order ${o.no}`}</h1><p>${fresh && html`Your order number is <b>${o.no}</b>. `}${next}</p>
      ${o.pay === 'bank' && due(o) > 0 && html`<div class="ord-bank"><p>Transfer <b>${money(due(o))}</b> within 24 hours and use <b>${o.no}</b> as the reference.</p><p>${s.settings.bank}</p></div>`}</header>
    <${Timeline} steps=${orderTimeline(o, jobs, T)}/>${jobs.some(r => !r.done) && html`<p class="ord-job">${jobs.map(r => html`<a class="btn" key=${r.no} href=${`#/track?no=${r.no}`}>${T.follow} ${r.no}</a>`)}</p>`}
    <section class="ord-list"><h2>What you ordered</h2><ul>${o.lines.map((l, i) => html`<li key=${i}><${Face} shop=${shop} p=${s.products[l.id]} size="64"/><span><b>${tied(l.name)}</b>${l.qty > 1 && ` × ${l.qty}`}${l.note && html`<small>${l.note}</small>`}</span><span>${l.amount ? money(l.amount) : 'Free'}</span></li>`)}</ul>
      <dl class="tot">${o.saving > 0 && html`<div class="off"><dt>You saved</dt><dd>${money(o.saving)}</dd></div>`}<div><dt>${o.delivery.method === 'pickup' ? 'Collect in store' : 'Delivery'}</dt><dd>${o.fee ? money(o.fee) : 'Free'}</dd></div><div class="grand"><dt>Total</dt><dd>${money(o.total)}</dd></div><div class="tiny"><dt>${PAY[o.pay]}</dt><dd>${o.paid < o.total ? 'To pay' : o.pay === 'split' ? 'First payment made' : 'Paid'}</dd></div></dl></section>
    <aside class="ord-demo"><h2>Now see it from the shop’s side</h2><p>This order is already waiting in the back office, and the stock has gone down.</p><a class="btn" href=${`manage/#/orders/${o.no}`}>Open this order</a></aside></main>`;
}

/* ---------- track an order or a job on the bench ---------- */
export function findRepair(s, text) { const d = text.replace(/\D/g, ''); return s.repairs.find(r => r.no.toLowerCase() === text.toLowerCase()) || (d && s.repairs.find(r => r.no.endsWith('-' + d))); }
export function TrackPage({ shop, q = '', title = shop.words.track, children }) {
  const s = useSub(shop.store), mine = useSub(shop.mine), [text, setText] = useState(q), { cfg, words: T } = shop, ref = q.trim();
  useTitle(`${title}, ${cfg.name}`); useEffect(() => setText(q), [q]);
  const repair = ref && findRepair(s, ref), order = ref && !repair && s.orders.find(o => o.no.toLowerCase() === ref.toLowerCase() || o.inv.toLowerCase() === ref.toLowerCase() || o.no.split('-')[1] === ref);
  useEffect(() => { if (order) go(`order/${order.no}`, { replace: true }); }, [order?.no]);
  const tries = [...s.repairs.filter(r => !r.done).slice(0, 2).map(r => r.no), ...(mine.length ? mine : s.orders.filter(o => o.channel === 'web' && o.status === 'sent').map(o => o.no)).slice(0, 2)];
  return html`<main id="main" class="track"><h1>${title}</h1><form onSubmit=${e => { e.preventDefault(); go(`track?no=${encodeURIComponent(text.trim())}`, { replace: true, stay: true }); }}>
      <${Field} label="Number on your receipt">${a => html`<input ...${a} value=${text} onInput=${e => setText(e.target.value)} autocomplete="off" autocapitalize="characters" spellcheck="false"/>`}<//><button class="btn main" type="submit">Track</button></form>
    <p class="tries">For this demo, try ${tries.map((t, i) => html`<button type="button" class="textbtn" key=${t} onClick=${() => go(`track?no=${t}`, { replace: true, stay: true })}>${t}</button>${i < tries.length - 1 ? ' ' : ''}`)}</p>
    <div aria-live="polite">${repair ? html`<section class="rep">${repair.about && s.products[repair.about] && html`<${Face} shop=${shop} p=${s.products[repair.about]} size="120"/>`}<h2>${repair.item}</h2><p>${repair.fault}</p>
      <${Timeline} steps=${T.steps.map((label, i) => ({ label, done: i <= repair.step, now: i === repair.step, text: i === 0 ? when(repair.at) : i === repair.step ? when(repair.notes[0].at) : '' }))}/>
      <ul class="rep-notes">${repair.notes.map((n, i) => html`<li key=${i}><span>${n.text}</span><small>${when(n.at)}</small></li>`)}</ul>${repair.quote > 0 && html`<p class="rep-q">${T.cost}: <b>${shop.money(repair.quote)}</b></p>`}</section>`
      : ref && !order && html`<p class="formerr">We have nothing under ${ref}. Check the number on your receipt.</p>`}</div>${children}</main>`;
}

/* A slim bar that says this is a demo, and switches between the shop and its back office. */
export function DemoBar({ shop, office = false }) {
  const here = office ? '../' : 'manage/';
  return html`<aside class="demobar" aria-label="About this demo"><p><b>Demo shop</b><span>Sample data, nothing is really sold. Try the back office too.</span></p>
    <nav><a href=${office ? '../' : '#/'} aria-current=${office ? undefined : 'page'}>Shop</a><a href=${office ? '#/' : here} aria-current=${office ? 'page' : undefined}>Back office</a></nav></aside>`;
}
