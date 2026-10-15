// The story device: one red comma, one instance, never blinking out once it exists.
//
//   typed into the config (intro) -> knocked out on "push", falls and lands on the eye line
//   -> rides every lyric line as its comma (or rests after a line with none), hopping between
//      slots along an arc (tr-path-relay) -> floods the frame on "comma" (the one flood) and
//      returns, shrinking, into the config's empty slot (landing 2) -> rides the card, then the
//      terminal it morphs into -> flies into the end-card mark and slips, one more time.
//
// deviceAt(f) is a pure function of the frame; Comma.tsx draws it (with analytic motion blur).
import { C } from '../brand/tokens';
import { E, clamp, hitPulse, lmix, mix, prog, squash } from '../lib/anim';
import { mixColor } from '../lib/color';
import { BEATS, DOWN, LINES } from '../song';
import { ACT, CUE, SLIP } from '../timeline';
import { cardPose, cardSlotScreen, CODE, MORPH, termSlotScreen } from './containers';
import { endMarkSlot } from './endcard';
import { layoutLine } from './layout';
import { creep, drift, drumRun, drumTurn, DRUM, hopStart, isDrum } from './timing';
import { TYPED_COMMA } from './typing';

export type Dev = {
  on: boolean;
  x: number; // slot baseline-left, screen px
  y: number;
  em: number; // px per em of the glyph
  rot: number; // deg, about the head
  sx: number; // squash along x / y (landings)
  sy: number;
  color: string;
  brushed: number; // 0..1 satin texture on the face at hero scale
};

const HOSTS_FIRST = 1;
const HOSTS_LAST = 42;

/** Line i's slot on screen at frame f (creep, and the drum's rotation for chorus lines). */
export const lineSlot = (i: number, f: number) => {
  const L = layoutLine(i);
  const k = creep(i, f);
  const x = L.cx + (L.slot.x - L.cx) * k + drift(i, f);
  let y = L.cy + (L.slot.y - L.cy) * k;
  if (isDrum(i)) {
    // On the drum, a line's offset from the axis follows its angle.
    const a = clamp((i - drumRun(i).a - drumTurn(i, f)) * DRUM.step, -1.45, 1.45);
    const dy = y - L.cy;
    y = L.cy + DRUM.r * Math.sin(a) + dy * Math.cos(a);
  }
  return { x, y, em: L.size * k };
};

const hopDur = (d: number) => Math.round(clamp(d / 34, 16, 28));
const arc = (ax: number, ay: number, bx: number, by: number, t: number) => {
  // Quadratic arc lifted above the chord by a quarter of its length (never through text: it rises over it).
  const lift = Math.hypot(bx - ax, by - ay) * 0.25;
  const cx = (ax + bx) / 2, cy = Math.min(ay, by) - lift;
  const u = 1 - t;
  return { x: u * u * ax + 2 * u * t * cx + t * t * bx, y: u * u * ay + 2 * u * t * cy + t * t * by };
};

/** The resting comma keeps time: a pulse on every downbeat and a breath on the other beats (the song's clock through the holds). */
const lastBeat = (f: number) => { let i = -1; for (let k = 0; k < BEATS.length && BEATS[k] <= f; k++) i = k; return i; };
export const tickAt = (f: number) => { const i = lastBeat(f); return i < 0 ? 0 : (i % 4 === DOWN ? 0.08 : 0.03) * hitPulse(f - BEATS[i], 2, 6); };
const ticking = (d: Dev, f: number): Dev => { const k = 1 + tickAt(f); return { ...d, sx: d.sx * k, sy: d.sy * k }; };

const color = (f: number) => mixColor(C.accent, C.accentDay, prog(f, CUE.dawn, CUE.dawn + 24, E.smooth));
const base = (f: number, x: number, y: number, em: number): Dev => ({ on: true, x, y, em, rot: 0, sx: 1, sy: 1, color: color(f), brushed: 0 });
const OFF: Dev = { on: false, x: 0, y: 0, em: 1, rot: 0, sx: 1, sy: 1, color: C.accent, brushed: 0 };

export const deviceAt = (f: number): Dev => {
  // A. Not typed yet.
  if (f < TYPED_COMMA) return OFF;
  // B. In the config card, until "push".
  if (f < CUE.push) {
    const p = cardPose(f)!;
    const s = cardSlotScreen(p);
    const d = base(f, s.x, s.y, s.em);
    // It is typed like a key: arrives at 1.3x and settles over 8 f.
    const k = lmix(1.3, 1, prog(f, TYPED_COMMA, TYPED_COMMA + 8, E.out));
    return ticking({ ...d, sx: k, sy: k }, f);
  }
  // C. Knocked loose: it falls and lands as line 1's resting comma (landing 1).
  if (f < CUE.land) {
    const s0 = cardSlotScreen(cardPose(CUE.push - 1)!);
    const s1 = lineSlot(HOSTS_FIRST, CUE.land);
    const t = prog(f, CUE.push, CUE.land, E.linear);
    const x = mix(s0.x, s1.x, E.smooth(t));
    const y = mix(s0.y, s1.y, t * t) - 120 * t * (1 - t); // a small pop up, then gravity
    const d = base(f, x, y, lmix(s0.em, s1.em, t));
    return { ...d, rot: -360 * (1 - E.out(t)) };
  }
  // E. The flood, and the return home (bridge).
  if (f >= CUE.flood - 1 && f < CUE.home + 12) {
    const s42 = lineSlot(HOSTS_LAST, CUE.flood - 1);
    const big = s42.em * 150; // the head (r 0.078 em) then covers the frame's diagonal
    const g = prog(f, CUE.flood - 1, CUE.flood + 17, E.in);
    const r = prog(f, CUE.flood + 25, CUE.home, E.out);
    const card = cardSlotScreen(cardPose(f)!);
    // Head centred on the frame while it is huge.
    const cx = (em: number) => 960 - 0.226 * em, cy = (em: number) => 540 + 0.04 * em;
    let em: number, x: number, y: number;
    if (r <= 0) {
      em = lmix(s42.em, big, g);
      x = mix(s42.x, cx(em), E.smooth(g));
      y = mix(s42.y, cy(em), E.smooth(g));
    } else {
      em = lmix(big, card.em, r);
      x = mix(cx(em), card.x, r);
      y = mix(cy(em), card.y, r);
    }
    const sq = squash(f - CUE.home);
    return { ...base(f, x, y, em), sx: sq.across, sy: sq.along, brushed: clamp((em / s42.em - 8) / 20) };
  }
  // F. Home in the card (bridge rest, pinned through the final chorus).
  if (f >= CUE.home && f < MORPH.from) {
    const s = cardSlotScreen(cardPose(f)!);
    return ticking(base(f, s.x, s.y, s.em), f);
  }
  // G. The card morphs into the terminal; the comma rides into the diff line of the fix.
  if (f >= MORPH.from && f < ACT.end.from + 10) {
    const s = termSlotScreen(f);
    return ticking(base(f, s.x, s.y, s.em), f);
  }
  // H. End card: flies into the mark, then slips on SLIP (the bookend).
  if (f >= ACT.end.from + 10) {
    const a = termSlotScreen(ACT.end.from + 10);
    const m = endMarkSlot(f);
    const t = prog(f, ACT.end.from + 10, ACT.end.from + 58, E.inOut);
    const p = arc(a.x, a.y, m.x, m.y, t);
    const slip = prog(f, SLIP, SLIP + 26, E.in);
    const d = base(f, p.x, p.y + slip * 0.07 * m.em, lmix(a.em, m.em, t));
    return ticking({ ...d, rot: 16 * slip }, f);
  }
  // D. Riding the lyric lines 1..42, hopping between slots.
  let i = HOSTS_FIRST;
  for (let k = HOSTS_FIRST + 1; k <= HOSTS_LAST; k++) if (f >= hopStart(k)) i = k;
  const h = i > HOSTS_FIRST ? hopStart(i) : -1;
  const to = lineSlot(i, f);
  if (i > HOSTS_FIRST) {
    const from = lineSlot(i - 1, h);
    const dur = hopDur(Math.hypot(to.x - from.x, to.y - from.y));
    if (f < h + dur) {
      const t = prog(f, h, h + dur, E.inOut);
      const p = arc(from.x, from.y, to.x, to.y, t);
      return base(f, p.x, p.y, lmix(from.em, to.em, t));
    }
  }
  if (i === HOSTS_FIRST) {
    const sq = squash(f - CUE.land);
    return ticking({ ...base(f, to.x, to.y, to.em), sx: sq.across, sy: sq.along }, f);
  }
  return ticking(base(f, to.x, to.y, to.em), f);
};

/** Is the device's slot inside a lyric line (so that line must not draw its own comma there)? */
export const hostsLine = (i: number) => i >= HOSTS_FIRST && i <= HOSTS_LAST;
export { CODE, LINES };
