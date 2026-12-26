/* The one idea behind Lumora: the shop is lit by the time of day in Colombo.
   The light follows the clock until the visitor moves the sun, and "Back to now" lets it follow the clock again. */
import { colombo, clock } from '../shop-core/format.js';

export const DAWN = 6, DUSK = 22;
const KEY = 'lumora:hour', subs = new Set();
const between = (x, a, b) => Math.min(b, Math.max(a, x));
const box = (() => { try { return sessionStorage; } catch { return null; } })();       // private windows may refuse
const kept = box?.getItem(KEY);
let hour = kept ? between(+kept, DAWN, DUSK) : null;

export const nowHour = () => colombo().mins / 60;
export const sun = {
  get: () => hour,
  at: () => hour ?? nowHour(),
  set(h) {
    hour = h === null ? null : between(h, DAWN, DUSK);
    try { if (hour === null) box?.removeItem(KEY); else box?.setItem(KEY, hour); } catch { /* nothing to keep it in */ }
    paint(); subs.forEach(f => f());
  },
  sub(f) { subs.add(f); return () => subs.delete(f); },
};

/* The page itself has three lights. index.html sets the first one before anything is drawn. */
export const part = h => h < 6.3 || h >= 18.4 ? 'night' : h >= 16.5 ? 'golden' : 'day';
export const LIGHT = { day: 'daylight', golden: 'late afternoon', night: 'lamplight' };
const BAR = { day: '#F4F7FA', golden: '#F7E6E4', night: '#0B1826' };
export function paint() {
  const p = part(sun.at()); document.documentElement.dataset.light = p;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR[p]);
}
export const say = h => clock(Math.round(h * 4) * 15);

/* How the photographed desk looks at a given hour. d: how dark, n: how blue the dark is, g: low sun, l: lamp, s: light from the laptop screen. */
const KEYS = [
  { h: 6, d: .62, n: .8, g: .35, l: .9, s: .5 }, { h: 6.6, d: .4, n: .55, g: .7, l: 0, s: .15 }, { h: 7.6, d: 0, n: .4, g: .12, l: 0, s: 0 }, { h: 9, d: 0, n: 0, g: 0, l: 0, s: 0 },
  { h: 16, d: 0, n: 0, g: 0, l: 0, s: 0 }, { h: 17.6, d: .3, n: 0, g: .85, l: 0, s: .06 }, { h: 18.2, d: .5, n: .3, g: .7, l: 0, s: .25 }, { h: 18.5, d: .72, n: .7, g: .3, l: .95, s: .6 }, { h: 19.3, d: .92, n: 1, g: 0, l: 1, s: 1 }, { h: 22, d: .95, n: 1, g: 0, l: 1, s: 1 },
];
export function scene(h) {
  h = between(h, KEYS[0].h, KEYS[KEYS.length - 1].h);
  const i = Math.max(0, KEYS.findIndex(k => k.h >= h) - 1), a = KEYS[i], b = KEYS[i + 1], t = (h - a.h) / (b.h - a.h), v = k => +(a[k] + (b[k] - a[k]) * t).toFixed(3);
  return { d: v('d'), n: v('n'), g: v('g'), l: v('l'), s: v('s'), dark: v('d') > .52 };
}
/* Outside 6 am to 10 pm the desk simply stays in lamplight. */
export const deskHour = h => h < DAWN || h > DUSK ? DUSK : h;
