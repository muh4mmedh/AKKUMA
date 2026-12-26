/* Numbers, dates and shop hours. Sri Lanka is always UTC+5:30, with no daylight saving. */
const OFFSET = 5.5 * 3600e3;
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const num = n => Math.round(n || 0).toLocaleString('en-US');
export const compact = n => n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 1 : 2).replace(/\.?0+$/, '')}M` : n >= 1e4 ? `${Math.round(n / 1e3)}K` : num(n);

/* The moment `ts` as a clock in Colombo. */
export function colombo(ts = Date.now()) {
  const d = new Date(ts + OFFSET);
  return { y: d.getUTCFullYear(), mo: d.getUTCMonth(), d: d.getUTCDate(), wd: d.getUTCDay(), h: d.getUTCHours(), m: d.getUTCMinutes(), s: d.getUTCSeconds(), mins: d.getUTCHours() * 60 + d.getUTCMinutes() };
}
export const dayStart = (ts = Date.now()) => Math.floor((ts + OFFSET) / 864e5) * 864e5 - OFFSET;
export const DAY = 864e5;

const two = n => String(n).padStart(2, '0');
export const clock = mins => { const h = Math.floor(mins / 60) % 24, m = Math.round(mins % 60); return `${h % 12 || 12}${m ? ':' + two(m) : ''} ${h >= 12 ? 'pm' : 'am'}`; };
export const time = ts => { const c = colombo(ts); return `${c.h % 12 || 12}:${two(c.m)} ${c.h >= 12 ? 'pm' : 'am'}`; };
export const date = (ts, year = false) => { const c = colombo(ts); return `${c.d} ${MONTHS[c.mo].slice(0, 3)}${year ? ' ' + c.y : ''}`; };
export const longDate = ts => { const c = colombo(ts); return `${DAYS[c.wd]} ${c.d} ${MONTHS[c.mo]} ${c.y}`; };
export const weekday = ts => DAYS[colombo(ts).wd];
export function when(ts, now = Date.now()) {
  const days = Math.round((dayStart(now) - dayStart(ts)) / DAY);
  return days === 0 ? `Today, ${time(ts)}` : days === 1 ? `Yesterday, ${time(ts)}` : `${date(ts)}, ${time(ts)}`;
}
/* For <input type="date">: Colombo calendar day to and from a timestamp. */
export const toDateInput = ts => { if (!ts) return ''; const c = colombo(ts); return `${c.y}-${two(c.mo + 1)}-${two(c.d)}`; };
export const fromDateInput = s => s ? Date.parse(s + 'T00:00:00Z') - OFFSET : null;

/* Opening hours: hours[weekday] = [open, close] in minutes, or null when closed. Sunday is 0. */
export function openState(hours, now = Date.now()) {
  const c = colombo(now), today = hours[c.wd];
  if (today && c.mins >= today[0] && c.mins < today[1]) return { open: true, text: `Open now, until ${clock(today[1])}` };
  if (today && c.mins < today[0]) return { open: false, text: `Opens today at ${clock(today[0])}` };
  for (let i = 1; i <= 7; i++) {
    const h = hours[(c.wd + i) % 7];
    if (h) return { open: false, text: `Opens ${i === 1 ? 'tomorrow' : DAYS[(c.wd + i) % 7]} at ${clock(h[0])}` };
  }
  return { open: false, text: 'Closed' };
}
export const hoursLines = hours => {
  const out = [], order = [1, 2, 3, 4, 5, 6, 0];
  for (const d of order) {
    const h = hours[d], t = h ? `${clock(h[0])} to ${clock(h[1])}` : 'Closed', last = out[out.length - 1];
    if (last && last.t === t) last.b = d; else out.push({ a: d, b: d, t });
  }
  return out.map(x => [x.a === x.b ? DAYS[x.a] : `${DAYS[x.a]} to ${DAYS[x.b]}`, x.t]);
};

/* “3 years” as it reads in front of a noun: a 3-year warranty. */
export const lasting = t => t.replace(/^(\d+) (year|month|week|day)s?$/i, '$1-$2');
/* Today and yesterday inside a sentence. */
export const midway = t => t.replace(/^(Today|Yesterday)\b/, w => w.toLowerCase());
/* A department inside a sentence: “gaming and office PCs”. A first word with capitals of its own, like PC or Wi-Fi, keeps them. */
export const inside = name => /^[A-Z][a-z]*(\s|$)/.test(name) ? name[0].toLowerCase() + name.slice(1) : name;
/* An address with its district, unless the address already ends with it: “Hospital Road, Jaffna”, “Galle Road, Colombo 03”. */
export const whereTo = ({ address = '', district = '' }) => !district || new RegExp(`(^|[\\s,])${district}(\\s+\\d+)?[\\s.,]*$`, 'i').test(address) ? address : `${address}, ${district}`;

/* Forgiving search: every word must appear somewhere. */
export const matches = (text, q) => { const t = text.toLowerCase(); return q.toLowerCase().split(/\s+/).filter(Boolean).every(w => t.includes(w)); };
export const plural = (n, one, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`;
export const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
