// Per-line timing derived from the sung frames: entrances, the reading-order exit, the creep, and
// the chorus drum. Pure functions of the frame (no React), shared by the lyric renderer and the
// device so the comma always agrees with the words around it.
import { spr, SPR } from '../lib/anim';
import { LINES } from '../song';
import { exitOf, TOTAL } from '../timeline';
import { layoutLine, MODE } from './layout';

/** Word reveal: it starts 3 f before its sung frame, so it is ~70% in (and readable) on the syllable. */
export const WORD_LEAD = 3;
export const WORD_DUR = 26;

export const isDrum = (i: number) => MODE[i] === 'drum';
const runStart = (i: number) => { let k = i; while (k > 0 && isDrum(k - 1)) k--; return k; };
const runEnd = (i: number) => { let k = i; while (k + 1 < LINES.length && isDrum(k + 1)) k++; return k; };

/** Exit schedule of line i: reading order, 10 f per word, stagger fitted so it clears before the next line sings. */
export const exitPlan = (i: number) => {
  const n = LINES[i].words.length;
  const x = exitOf(i);
  const next = i + 1 < LINES.length ? LINES[i + 1].in : TOTAL;
  const span = Math.max(10, Math.min(30, next - x - 4));
  const st = n > 1 ? Math.min(4, (span - 10) / (n - 1)) : 0;
  return { x, st, dur: 10, cleared: Math.round(x + (n - 1) * st + 10) };
};

/** Frame from which line i is on screen at all (its first word starts), and the frame it is gone. */
export const lineSpan = (i: number) => {
  const l = LINES[i];
  const from = l.words[0][1] - WORD_LEAD - 1;
  if (isDrum(i) && i < runEnd(i)) return { from, to: drumRollAt(i + 1) + 14 };
  return { from, to: exitPlan(i).cleared };
};

/**
 * Nothing sits still > 48 f: a resting line drifts right at a constant 0.4 px/f from its first word
 * (capped at the safe margin). Horizontal only: a scale has a vertical part, and the headless shell
 * snaps vertical text positions to whole pixels, which showed as 1 px row jumps (chromium-rendering.md §15).
 */
export const DRIFT = 0.4;
export const drift = (i: number, f: number) => {
  const { from, to } = lineSpan(i);
  const L = layoutLine(i);
  // Use the whole safe width: start up to the left margin, end at the right one, at 0.2-0.4 px/f.
  const room = L.minDrift + L.maxDrift;
  const v = Math.max(0.2, Math.min(DRIFT, room / Math.max(1, to - from)));
  const start = -Math.min(L.minDrift, Math.max(0, v * (to - from) - L.maxDrift));
  return Math.min(L.maxDrift, start + v * (Math.min(Math.max(f, from), to) - from));
};
/** Kept for callers that scale about the line: lines no longer scale. */
export const creep = (_i: number, _f: number) => 1;

// ── The chorus drum ─────────────────────────────────────────────────────────────────────────
// Lines sit 0.6 rad apart on a 700 px drum; one detent roll per line, launched so it reaches the
// lock ~6 f before the line's first sung word.
export const DRUM = { step: 0.6, r: 700, lead: 16 }; // a neighbour sits ~395 px off the axis: clear of a two-row line
export const drumRollAt = (i: number) => LINES[i].in - DRUM.lead;
/** Drum position (in lines) for the run containing line i, at frame f. */
export const drumTurn = (i: number, f: number) => {
  const a = runStart(i), z = runEnd(i);
  let t = 0;
  for (let k = a + 1; k <= z; k++) t += spr(f, drumRollAt(k), SPR.detent);
  return t; // 0 = first line of the run at the axis
};
export const drumRun = (i: number) => ({ a: runStart(i), z: runEnd(i) });

/** Chorus entries: frame the giant "It works" blur-swaps into the drum's first line (just before "on"). */
export const SWAP: Record<number, number> = { 21: LINES[21].words[2][1] - 2, 45: LINES[45].words[2][1] - 2 };

/** Frame the device leaves line i-1 for line i (its hop start). It waits out the chorus's hero words. */
export const hopStart = (i: number) => (SWAP[i] !== undefined ? SWAP[i] : isDrum(i) && isDrum(i - 1) ? drumRollAt(i) : exitPlan(i - 1).cleared - 2);
