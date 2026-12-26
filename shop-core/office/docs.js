/* Things that get printed: the till receipt, the A4 invoice, credit notes, goods received notes and shelf labels. */
import { html } from '../ui.js';
import { sum, vatInside } from '../pricing.js';
import { num, date, longDate, time, DAY } from '../format.js';
import { PAY, due } from '../store.js';
import { office, printOut } from './parts.js';
import { Barcode } from './barcode.js';

const shopOf = o => { const { cfg } = office.shop; return cfg.stores[o?.delivery?.store || 0] || cfg.stores[0]; };
const Mark = () => html`<b class="logo">${office.shop.cfg.short}</b>`;

/* ---------- receipt, 80 mm wide ---------- */
export function Receipt({ o, footer }) {
  const s = office.shop.store.get(), x = shopOf(o), { cfg } = office.shop;
  return html`<article class="rcp"><header><${Mark}/><span>${x.address}</span><span>${x.phone}</span></header>
    <p class="rcp-r"><span>${o.inv}</span><span>${date(o.at, true)}, ${time(o.at)}</span></p><p class="rcp-r"><span>${o.customer.name}</span><span>${o.by ? `Served by ${o.by}` : 'Online order'}</span></p>
    <ul>${o.lines.map((l, i) => html`<li key=${i}><span>${l.name}${l.note && html`<small>${l.note}</small>`}</span><span>${l.qty} × ${num(l.amount / l.qty)}</span><b>${num(l.amount)}</b></li>`)}</ul>
    <dl>${o.saving > 0 && html`<div><dt>You saved</dt><dd>${num(o.saving)}</dd></div>`}${o.fee > 0 && html`<div><dt>Delivery</dt><dd>${num(o.fee)}</dd></div>`}<div class="g"><dt>Total ${cfg.currency}</dt><dd>${num(o.total)}</dd></div>${o.vat > 0 && html`<div><dt>${s.settings.vat}% VAT inside</dt><dd>${num(o.vat)}</dd></div>`}
      ${o.pay === 'cash' && o.tendered > 0 ? html`<div><dt>Cash</dt><dd>${num(o.tendered)}</dd></div><div class="c"><dt>Change</dt><dd>${num(o.tendered - o.total)}</dd></div>` : html`<div><dt>${PAY[o.pay]}</dt><dd>${due(o) <= 0 ? 'Paid' : `Due ${date(o.due || o.at + 30 * DAY)}`}</dd></div>`}</dl>
    <p class="rcp-t">${footer ?? s.settings.footer}</p><p class="rcp-l"><span lang="si">ස්තූතියි</span> <span lang="ta">நன்றி</span></p><${Barcode} text=${o.inv} height=${34}/></article>`;
}
export const printReceipt = o => printOut(html`<div class="p-receipt"><${Receipt} o=${o}/></div>`);

/* ---------- A4 sheets ---------- */
const Sheet = ({ kind, no, rows, who, children }) => { const x = office.shop.cfg.stores[0]; return html`<article class="doc"><header><div><${Mark}/><p>${office.shop.cfg.name}<br/>${x.address}<br/>${x.phone}</p></div><div class="doc-k"><h2>${kind}</h2><dl>${[['Number', no], ...rows].map(([k, v]) => html`<div key=${k}><dt>${k}</dt><dd>${v}</dd></div>`)}</dl></div></header>${who}${children}</article>`; };
const Lines = ({ head, rows }) => html`<table><thead><tr>${head.map(([h, n]) => html`<th key=${h} scope="col" class=${n ? 'n' : ''}>${h}</th>`)}</tr></thead><tbody>${rows.map((r, i) => html`<tr key=${i}>${r.map((c, k) => html`<td key=${k} class=${head[k][1] ? 'n' : ''}>${c}</td>`)}</tr>`)}</tbody></table>`;
const Foot = ({ code, text }) => html`<footer><div><p>${text}</p><p class="demo">Sample document from a demo shop. Nothing was really sold.</p></div><${Barcode} text=${code} height=${36}/></footer>`;

export function Invoice({ o }) {
  const s = office.shop.store.get(), { cfg, money } = office.shop, owed = due(o), d = o.delivery;
  return html`<${Sheet} kind="Invoice" no=${o.inv} rows=${[['Date', date(o.at, true)], o.channel === 'web' ? ['Online order', o.no] : ['Served by', o.by || ''], owed > 0 && o.pay === 'account' ? ['Pay before', date(o.due || o.at + 30 * DAY, true)] : [owed > 0 ? 'Pay by' : 'Paid by', PAY[o.pay]]]} who=${html`<div class="doc-2"><section class="doc-w"><h2>Sold to</h2><p><b>${o.customer.name}</b>${o.customer.phone && html`<br/>${o.customer.phone}`}${d.method === 'courier' && html`<br/>${d.address}, ${d.district}`}</p></section>${owed > 0 && ['bank', 'account'].includes(o.pay) && s.settings.bank && html`<section class="doc-w pay-to"><h2>Pay by transfer to</h2><p>${s.settings.bank}</p><p>Reference <b>${o.channel === 'web' ? o.no : o.inv}</b></p></section>`}</div>`}>
    <${Lines} head=${[['Code'], ['Item'], ['Qty', 1], ['Price', 1], ['Amount', 1]]} rows=${o.lines.map(l => [l.sku, html`${l.name}${(l.note || l.offers?.length > 0) && html`<small>${[l.note, ...(l.offers || [])].filter(Boolean).join(', ')}</small>`}`, num(l.qty), num(l.list), num(l.amount)])}/>
    <dl class="doc-t">${o.saving > 0 && html`<div><dt>Normal price</dt><dd>${num(o.gross)}</dd></div><div><dt>Discounts</dt><dd>−${num(o.saving)}</dd></div>`}${(o.fee > 0 || d.method === 'courier') && html`<div><dt>Delivery</dt><dd>${o.fee ? num(o.fee) : 'Free'}</dd></div>`}<div class="g"><dt>Total</dt><dd>${money(o.total)}</dd></div>${o.vat > 0 && html`<div><dt>Includes ${s.settings.vat}% VAT</dt><dd>${num(o.vat)}</dd></div>`}${o.returned > 0 && html`<div><dt>Returned</dt><dd>−${num(o.returned)}</dd></div>`}<div><dt>${owed > 0 ? 'To pay' : 'Paid'}</dt><dd>${num(owed > 0 ? owed : o.paid)}</dd></div></dl>
    <${Foot} code=${o.inv} text=${s.settings.footer}/><//>`;
}
export const printInvoice = o => printOut(html`<div class="p-a4"><${Invoice} o=${o}/></div>`);

export const CreditNote = ({ r }) => html`<${Sheet} kind="Credit note" no=${r.no} rows=${[['Date', date(r.at, true)], ['For invoice', r.inv], ['Refunded by', r.refund === 'credit' ? 'Store credit' : r.refund === 'cash' ? 'Cash' : r.refund === 'bank' ? 'Bank transfer' : 'Card']]} who=${html`<section class="doc-w"><h2>Refund to</h2><p><b>${r.customer}</b><br/>${r.reason}</p></section>`}>
  <${Lines} head=${[['Code'], ['Item'], ['Qty', 1], ['Goes to'], ['Amount', 1]]} rows=${r.lines.map(l => [l.sku, l.name, num(l.qty), l.restock ? 'Back on the shelf' : 'Not for resale', num(l.amount)])}/><dl class="doc-t"><div class="g"><dt>Refund</dt><dd>${office.shop.money(r.total)}</dd></div><div><dt>Includes ${office.shop.store.get().settings.vat}% VAT</dt><dd>${num(vatInside(r.total, office.shop.store.get().settings.vat))}</dd></div></dl><${Foot} code=${r.no} text=${`Returned to ${r.by}`}/><//>`;
export const printCredit = r => printOut(html`<div class="p-a4"><${CreditNote} r=${r}/></div>`);

export const GoodsNote = ({ g, cost = true }) => html`<${Sheet} kind="Goods received" no=${g.no} rows=${[['Date', date(g.at, true)], ['Supplier bill', g.ref || 'None'], ['Received by', g.by]]} who=${html`<section class="doc-w"><h2>Supplier</h2><p><b>${g.supplier}</b></p></section>`}>
  <${Lines} head=${[['Code'], ['Item'], ['Qty', 1], ...(cost ? [['Cost each', 1], ['Amount', 1]] : [])]} rows=${g.lines.map(l => [l.sku, l.name, num(l.qty), ...(cost ? [num(l.cost), num(l.cost * l.qty)] : [])])}/>
  <dl class="doc-t"><div><dt>Items</dt><dd>${num(sum(g.lines, l => l.qty))}</dd></div>${cost && html`<div class="g"><dt>Total cost</dt><dd>${office.shop.money(g.total)}</dd></div>`}</dl><${Foot} code=${g.no} text="Checked against the supplier’s bill."/><//>`;
export const printGoods = (g, cost) => printOut(html`<div class="p-a4"><${GoodsNote} g=${g} cost=${cost}/></div>`);

/* ---------- shelf and box labels, 24 to an A4 sheet ---------- */
export const Label = ({ p }) => html`<div class="lab"><b>${p.name}</b><strong><small>${office.shop.cfg.currency}</small>${num(office.shop.offer(p).price)}</strong><${Barcode} text=${p.sku} height=${26}/></div>`;
export const printLabels = list => printOut(html`<div class="p-labels">${list.flatMap(([p, n]) => Array.from({ length: n }, (_, i) => html`<${Label} key=${p.id + i} p=${p}/>`))}</div>`);
