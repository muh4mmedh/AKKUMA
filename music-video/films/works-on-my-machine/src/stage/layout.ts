// Lyric layout: where every word of every line sits at rest, and where the comma's slot is.
// Measured against the loaded font (call under <FontGate>), cached per line.
import { COMMA } from '../brand/Mark';
import { FONT, TYPE } from '../brand/tokens';
import { measureTracked } from '../lib/measure';
import { LINES } from '../song';
import { H, W } from '../timeline';

/** How a line is staged. eye: under a picture in the top half; center: alone; drum: chorus drum; term: typed in the terminal. */
export type Mode = 'eye' | 'center' | 'drum' | 'term';

// prettier-ignore
export const MODE: Mode[] = [
  'eye', 'eye', 'center', 'center', 'center',                                              // 0-4 intro (config card above until the push)
  'eye', 'center', 'center', 'center', 'center', 'center', 'center', 'center',             // 5-12 (swarm diagram above line 5)
  'center', 'center', 'center', 'center',                                                  // 13-16
  'center', 'center', 'center', 'eye',                                                     // 17-20 pre (merge button above line 20)
  'drum', 'drum', 'drum', 'drum', 'drum', 'drum', 'drum', 'drum', 'drum',                  // 21-29 chorus
  'center', 'center', 'center', 'center', 'center', 'center', 'center', 'center',          // 30-37 verse 2
  'center', 'center', 'center', 'center',                                                  // 38-41
  'eye', 'eye', 'eye',                                                                     // 42-44 bridge (config card, then image layers above)
  'drum', 'drum', 'drum', 'drum', 'drum', 'drum', 'drum', 'drum', 'drum',                  // 45-53 final chorus
  'term', 'term', 'eye', 'eye', 'eye', 'center', 'center',                                 // 54-60 outro
];

export type Word = {
  k: number; // index in the line
  mono: boolean; // a code word the song names (set in the mono)
  text: string; // as drawn (a comma that is the device's slot is removed)
  frame: number; // sung frame
  x: number; // left edge, frame px (at rest, before any creep)
  y: number; // baseline, frame px
  w: number; // advance width incl. a slot if this word owns it
  slot: boolean; // the device's slot follows this word
};

export type LineLayout = {
  i: number;
  mode: Mode;
  size: number;
  role: 'lyric' | 'slam';
  words: Word[];
  rows: number;
  slot: { x: number; y: number; afterK: number; inLine: boolean }; // baseline-left of the comma slot
  maxDrift: number; // furthest right drift that keeps the line inside the safe margins
  minDrift: number; // furthest left drift (as a positive number) that keeps it inside them
  cx: number; // block centre, for the creep
  cy: number;
  top: number; // block top / bottom (ink-ish), for masks
  bottom: number;
};

const cache = new Map<number, LineLayout>();
const MAX_W = 1600;
/** Left edge of a sung line: lines grow from one fixed anchor, like typing (drum lines stay centred). */
export const LEFT = 160;
/** Words the song names that are code: set in the mono, same size, so the lines carry the dev world. */
const CODEWORDS = new Set(['8080', 'docker', 'gpu', 'api', 'localhost', 'react', 'useeffect', 'readme', 'any', 'prod', 'main', '500s', 'hotfix', 'dns', "ssh'd", 'root', '.env', 'git', 'cors', 'cpu']);
const isCode = (w: string, i: number) => { const c = w.toLowerCase().replace(/^["“]+|[,.!?;:"”…—]+$/g, ''); return CODEWORDS.has(c) || (c === 'go' && i === 7); };

const centreY = (mode: Mode) => (mode === 'eye' ? 790 : mode === 'drum' ? 600 : 560);

export const layoutLine = (i: number): LineLayout => {
  const hit = cache.get(i);
  if (hit) return hit;
  const line = LINES[i];
  const mode = MODE[i];
  const role = mode === 'drum' ? 'slam' : 'lyric';
  const t = TYPE[role];
  // The device takes the line's first comma; a line without one keeps it resting after its last word.
  // Only lines 0..42 host the device; after the bridge the comma is home and lines keep their own commas.
  // Line 0 is sung while the comma is still in the config, so it keeps its own.
  const slotK = i >= 1 && i <= 42 ? line.words.findIndex(([w]) => /,["”]?$/.test(w)) : -1;
  const texts = line.words.map(([w], k) => (k === slotK ? w.replace(/,(["”]?)$/, '$1') : w));

  const monos = texts.map((s) => isCode(s, i));
  const lay = (size: number) => {
    const space = measureTracked(' ', size, t.weight, t.track);
    const ws = texts.map((s, k) => measureTracked(s, size, monos[k] ? 500 : t.weight, monos[k] ? -0.02 : t.track, monos[k] ? FONT.mono : FONT.text) + (k === slotK ? COMMA.adv * size : 0));
    const total = ws.reduce((a, b) => a + b, 0) + space * (ws.length - 1);
    // Balanced wrap into the fewest rows (<= 2) with similar widths: no orphans.
    for (let rows = 1; rows <= 2; rows++) {
      const lim = Math.min(MAX_W, (total / rows) * 1.1 + 1);
      const out: number[][] = [];
      let row: number[] = [];
      let rw = 0;
      ws.forEach((w, k) => {
        const add = (row.length ? space : 0) + w;
        if (row.length && rw + add > lim) { out.push(row); row = []; rw = 0; }
        rw += (row.length ? space : 0) + w;
        row.push(k);
      });
      out.push(row);
      const widths = out.map((r) => r.reduce((a, k) => a + ws[k], 0) + space * (r.length - 1));
      if (out.length <= rows && widths.every((w) => w <= MAX_W)) return { size, space, ws, rowsOf: out, widths };
    }
    return null;
  };
  let size = t.size;
  let res = lay(size);
  while (!res) { size *= 0.94; res = lay(size); }

  const lead = size * t.lead;
  const n = res.rowsOf.length;
  const cy = centreY(mode);
  const firstBase = cy - ((n - 1) * lead) / 2 + size * 0.34;
  const words: Word[] = [];
  res.rowsOf.forEach((r, ri) => {
    let x = mode === 'drum' ? (W - res!.widths[ri]) / 2 : LEFT;
    r.forEach((k) => {
      words.push({ k, mono: monos[k], text: texts[k], frame: line.words[k][1], x, y: firstBase + ri * lead, w: res!.ws[k], slot: k === slotK });
      x += res!.ws[k] + res!.space;
    });
  });
  words.sort((a, b) => a.k - b.k);
  let slot;
  if (slotK >= 0) {
    const sw = words[slotK];
    slot = { x: sw.x + sw.w - COMMA.adv * size, y: sw.y, afterK: slotK, inLine: true };
  } else {
    const lw = words[words.length - 1];
    slot = { x: lw.x + lw.w + size * 0.12, y: lw.y, afterK: words.length - 1, inLine: false };
  }
  const out: LineLayout = {
    i, mode, size, role, words, rows: n, slot,
    maxDrift: Math.max(0, W - 96 - Math.max(...words.map((w) => w.x + w.w)) - (slotK < 0 ? size * 0.5 : 0)),
    minDrift: Math.max(0, Math.min(...words.map((w) => w.x)) - 96),
    cx: mode === 'drum' ? W / 2 : LEFT, cy, // the creep scales a left-aligned line about its anchor
    top: firstBase - size * 0.8, bottom: firstBase + (n - 1) * lead + size * 0.3,
  };
  cache.set(i, out);
  return out;
};

export const isLyricOnStage = (i: number) => MODE[i] !== 'term';
export const FRAME = { W, H };
