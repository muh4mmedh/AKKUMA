import React from 'react';
import { C, FONT, TYPE, typeStyle } from '../brand/tokens';
import { Mark } from '../brand/Mark';
import { arrive, blurIn, clamp, E, hitPulse, lmix, mix, prog, spr, SPR, stagger } from '../lib/anim';
import { mixColor } from '../lib/color';
import { baselineOf, measureTracked } from '../lib/measure';
import { BEATS, LINES } from '../song';
import { ACT, CUE, TOTAL } from '../timeline';
import { END, endPush, lockup, TITLE } from './endcard';
import { exitPlan } from './timing';

const beatAfter = (f: number, n = 0) => { let i = BEATS.findIndex((b) => b >= f); if (i < 0) i = BEATS.length - 1; return BEATS[Math.min(BEATS.length - 1, i + n)]; };
const window_ = (f: number, from: number, to: number, fade = 14) =>
  prog(f, from, from + fade, E.out) * (1 - prog(f, to - fade, to, E.smooth));
const label = (text: string, x: number, y: number, role: 'secondary' | 'ui' | 'code', color: string, extra: React.CSSProperties = {}) => {
  const t = TYPE[role];
  const fam = role === 'code' ? FONT.mono : FONT.text;
  const w = measureTracked(text, t.size, t.weight, t.track, fam);
  return (
    <div style={{ ...typeStyle(role), lineHeight: 1, position: 'absolute', left: 0, top: 0, color, transform: `translate(${(x - w / 2).toFixed(2)}px, ${(y - baselineOf(t.size, t.weight, 1, fam)).toFixed(2)}px)`, ...extra }}>
      {text}
    </div>
  );
};

/** lc-hub-spoke-diagram, on "four containers in a Docker swarm": a swarm hub, four api containers joining on the beat. */
export const Swarm: React.FC<{ f: number }> = ({ f }) => {
  const l = LINES[5];
  const from = l.in - 8, to = exitPlan(5).cleared;
  const o = window_(f, from, to);
  if (o <= 0) return null;
  const cx = 960, cy = 330, tile = 150;
  const four = l.words.findIndex(([w]) => w === 'four');
  const rows = [beatAfter(l.words[four][1]), beatAfter(l.words[four][1], 1)];
  const chips = [
    { x: 600, y: 270, row: 0 }, { x: 1320, y: 270, row: 0 },
    { x: 600, y: 400, row: 1 }, { x: 1320, y: 400, row: 1 },
  ];
  const R1 = tile * 0.9, R2 = tile * 1.4;
  return (
    <div style={{ position: 'absolute', inset: 0, opacity: o }}>
      <svg width={1920} height={1080} style={{ position: 'absolute', left: 0, top: 0 }}>
        <circle cx={cx} cy={cy} r={R1} fill="none" stroke={C.paper} strokeOpacity={0.15} strokeWidth={1.5} />
        <circle cx={cx} cy={cy} r={R2} fill="none" stroke={C.paper} strokeOpacity={0.15} strokeWidth={1.5} />
        {/* the orbiting streak keeps the hold alive: a quarter turn per second, in paper (the accent means only the comma) */}
        <g transform={`rotate(${(1.5 * (f - from)).toFixed(2)} ${cx} ${cy})`}>
          <defs>
            <linearGradient id="streak" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor={C.paper} stopOpacity={0} />
              <stop offset="1" stopColor={C.paper} stopOpacity={0.9} />
            </linearGradient>
          </defs>
          <path d={`M ${cx + R2 * Math.cos(-1.22)} ${cy + R2 * Math.sin(-1.22)} A ${R2} ${R2} 0 0 1 ${cx + R2} ${cy}`} fill="none" stroke="url(#streak)" strokeWidth={3} strokeLinecap="round" />
        </g>
        {chips.map((c, k) => {
          const p = prog(f, rows[c.row] + 12, rows[c.row] + 28, E.out);
          const ex = c.x < cx ? c.x + 110 : c.x - 110;
          const tx = c.x < cx ? cx - R2 : cx + R2;
          return <line key={k} x1={ex} y1={c.y} x2={mix(ex, tx, p)} y2={mix(c.y, cy + (c.y - cy) * 0.4, p)} stroke={C.paper} strokeOpacity={0.35} strokeWidth={1.5} />;
        })}
      </svg>
      <div style={{ position: 'absolute', left: cx - tile / 2, top: cy - tile / 2, width: tile, height: tile, borderRadius: 30, background: C.ink2, border: `1.5px solid ${C.line}`, boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.10)' }} />
      {label('swarm', cx, cy + 12, 'secondary', C.paper)}
      {chips.map((c, k) => {
        const p = prog(f, rows[c.row], rows[c.row] + 12, E.out);
        return (
          <div key={k} style={{ position: 'absolute', left: 0, top: 0, opacity: p, transform: `translateY(${((1 - arrive(p)) * 10).toFixed(2)}px)` }}>
            <div style={{ position: 'absolute', left: c.x - 110, top: c.y - 32, width: 220, height: 64, borderRadius: 14, background: C.ink2, border: `1.5px solid ${C.line}` }} />
            {label(`api-${k + 1}`, c.x, c.y + 10, 'ui', C.paper, { fontFamily: FONT.mono })}
          </div>
        );
      })}
    </div>
  );
};

/** pd-single-control-hero, on "hit the merge": one merge button at 4x, pressed on the sung word. */
export const Merge: React.FC<{ f: number }> = ({ f }) => {
  const l = LINES[20];
  const from = l.in - 8, to = exitPlan(20).cleared;
  const o = window_(f, from, to);
  if (o <= 0) return null;
  const hit = l.words.find(([w]) => /^merge/.test(w))![1];
  const press = hitPulse(f - hit, 2, 6);
  const k = (1 - 0.035 * press) * lmix(1, 1.04, prog(f, from, to, E.dolly));
  const out = prog(f, hit, hit + 10, E.in), inn = prog(f, hit + 6, hit + 20, E.out);
  const bw = 1040, bh = 176, cx = 960, cy = 330;
  const t = TYPE.slam;
  const size = 78;
  const caption = (s: string, dy: number, op: number) => {
    const w = measureTracked(s, size, t.weight, t.track);
    return (
      <div style={{ ...typeStyle('slam', size), lineHeight: 1, position: 'absolute', left: 0, top: 0, color: C.ink, opacity: op, transform: `translate(${(bw / 2 - w / 2).toFixed(2)}px, ${(bh / 2 + size * 0.34 - baselineOf(size, t.weight, 1) + dy).toFixed(2)}px)` }}>{s}</div>
    );
  };
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: bw, height: bh, opacity: o, transformOrigin: `${bw / 2}px ${bh / 2}px`, transform: `translate(${cx - bw / 2}px, ${cy - bh / 2}px) scale(${k.toFixed(4)})`, borderRadius: 24, background: mixColor(C.paper, C.mist, press), overflow: 'hidden', boxShadow: '0 30px 90px rgba(0,0,0,0.35)' }}>
      {caption('Merge pull request', -out * size * 0.6, 1 - out)}
      {caption('Merged', (1 - inn) * size * 0.6, inn)}
    </div>
  );
};

/** d3-exploded-layer-stack, on "Rebuild the image, clear the cache": the image's layers part and restack. */
export const Layers: React.FC<{ f: number }> = ({ f }) => {
  const l = LINES[44];
  const s = CUE.rebuild - 4;
  const end = LINES[45].in - 30;
  const o = window_(f, s - 6, end, 16);
  if (o <= 0) return null;
  const sep = l.words.find(([w]) => /^image/.test(w))![1];
  const coll = l.words.find(([w]) => /^cache/.test(w))![1];
  const turn = prog(f, s, s + 36, E.cam) * (1 - prog(f, coll + 6, coll + 36, E.rest));
  const names = ['FROM golang:1.23-alpine', 'RUN go mod download', 'COPY . .', 'RUN go build ./cmd/api'];
  const n = names.length, w = 980, h = 300;
  const collapse = prog(f, coll - 10, coll + 6, E.contact);
  const punch = 1 + 0.015 * hitPulse(f - (coll + 6), 2, 6);
  return (
    <div style={{ position: 'absolute', inset: 0, opacity: o, perspective: 2200, perspectiveOrigin: '960px 330px' }}>
      <div style={{ position: 'absolute', left: 960 - w / 2, top: 330 - h / 2, width: w, height: h, transformStyle: 'preserve-3d', transform: `scale(${punch}) rotateX(${(14 * turn).toFixed(3)}deg) rotateY(${(-28 * turn).toFixed(3)}deg)` }}>
        {names.map((name, i) => {
          const sp = prog(f, sep + stagger(i, n, 12), sep + stagger(i, n, 12) + 24, E.out) * (1 - collapse);
          const z = i * 90 * sp;
          return (
            <div key={i} style={{ position: 'absolute', inset: 0, transform: `translateZ(${z.toFixed(2)}px)`, borderRadius: 22, background: i === 0 ? C.ink2 : 'transparent', border: i === 0 ? `1.5px solid ${C.line}` : 'none', boxShadow: i > 0 && sp > 0.02 ? `0 ${(10 * sp).toFixed(1)}px 20px rgba(0,0,0,${(0.18 * sp).toFixed(3)})` : undefined }}>
              <div style={{ position: 'absolute', left: 40, right: 40, top: 34 + i * 62, height: 52, borderRadius: 10, background: i === 0 ? 'transparent' : C.ink2, border: i === 0 ? 'none' : `1.5px solid ${C.line}` }} />
              <div style={{ ...typeStyle('code', 32), lineHeight: 1, position: 'absolute', left: 64, top: 34 + i * 62 + 10, color: C.paper }}>{name}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** mi-spinner-to-check, after "git push" through "Build passing.": the pipeline resolves; "Wait." undoes the last step. */
export const Pipeline: React.FC<{ f: number; day: number }> = ({ f, day }) => {
  const start = LINES[55].end + 8;
  const end = exitPlan(57).cleared;
  const o = window_(f, start, end);
  if (o <= 0) return null;
  const steps = ['lint', 'test', 'build', 'deploy'];
  const passing = LINES[56].words[1][1];
  const doneAt = steps.map((_, k) => Math.round(start + 20 + ((passing - (start + 20)) * (k + 1)) / steps.length));
  const undo = CUE.wait2; // "Wait.": deploy goes back to spinning
  const ink = mixColor(C.paper, C.inkDay, day), mute = mixColor(C.mute, C.muteDay, day);
  return (
    <div style={{ position: 'absolute', inset: 0, opacity: o }}>
      {steps.map((s, k) => {
        const x = 480 + k * 320, y = 400;
        const begin = k === 0 ? start + 6 : doneAt[k - 1];
        const done = f >= doneAt[k] && !(k === 3 && f >= undo);
        const p = prog(f, doneAt[k], doneAt[k] + 8, E.out);
        const tick = prog(f, doneAt[k] + 3, doneAt[k] + 11, E.out);
        const spinning = f >= begin && !done;
        return (
          <div key={k} style={{ position: 'absolute', left: 0, top: 0 }}>
            <svg width={1920} height={1080} style={{ position: 'absolute', left: 0, top: 0 }}>
              {spinning && <circle cx={x} cy={y - 60} r={26} fill="none" stroke={mute} strokeWidth={4} strokeDasharray="122 41" transform={`rotate(${((f - begin) * 7.5).toFixed(2)} ${x} ${y - 60})`} />}
              {done && (
                <g transform={`translate(${x} ${y - 60}) scale(${mix(0.6, 1, p)})`}>
                  <circle r={26} fill="none" stroke={ink} strokeWidth={4} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} />
                  <path d="M-11 1 L-3 9 L12 -8" fill="none" stroke={ink} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - tick} />
                </g>
              )}
            </svg>
            {label(s, x, y + 20, 'secondary', done ? ink : mute)}
          </div>
        );
      })}
    </div>
  );
};

/** dn-bar-sweep-lit-caps, on "Why is the CPU at a hundred percent?": sixteen cores sweep to 100%. */
export const Cpu: React.FC<{ f: number; day: number }> = ({ f, day }) => {
  const l = LINES[58];
  const from = l.in - 8, to = exitPlan(58).cleared;
  const o = window_(f, from, to);
  if (o <= 0) return null;
  const n = 16, bw = 52, gap = 22, hMax = 320, base = 560;
  const x0 = 960 - (n * bw + (n - 1) * gap) / 2;
  const ink = mixColor(C.paper, C.inkDay, day), line = mixColor(C.line, C.lineDay, day), lit = mixColor(C.paper, C.mute, day);
  return (
    <svg width={1920} height={1080} style={{ position: 'absolute', left: 0, top: 0, opacity: o }}>
      {Array.from({ length: n }, (_, i) => {
        const s = CUE.cpu + i * 1.6;
        const v = mix(0.18 + 0.22 * Math.abs(Math.sin(i * 1.7)), 1, prog(f, s, s + 12, E.out));
        const h = hMax * v;
        const cap = 1 - prog(f, s + 12, s + 32, E.smooth);
        return (
          <g key={i}>
            <rect x={x0 + i * (bw + gap)} y={base - hMax} width={bw} height={hMax} rx={8} fill={line} />
            <rect x={x0 + i * (bw + gap)} y={base - h} width={bw} height={h} rx={8} fill={ink} />
            {f >= s && <rect x={x0 + i * (bw + gap)} y={base - h} width={bw} height={10} rx={5} fill={lit} opacity={cap} />}
          </g>
        );
      })}
    </svg>
  );
};

/** le-seed-stroke-build: the end card. The mark's braces draw on, the title rises, the comma flies home (device). */
export const EndCard: React.FC<{ f: number }> = ({ f }) => {
  const a = ACT.end.from;
  if (f < a) return null;
  const L = lockup();
  const seed = lmix(0.2, 1, prog(f, a, a + 54, E.out));
  const k = endPush(f);
  const t = TYPE.slam;
  const glyphs = [...TITLE];
  const chars = glyphs.map((_, i) => measureTracked(TITLE.slice(0, i + 1), END.size, t.weight, t.track) - measureTracked(glyphs[i], END.size, t.weight, t.track));
  const base = baselineOf(END.size, t.weight, 1);
  const ms = END.mark;
  return (
    <div style={{ position: 'absolute', inset: 0, transformOrigin: '960px 540px', transform: `scale(${k.toFixed(5)})` }}>
      <div style={{ position: 'absolute', left: 0, top: 0, transformOrigin: `${L.markX + ms / 2}px 540px`, transform: `scale(${seed.toFixed(4)})` }}>
        <Mark size={ms} ink={C.inkDay} only={['A', 'B']} a={{ draw: prog(f, a + 6, a + 16, E.out) }} b={{ draw: prog(f, a + 12, a + 22, E.out) }} style={{ position: 'absolute', left: L.markX, top: L.markY }} />
      </div>
      {glyphs.map((g, i) => {
        const s = a + 30 + i * 2;
        const p = prog(f, s, s + 12, E.out);
        if (p <= 0) return null;
        return (
          <div key={i} style={{ position: 'absolute', left: 0, top: 0, overflow: 'hidden', height: END.size * 1.2, transform: `translate(${(L.titleX + chars[i]).toFixed(2)}px, ${(L.base - base - END.size * 0.1).toFixed(2)}px)` }}>
            <span style={{ ...typeStyle('slam', END.size), lineHeight: 1, display: 'block', color: C.inkDay, transform: `translateY(${((1 - arrive(p)) * END.size * 1.1 + END.size * 0.1).toFixed(2)}px)` }}>{g}</span>
          </div>
        );
      })}
    </div>
  );
};

/** The dawn: the stage flips from ink to paper, a frame-filling edge rising from below as "Build passing." lands. */
export const dayAt = (f: number) => prog(f, CUE.dawn - 26, CUE.dawn + 2, E.inOut);
export const Stage: React.FC<{ f: number }> = ({ f }) => {
  const d = dayAt(f);
  return (
    <div style={{ position: 'absolute', inset: 0, background: C.ink }}>
      {d > 0 && <div style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, background: C.paper, transformOrigin: '0 1080px', transform: `scaleY(${d.toFixed(5)})` }} />}
    </div>
  );
};
export { blurIn, clamp, spr, SPR, TOTAL };
