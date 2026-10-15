import React from 'react';
import { C, FONT, TYPE, typeStyle } from '../brand/tokens';
import { arrive, blurIn, blurOut, clamp, depart, E, lmix, mix, prog } from '../lib/anim';
import { mixColor } from '../lib/color';
import { baselineOf, measureTracked } from '../lib/measure';
import { LINES } from '../song';
import { layoutLine, type LineLayout, type Word } from './layout';
import { creep, DRUM, drift, drumRun, drumTurn, exitPlan, isDrum, SWAP, WORD_DUR, WORD_LEAD } from './timing';

/** The tone ladder (cl-read-state-tone-ladder) on the current stage: NOW, WAS, NEXT. `day` 0..1 is the dawn flip. */
export const tones = (day: number) => ({
  now: mixColor(C.paper, C.inkDay, day),
  was: mixColor(C.mute, C.muteDay, day),
  next: mixColor(C.next, C.lineDay, day),
});

const wordSpan = (L: LineLayout, w: Word, style: React.CSSProperties) => {
  const t = TYPE[L.role];
  const fam = w.mono ? FONT.mono : FONT.text;
  const base = baselineOf(L.size, w.mono ? 500 : t.weight, 1, fam);
  return (
    <span
      key={w.k}
      data-text={`line${L.i}`}
      style={{ ...typeStyle(L.role, L.size), ...(w.mono ? { fontFamily: FONT.mono, fontWeight: 500, letterSpacing: '-0.02em' } : {}), lineHeight: 1, position: 'absolute', left: 0, top: 0, ...style, transform: `translate(${w.x.toFixed(3)}px, ${(w.y - base).toFixed(3)}px) ${style.transform ?? ''}` }}
    >
      {w.text}
    </span>
  );
};

/** A sung line (eye / center modes): word reveal on the sung frames, NOW -> WAS, reading-order exit. */
export const LyricLine: React.FC<{ i: number; f: number; day: number }> = ({ i, f, day }) => {
  const L = layoutLine(i);
  const k = creep(i, f);
  const ex = exitPlan(i);
  const T = tones(day);
  const n = L.words.length;
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, transformOrigin: '0 0', transform: `translate(${(L.cx * (1 - k) + drift(i, f)).toFixed(3)}px, ${L.cy * (1 - k)}px) scale(${k})` }}>
      {L.words.map((w) => {
        const s = w.frame - WORD_LEAD;
        if (f < s) return null;
        const p = prog(f, s, s + WORD_DUR, E.out);
        const next = w.k + 1 < n ? L.words[w.k + 1].frame : ex.x - 10; // the last word drops to WAS before it leaves
        const demote = prog(f, next, next + 10, E.smooth);
        const o = ex.x + w.k * ex.st;
        const q = prog(f, o, o + ex.dur, E.in);
        const fade = prog(f, o, o + ex.dur, E.smooth);
        const b = blurIn(p, 8) + blurOut(q, 4);
        const dy = (1 - arrive(p)) * 0.32 * L.size - depart(q) * 0.12 * L.size;
        return wordSpan(L, w, {
          color: mixColor(T.now, T.was, demote),
          opacity: p * (1 - fade),
          filter: b > 0.05 ? `blur(${b.toFixed(2)}px)` : undefined,
          transform: `translateY(${dy.toFixed(3)}px)`,
        });
      })}
    </div>
  );
};

/**
 * The chorus drum: the run's lines sit 0.6 rad apart on a 700 px drum, masked to one line, one
 * detent roll per line. Words wait at NEXT on the drum and light to NOW as they are sung.
 */
export const Drum: React.FC<{ i: number; f: number; day: number }> = ({ i, f, day }) => {
  const { a, z } = drumRun(i);
  const turn = drumTurn(i, f);
  const T = tones(day);
  const axis = layoutLine(a).cy;
  const lastEx = exitPlan(z);
  const swap = SWAP[a];
  const out: React.ReactNode[] = [];
  // Nothing of the drum shows until the hero words have swapped into its first line.
  if (swap !== undefined && f < swap + 2) return null;
  for (let k = a; k <= z; k++) {
    const ang = (k - a - turn) * DRUM.step;
    if (Math.abs(ang) > 1.3) continue;
    const L = layoutLine(k);
    const n = L.words.length;
    const sw = swap !== undefined && k === a ? prog(f, swap + 2, swap + 16, E.out) : 1; // ty-blur-swap-rescale
    if (sw <= 0) continue;
    const kk = creep(k, f) * lmix(1.25, 1, sw);
    const blur = swap !== undefined && k === a ? blurIn(sw, 12) : 0;
    out.push(
      <div
        key={k}
        style={{
          position: 'absolute', left: 0, top: 0, transformOrigin: `960px ${axis}px`,
          transform: `translate(${drift(k, f).toFixed(3)}px, ${(DRUM.r * Math.sin(ang)).toFixed(3)}px) scale(${kk.toFixed(4)}, ${(kk * Math.cos(ang)).toFixed(4)})`,
          opacity: swap !== undefined && k === a ? clamp(sw / 0.4) : 1,
          filter: blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : undefined,
        }}
      >
        {L.words.map((w) => {
          const sung = w.frame - WORD_LEAD;
          const promote = prog(f, sung, sung + 6, E.ui);
          const next = w.k + 1 < n ? L.words[w.k + 1].frame : (k < z ? LINES[k + 1].in : lastEx.x - 10);
          const demote = prog(f, next, next + 10, E.smooth);
          // The last line of the run leaves in reading order, like every other line.
          let op = 1, dy = 0, b = 0;
          if (k === z) {
            const o = lastEx.x + w.k * lastEx.st;
            const q = prog(f, o, o + lastEx.dur, E.in);
            op = 1 - prog(f, o, o + lastEx.dur, E.smooth);
            dy = -depart(q) * 0.12 * L.size;
            b = blurOut(q, 4);
          }
          const color = mixColor(mixColor(T.next, T.now, promote), T.was, demote);
          return wordSpan(L, w, { color, opacity: op, transform: `translateY(${dy.toFixed(3)}px)`, filter: b > 0.05 ? `blur(${b.toFixed(2)}px)` : undefined });
        })}
      </div>,
    );
  }
  // Mask to the band around the axis: neighbours only show as unreadable slivers.
  const band = 160, fadeTo = 250;
  const mask = `linear-gradient(to bottom, transparent ${axis - fadeTo}px, #000 ${axis - band}px, #000 ${axis + band}px, transparent ${axis + fadeTo}px)`;
  return <div style={{ position: 'absolute', inset: 0, WebkitMaskImage: mask, maskImage: mask }}>{out}</div>;
};

/** ty-blur-swap-rescale: the chorus opens on a giant "It works", which blurs out into the drum's first line. */
export const HeroSwap: React.FC<{ i: number; f: number; day: number }> = ({ i, f, day }) => {
  const swap = SWAP[i];
  if (swap === undefined) return null;
  const words = LINES[i].words.slice(0, 2);
  const q = prog(f, swap, swap + 6, E.in);
  if (f < words[0][1] - WORD_LEAD || q >= 1) return null;
  const T = tones(day);
  const t = TYPE.hero;
  const size = t.size;
  const base = baselineOf(size, t.weight, 1);
  const text = words.map(([w]) => w.replace(/[,.]$/, ''));
  // Centre the two words as one line.
  const gap = size * 0.24;
  const widths = text.map((s) => measureTracked(s, size, t.weight, t.track));
  const total = widths[0] + gap + widths[1];
  let x = 960 - total / 2;
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, transformOrigin: '960px 560px', transform: `scale(${lmix(1, 0.85, q)})`, opacity: 1 - prog(f, swap, swap + 6, E.smooth), filter: q > 0 ? `blur(${blurOut(q, 12).toFixed(2)}px)` : undefined }}>
      {text.map((s, k) => {
        const st = words[k][1] - WORD_LEAD;
        const p = prog(f, st, st + 15, E.out); // the slam recipe: 1.2 -> 1, blur 22 -> 0, from cue - 1
        const el = (
          <span key={k} style={{ ...typeStyle('hero', size), lineHeight: 1, position: 'absolute', left: 0, top: 0, color: T.now, opacity: p, transformOrigin: `${widths[k] / 2}px ${base}px`, transform: `translate(${x.toFixed(2)}px, ${(560 + size * 0.34 - base).toFixed(2)}px) scale(${mix(1.2, 1, p).toFixed(4)})`, filter: p < 1 ? `blur(${blurIn(p, 22).toFixed(2)}px)` : undefined }}>
            {s}
          </span>
        );
        x += widths[k] + gap;
        return f >= st ? el : null;
      })}
    </div>
  );
};

export const isOnDrum = isDrum;
