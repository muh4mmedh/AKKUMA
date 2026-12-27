/* The repair bench: every job in the column for the step it has reached. */
import { html, useState, useEffect, useTitle, Icon, Field, Dialog, cx, toast, useMistakes, tied } from '../ui.js';
import { REPAIR_STEPS } from '../store.js';
import { when, num } from '../format.js';
import { office, useShop, act, money, Page, number } from './parts.js';

export function Repairs({ route }) {
  const s = useShop(), [open, setOpen] = useState(null), [add, setAdd] = useState(route.q.get('new') === '1'), job = s.repairs.find(r => r.no === open); useTitle(`Repairs, ${office.shop.cfg.name} back office`);
  return html`<${Page} class="bench" title="Repairs" sub="Customers follow each job on the shop’s tracking page." actions=${html`<button type="button" class="btn main" onClick=${() => setAdd(true)}><${Icon} name="plus" size=${20}/>Book one in</button>`}>
    <ol class="cols">${REPAIR_STEPS.map((t, i) => { const l = s.repairs.filter(r => r.step === i); return html`<li key=${t}><h2>${t}<span>${l.length || ''}</span></h2><ul>${l.map(r => html`<li key=${r.no}><button type="button" onClick=${() => setOpen(r.no)}><b>${tied(r.item)}</b><span>${r.customer}</span><small>${r.no}<br/>${when(r.notes[0]?.at || r.at)}</small>${r.quote > 0 && html`<em>${num(r.quote)}</em>`}</button>${i < 4 && html`<button type="button" class="iconbtn" aria-label=${`Move ${r.no} to ${REPAIR_STEPS[i + 1]}`} title=${REPAIR_STEPS[i + 1]} onClick=${() => act('updateRepair', { no: r.no, step: i + 1 })}><${Icon} name="right" size=${20}/></button>`}</li>`)}</ul></li>`; })}</ol>
    <${Dialog} open=${!!job} onClose=${() => setOpen(null)} class="sheet side" labelledby="job-t">${job && html`<${Job} key=${job.no} r=${job} close=${() => setOpen(null)}/>`}<//>
    <${Dialog} open=${add} onClose=${() => setAdd(false)} class="sheet side" labelledby="new-t"><${NewJob} close=${() => setAdd(false)}/><//><//>`;
}

function Job({ r, close }) {
  const [text, setText] = useState(''), [quote, setQuote] = useState(r.quote ? num(r.quote) : ''), first = r.customer.split(' ')[0];
  const save = e => { e.preventDefault(); const q = number(quote); if (act('updateRepair', { no: r.no, text: text.trim() || undefined, quote: q === null ? 0 : Math.max(0, q) })) { setText(''); toast(`Saved ${r.no}`); } };
  return html`<div class="job"><header><div><h2 id="job-t">${tied(r.item)}</h2><p>${r.no}, ${r.customer}, ${r.phone}</p></div><button type="button" class="iconbtn" aria-label="Close" autofocus onClick=${close}><${Icon} name="x" size=${22}/></button></header>${r.fault && html`<p class="job-f">“${r.fault}”</p>`}
    <div class="field"><label for="job-s">Step</label><select id="job-s" onChange=${e => act('updateRepair', { no: r.no, step: +e.target.value })}>${REPAIR_STEPS.map((t, i) => html`<option key=${t} value=${i} selected=${i === r.step}>${t}</option>`)}</select></div>
    <form onSubmit=${save}><${Field} label=${`Price for the repair (${office.shop.cfg.currency})`}>${a => html`<input ...${a} inputmode="numeric" value=${quote} onInput=${e => setQuote(e.target.value)}/>`}<//><${Field} label="Note for the customer" hint="It shows on their tracking page">${a => html`<textarea ...${a} rows="2" value=${text} onInput=${e => setText(e.target.value)}/>`}<//><div class="job-b"><button type="submit" class="btn main">Save</button><a class="btn" href=${office.shop.whatsapp(`Hi ${first}, about your ${r.item} (${r.no}): ${text.trim() || REPAIR_STEPS[r.step].toLowerCase()}.${number(quote) ? ` The repair is ${money(number(quote))}.` : ''} ${office.shop.cfg.short}`)} target="_blank" rel="noopener"><${Icon} name="whatsapp" size=${20}/>Tell ${first}</a></div></form>
    <h3>So far</h3><ul class="job-n">${r.notes.map((n, i) => html`<li key=${i}><span>${n.text}</span><small>${when(n.at)}${n.by ? `, ${n.by}` : ''}</small></li>`)}</ul></div>`;
}
function NewJob({ close }) {
  const [f, setF] = useState({ customer: '', phone: '', item: '', fault: '' }), { err, wrong, fixed } = useMistakes(), set = k => e => { setF(x => ({ ...x, [k]: e.target.value })); fixed(k); };
  const save = e => { e.preventDefault(); const r = act('addRepair', f, wrong(e.currentTarget)); if (r) { close(); toast(`Booked in ${r.no}`); } };
  return html`<div class="job"><header><h2 id="new-t">Book in a repair</h2><button type="button" class="iconbtn" aria-label="Close" onClick=${close}><${Icon} name="x" size=${22}/></button></header><form onSubmit=${save} novalidate><${Field} label="What did they bring?" error=${err.item}>${a => html`<input ...${a} autofocus value=${f.item} onInput=${set('item')} autocomplete="off"/>`}<//><${Field} label="What is wrong with it?">${a => html`<textarea ...${a} rows="3" value=${f.fault} onInput=${set('fault')}/>`}<//><div class="two"><${Field} label="Customer" error=${err.customer}>${a => html`<input ...${a} value=${f.customer} onInput=${set('customer')} autocomplete="off"/>`}<//><${Field} label="Phone">${a => html`<input ...${a} type="tel" value=${f.phone} onInput=${set('phone')} autocomplete="off"/>`}<//></div><div class="job-b"><button type="submit" class="btn main">Book it in</button></div></form></div>`;
}
