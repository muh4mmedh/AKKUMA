import React from 'react';
import { C, FONT, typeStyle } from '../brand/tokens';
import { E, clamp, prog } from '../lib/anim';
import { baselineOf } from '../lib/measure';
import { BEATS, LINES } from '../song';
import { ACT, CUE } from '../timeline';
import { BRIDGE, CARD, cardBase, cardH, cardPose, CODE, CONFIG_LINES, DIFF, MORPH, TERM, termBase, terminalRect } from './containers';
import { typedCols, TYPED_DONE } from './typing';

const beatIdx = (f: number) => { let i = 0; while (i + 1 < BEATS.length && BEATS[i + 1] <= f) i++; return i; };
/** A caret that blinks with the song: on for the first half of each beat, each edge a 5 f fade (no 1-frame pop). */
const caretAlpha = (f: number) => {
  const i = beatIdx(f);
  const len = BEATS[Math.min(i + 1, BEATS.length - 1)] - BEATS[i] || 29;
  const t = f - BEATS[i];
  return Math.min(prog(t, -1, 4, E.smooth), 1 - prog(t, len / 2 - 2, len / 2 + 3, E.smooth));
};
const caretOn = (f: number) => caretAlpha(f) > 0.001;

const surface = (r: number): React.CSSProperties => ({
  background: C.ink2,
  borderRadius: r,
  boxShadow: `inset 0 1px 0 rgba(255,255,255,0.10)`,
  border: `1.5px solid ${C.line}`,
});

// Row 1 never draws its comma: the device is the comma.
const ROWS = CONFIG_LINES.map((s, r) => (r === 1 ? s.replace(/,$/, '') : s));
const punct = (s: string) => /^[{}:,\s]+$/.test(s);
const tokens = (s: string) => s.split(/(\s+|[{}:])/).filter((x) => x !== '');

const CodeRow: React.FC<{ text: string; y: number; dim: number }> = ({ text, y, dim }) => (
  <div style={{ ...typeStyle('code', CODE.size), lineHeight: 1, position: 'absolute', left: 0, top: 0, transform: `translate(${CARD.pad}px, ${y - baselineOf(CODE.size, CODE.weight, 1, FONT.mono)}px)`, opacity: dim }}>
    {tokens(text).map((t, k) => (
      <span key={k} style={{ color: punct(t) ? C.mute : C.paper }}>{t}</span>
    ))}
  </div>
);

/** The config card: typed in the intro, back for the bridge (its empty slot found by the caret), then pinned. */
export const ConfigCard: React.FC<{ f: number }> = ({ f }) => {
  const p = cardPose(f);
  if (!p) return null;
  const intro = f < CUE.push + 20;
  const mono = CODE.size * 0.6;
  const cols = ROWS.map((_, r) => (intro ? Math.min(typedCols(r, f), ROWS[r].length) : ROWS[r].length));
  // Caret: after the last typed character in the intro; in the bridge it waits at the empty slot.
  let caret: { r: number; c: number } | null = null;
  if (intro) {
    const last = [...cols].reverse().findIndex((c) => c > 0);
    const r = last < 0 ? 0 : cols.length - 1 - last;
    caret = f < TYPED_DONE + 4 || caretOn(f) ? { r, c: cols[r] } : null;
    if (r === 1 && cols[1] === ROWS[1].length && f < TYPED_DONE) caret = { r, c: cols[1] + 1 };
  } else if (f < CUE.flood && caretOn(f)) caret = { r: 1, c: ROWS[1].length };
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: CARD.w, height: cardH(), transformOrigin: '0 0', transform: `translate(${p.x.toFixed(3)}px, ${p.y.toFixed(3)}px) scale(${p.k.toFixed(5)})`, ...surface(24) }}>
      {ROWS.map((s, r) => (
        <CodeRow key={r} text={s.slice(0, cols[r])} y={cardBase(r)} dim={r === 1 ? 1 : p.dim} />
      ))}
      {caret && (
        <div style={{ position: 'absolute', left: 0, top: 0, width: mono * 0.92, height: CODE.size * 1.08, background: C.paper, opacity: caretAlpha(f), transform: `translate(${CARD.pad + caret.c * mono}px, ${cardBase(caret.r) - CODE.size * 0.86}px)` }} />
      )}
    </div>
  );
};

/** Characters of lyric line i typed so far at frame f: each sung word types out from its frame (~30 char/s). */
const typedLine = (i: number, f: number) => {
  const ws = LINES[i].words;
  let s = '';
  ws.forEach(([w, t], k) => {
    const nx = k + 1 < ws.length ? ws[k + 1][1] : t + 24;
    const n = Math.round(clamp((f - t) / Math.max(4, Math.min(w.length * 2, nx - t))) * w.length);
    if (n > 0) s += (s ? ' ' : '') + w.slice(0, n);
  });
  return s;
};

/** ui-container-morph: the pinned config card becomes the terminal where the fix is committed. */
export const Terminal: React.FC<{ f: number; day?: number }> = ({ f }) => {
  if (f < MORPH.from || f > ACT.end.from + 40) return null;
  const r = terminalRect(f);
  const oldOut = 1 - prog(f, MORPH.from, MORPH.from + 12, E.smooth);
  const newIn = prog(f, MORPH.from + 22, MORPH.from + 36, E.out);
  const gone = 1 - prog(f, ACT.end.from + 12, ACT.end.from + 36, E.smooth);
  const size = TERM.size;
  const mono = size * 0.6;
  const row = (text: string, k: number, color: string, extra?: React.ReactNode, at = -1e9) => {
    const p = prog(f, at, at + 8, E.out);
    return (
    <div key={k} style={{ ...typeStyle('code', size), lineHeight: 1, position: 'absolute', left: 0, top: 0, color, opacity: p, transform: `translate(${TERM.pad}px, ${termBase(k) - baselineOf(size, CODE.weight, 1, FONT.mono) + (1 - p) * 8}px)` }}>
      {text}
      {extra}
    </div>
    );
  };
  const l54 = LINES[54], l55 = LINES[55];
  const t54 = typedLine(54, f), t55 = typedLine(55, f);
  const out54 = l54.words[l54.words.length - 1][1] + 14, out55 = l55.words[l55.words.length - 1][1] + 14;
  const done54 = f > out54;
  const done55 = f > out55;
  const caretAt = (n: number) => (caretOn(f) ? <span style={{ position: 'absolute', left: 0, top: 0, width: mono * 0.92, height: size * 1.08, background: C.paper, opacity: caretAlpha(f), transform: `translate(${(n + 2) * mono}px, ${-size * 0.08}px)` }} /> : null);
  const rows: React.ReactNode[] = [row(DIFF, 0, C.paper)];
  if (f >= l54.in - 30) rows.push(row(`$ ${t54}`, 1, C.paper, !done54 ? caretAt(t54.length) : null, l54.in - 30));
  if (done54) rows.push(row('[main 9c8d7e6] final fix for real this time', 2, C.mute, undefined, out54));
  if (f >= l55.in - 20) rows.push(row(`$ ${t55}`, 3, C.paper, !done55 ? caretAt(t55.length) : null, l55.in - 20));
  if (done55) rows.push(row('   3f2a1b0..9c8d7e6  main -> main', 4, C.mute, undefined, out55));
  // The pinned card's own rows fade out inside the morph (the comma rides on in the device).
  const cardRows = ROWS.map((s, k) => (
    <div key={k} style={{ position: 'absolute', left: 0, top: 0, transformOrigin: '0 0', transform: `scale(${(r.w / CARD.w).toFixed(4)})` }}>
      <CodeRow text={s} y={cardBase(k)} dim={1} />
    </div>
  ));
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: r.w, height: r.h, transform: `translate(${r.x.toFixed(3)}px, ${r.y.toFixed(3)}px)`, ...surface(r.r), opacity: gone, overflow: 'hidden' }}>
      {oldOut > 0 && <div style={{ opacity: oldOut }}>{cardRows}</div>}
      <div style={{ position: 'absolute', left: 0, top: 0, transformOrigin: '0 0', transform: `scale(${r.k.toFixed(5)})`, opacity: newIn }}>{rows}</div>
    </div>
  );
};

export { BRIDGE };
