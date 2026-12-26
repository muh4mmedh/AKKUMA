/* Paper: what every page is printed on. Each weekday's price list has its own colour, and the ring on the front page changes it. */
import { colombo } from '../shop-core/format.js';
import { calm } from '../shop-core/ui.js';

export const DAYS = [['Sunday', 'pink', 352], ['Monday', 'green', 150], ['Tuesday', 'blue', 235], ['Wednesday', 'orange', 52], ['Thursday', 'turquoise', 190], ['Friday', 'violet', 305], ['Saturday', 'lime', 124]];
export const today = () => DAYS[colombo().wd];
const NAMES = [[18, 'pink'], [38, 'coral'], [68, 'orange'], [88, 'amber'], [112, 'yellow'], [134, 'lime'], [170, 'green'], [212, 'turquoise'], [262, 'blue'], [325, 'violet'], [361, 'pink']];
export const nameOf = h => NAMES.find(([top]) => h < top)[1];

/* Screens cannot show every hue equally bright. For each one, find a light paper that still has strong colour, so black ink always reads well. */
function rgb(L, C, h) {
  const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180);
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
}
function strongest(L, h) { let lo = 0, hi = .4; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; rgb(L, m, h).every(v => v >= 0 && v <= 1) ? lo = m : hi = m; } return lo; }
const STEP = 5, LIGHT = Array.from({ length: 360 / STEP }, (_, i) => { let best = -1, at = 0; for (let L = .905; L >= .755; L -= .005) { const v = Math.min(.16, strongest(L, i * STEP)) + .35 * L; if (v > best + 1e-9) { best = v; at = L; } } return at; });
const EVEN = LIGHT.map((_, i) => { let t = 0, n = 0; for (let d = -3; d <= 3; d++) { const w = 4 - Math.abs(d); t += LIGHT[(i + d + LIGHT.length) % LIGHT.length] * w; n += w; } return t / n; });   // neighbours blend, so turning the ring never jumps
export function tone(h) { const x = h / STEP, i = Math.floor(x), L = EVEN[i % EVEN.length] + (EVEN[(i + 1) % EVEN.length] - EVEN[i % EVEN.length]) * (x - i); return [+L.toFixed(3), +Math.min(.185, strongest(L, h) * .97).toFixed(3)]; }
export const hex = h => '#' + rgb(...tone(h), h).map(v => Math.round(255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055)).toString(16).padStart(2, '0')).join('');

/* ---------- the colour in use ---------- */
const KEY = 'orbyte:paper', subs = new Set();
let hue = today()[2], run = 0, mine = false;               // mine: the visitor chose this colour
try { const k = JSON.parse(sessionStorage.getItem(KEY)); if (k) { hue = k[0]; mine = true; } } catch { /* private window: today's colour is fine */ }

function draw(h) {
  hue = ((Math.round(h * 2) / 2) % 360 + 360) % 360;
  const [L, C] = tone(hue), r = document.documentElement.style;
  r.setProperty('--h', hue); r.setProperty('--pl', L); r.setProperty('--pc', C);
  subs.forEach(f => f());
}
const settle = () => { document.querySelector('meta[name=theme-color]')?.setAttribute('content', hex(hue)); };
export const paper = {
  get: () => hue,
  mine: () => mine,
  sub: f => { subs.add(f); return () => subs.delete(f); },
  set(h, keep = true) { cancelAnimationFrame(run); mine = keep; draw(h); settle(); if (keep) try { sessionStorage.setItem(KEY, JSON.stringify([hue, ...tone(hue)])); } catch { /* it still works until the tab closes */ } },
  /* Turn smoothly by `turn` degrees. With no animations allowed, it jumps. */
  spin(turn, ms = 600, done = () => {}) {
    cancelAnimationFrame(run); const from = hue, to = from + turn;
    if (calm()) { draw(to); settle(); done(); return; }
    const t0 = performance.now(), step = t => { const k = Math.min(1, (t - t0) / ms), e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; draw(from + turn * e); if (k < 1) run = requestAnimationFrame(step); else { settle(); done(); } };
    run = requestAnimationFrame(step);
  },
  home() { mine = false; const d = (today()[2] - hue + 540) % 360 - 180; try { sessionStorage.removeItem(KEY); } catch { /* nothing stored */ } paper.spin(d); },
};
draw(hue); settle();
