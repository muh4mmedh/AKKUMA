/* Paper: what every page is printed on. Each weekday's price list has its own colour, and the ring on the front page changes it. */
import { colombo } from '../shop-core/format.js';
import { calm } from '../shop-core/ui.js';

export const DAYS = [['Sunday', 'pink', 352], ['Monday', 'green', 150], ['Tuesday', 'blue', 235], ['Wednesday', 'orange', 52], ['Thursday', 'turquoise', 190], ['Friday', 'violet', 305], ['Saturday', 'lime', 124]];
export const today = () => DAYS[colombo().wd];
const NAMES = [[18, 'pink'], [38, 'coral'], [68, 'orange'], [88, 'amber'], [112, 'yellow'], [134, 'lime'], [170, 'green'], [212, 'turquoise'], [262, 'blue'], [325, 'violet'], [361, 'pink']];
export const nameOf = h => NAMES.find(([top]) => h < top)[1];

/* Screens cannot show every hue equally bright. For each one, find the lightest paper that still has strong colour, so black ink always reads well. */
function rgb(L, C, h) {
  const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180);
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
}
function strongest(L, h) { let lo = 0, hi = .4; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; rgb(L, m, h).every(v => v >= 0 && v <= 1) ? lo = m : hi = m; } return lo; }
export function tone(h) { let L = .905; while (L > .76 && strongest(L, h) < .15) L -= .005; return [+L.toFixed(3), +Math.min(.185, strongest(L, h) * .97).toFixed(3)]; }
export const hex = h => '#' + rgb(...tone(h), h).map(v => Math.round(255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055)).toString(16).padStart(2, '0')).join('');

/* ---------- the colour in use ---------- */
const KEY = 'orbyte:paper', subs = new Set();
let hue = today()[2], run = 0;
try { const k = JSON.parse(sessionStorage.getItem(KEY)); if (k) hue = k[0]; } catch { /* private window: today's colour is fine */ }

function draw(h) {
  hue = ((Math.round(h * 2) / 2) % 360 + 360) % 360;
  const [L, C] = tone(hue), r = document.documentElement.style;
  r.setProperty('--h', hue); r.setProperty('--pl', L); r.setProperty('--pc', C);
  subs.forEach(f => f());
}
const settle = () => { document.querySelector('meta[name=theme-color]')?.setAttribute('content', hex(hue)); };
export const paper = {
  get: () => hue,
  sub: f => { subs.add(f); return () => subs.delete(f); },
  set(h, keep = true) { cancelAnimationFrame(run); draw(h); settle(); if (keep) try { sessionStorage.setItem(KEY, JSON.stringify([hue, ...tone(hue)])); } catch { /* it still works until the tab closes */ } },
  /* Turn smoothly by `turn` degrees. With no animations allowed, it jumps. */
  spin(turn, ms = 600, done = () => {}) {
    cancelAnimationFrame(run); const from = hue, to = from + turn;
    if (calm()) { draw(to); settle(); done(); return; }
    const t0 = performance.now(), step = t => { const k = Math.min(1, (t - t0) / ms), e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; draw(from + turn * e); if (k < 1) run = requestAnimationFrame(step); else { settle(); done(); } };
    run = requestAnimationFrame(step);
  },
  home() { const d = (today()[2] - hue + 540) % 360 - 180; try { sessionStorage.removeItem(KEY); } catch { /* nothing stored */ } paper.spin(d); },
};
paper.set(hue, false);
