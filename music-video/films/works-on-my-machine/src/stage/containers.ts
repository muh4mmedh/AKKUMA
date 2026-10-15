// Geometry of the two containers the comma lives in: the config card (intro, bridge, final
// chorus) and the terminal it morphs into (outro). Pure functions of the frame, so the device
// can ride inside them exactly.
import { TYPE } from '../brand/tokens';
import { E, lmix, mix, prog } from '../lib/anim';
import { baselineOf, measureTracked } from '../lib/measure';
import { FONT } from '../brand/tokens';
import { LINES } from '../song';
import { ACT, CUE } from '../timeline';

// ── Config card ─────────────────────────────────────────────────────────────────────────────
export const CODE = { size: TYPE.code.size, weight: TYPE.code.weight, lead: 1.3 };
export const CONFIG_LINES = ['{', '  "host": "0.0.0.0",', '  "port": 8080', '}'];
export const CARD = { w: 840, pad: 56 };
const lh = () => CODE.size * CODE.lead;
export const cardH = () => CARD.pad * 2 + CONFIG_LINES.length * lh();
const mono = (s: string, size = CODE.size) => measureTracked(s, size, CODE.weight, 0, FONT.mono);
/** Baseline of config line r, in card px. */
export const cardBase = (r: number) => CARD.pad + r * lh() + baselineOf(CODE.size, CODE.weight, CODE.lead, FONT.mono);
/** The comma's slot in the card (baseline-left), in card px. */
export const cardSlot = () => ({ x: CARD.pad + mono('  "host": "0.0.0.0"'), y: cardBase(1) });

/** Card pose: its top-left (x, y) on screen and scale k; dim = opacity of the lines around the slot. */
export type Pose = { x: number; y: number; k: number; o: number; dim: number };
const centred = (k = 1): Pose => ({ x: 960 - (CARD.w * k) / 2, y: 330 - (cardH() * k) / 2, k, o: 1, dim: 1 });
const pinned = (): Pose => ({ x: 96, y: 64, k: 0.4, o: 1, dim: 1 });
const lerpPose = (a: Pose, b: Pose, t: number): Pose => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), k: lmix(a.k, b.k, t), o: mix(a.o, b.o, t), dim: mix(a.dim, b.dim, t) });
const lifted = (p: Pose, dy: number): Pose => ({ ...p, y: p.y + dy });

/** Scale pose p by s about screen point (ax, ay). */
const about = (p: Pose, s: number, ax: number, ay: number): Pose => ({ ...p, x: ax + (p.x - ax) * s, y: ay + (p.y - ay) * s, k: p.k * s });

export const BRIDGE = {
  in: CUE.wait - 14, // the card drops back in for "Wait..."
  push: LINES[42].words[1][1] - 4, // the isolating push starts on "there's"
  rebuild: CUE.rebuild - 10, // pinned top-left as the image layers take the stage
};

/** The card's pose at frame f, or null when it is not on screen. */
export const cardPose = (f: number): Pose | null => {
  // Intro: centred from frame 0; pushed up and off on "push".
  if (f < CUE.push + 20) {
    const q = prog(f, CUE.push - 1, CUE.push + 19, E.in);
    // A slow push from frame 0 so the opening is never still (hook): 0.94 -> 1.0 by the first sung word.
    return lifted(centred(lmix(1.08, 1.16, prog(f, 0, LINES[0].in, E.linear))), -q * 760);
  }
  if (f < BRIDGE.in) return null;
  // Bridge: drops in, the isolating push into the slot, back out once the comma is home, then pinned.
  if (f < ACT.outro.from) {
    const drop = prog(f, BRIDGE.in, BRIDGE.in + 28, E.out);
    let p = lifted(centred(), (1 - drop) * -760);
    const s0 = cardSlot();
    const ax = p.x + s0.x * p.k, ay = p.y + s0.y * p.k;
    const dive = prog(f, BRIDGE.push, CUE.flood, E.smooth) * (1 - prog(f, CUE.home + 10, CUE.home + 50, E.cam));
    p = about(p, lmix(1, 2.1, dive), ax, ay);
    p.dim = 1 - 0.7 * dive;
    const pin = prog(f, BRIDGE.rebuild, BRIDGE.rebuild + 34, E.whip);
    return pin > 0 ? lerpPose(p, pinned(), pin) : p;
  }
  // Outro: the pinned card is the container that morphs into the terminal (terminalRect).
  return null;
};

/** The device's slot inside the card at frame f, screen px, plus its em in px. */
export const cardSlotScreen = (p: Pose) => {
  const s = cardSlot();
  return { x: p.x + s.x * p.k, y: p.y + s.y * p.k, em: CODE.size * p.k };
};

// ── Terminal (the card's next role) ─────────────────────────────────────────────────────────
export const TERM = { x: 260, y: 150, w: 1400, h: 470, pad: 48, size: 40, lead: 1.5 };
export const MORPH = { from: ACT.outro.from - 4, dur: 34 };
export const TERM_PIN = { from: CUE.dawn - 6, dur: 34 };
export type Rect = { x: number; y: number; w: number; h: number; r: number; k: number };

/** The container rect during the outro: pinned card -> terminal (morph) -> pinned terminal (dawn). */
export const terminalRect = (f: number): Rect => {
  const pc = pinned();
  const from: Rect = { x: pc.x, y: pc.y, w: CARD.w * pc.k, h: cardH() * pc.k, r: 24 * pc.k, k: pc.k };
  const full: Rect = { x: TERM.x, y: TERM.y, w: TERM.w, h: TERM.h, r: 22, k: 1 };
  const pinK = 0.45;
  const pin: Rect = { x: 96, y: 64, w: TERM.w * pinK, h: TERM.h * pinK, r: 22 * pinK, k: pinK };
  const m = prog(f, MORPH.from, MORPH.from + MORPH.dur, E.whip);
  const d = prog(f, TERM_PIN.from, TERM_PIN.from + TERM_PIN.dur, E.whip);
  const lerp = (a: Rect, b: Rect, t: number): Rect => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), w: mix(a.w, b.w, t), h: mix(a.h, b.h, t), r: mix(a.r, b.r, t), k: lmix(a.k, b.k, t) });
  // While it is full size the terminal pushes in slowly about its centre (typing has pauses).
  const kk = Math.exp(0.0003 * Math.max(0, f - (MORPH.from + MORPH.dur)));
  const fullK: Rect = { x: TERM.x + (TERM.w * (1 - kk)) / 2, y: TERM.y + (TERM.h * (1 - kk)) / 2, w: TERM.w * kk, h: TERM.h * kk, r: 22, k: kk };
  const pinFrom = TERM_PIN.from;
  const kPin = Math.exp(0.0003 * Math.max(0, pinFrom - (MORPH.from + MORPH.dur)));
  const fullAtPin: Rect = { x: TERM.x + (TERM.w * (1 - kPin)) / 2, y: TERM.y + (TERM.h * (1 - kPin)) / 2, w: TERM.w * kPin, h: TERM.h * kPin, r: 22, k: kPin };
  return d > 0 ? lerp(fullAtPin, pin, d) : m < 1 ? lerp(from, full, m) : fullK;
};

/** Terminal line baselines (terminal px at k = 1). Line 0 is the diff of the fix. */
export const termBase = (r: number) => TERM.pad + r * TERM.size * TERM.lead + baselineOf(TERM.size, CODE.weight, TERM.lead, FONT.mono);
export const DIFF = '+  "host": "0.0.0.0"';
/** The comma's slot in the terminal's diff line, screen px, at frame f. */
export const termSlotScreen = (f: number) => {
  const r = terminalRect(f);
  // Content is laid out at the full terminal size and scaled by k with the container.
  return { x: r.x + (TERM.pad + mono(DIFF, TERM.size)) * r.k, y: r.y + termBase(0) * r.k, em: TERM.size * r.k };
};
