// The music video: the shot list cut on the sung lines, with the lyric set big over the picture.
import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { clamp, E, prog } from '../lib/anim';
import { FontGate } from '../lib/FontGate';
import { LINES } from '../song';
import { TOTAL } from '../timeline';
import { CUT, SHOTS, wf } from './shots';
import { sans } from './ui/kit';

const ShotSeq: React.FC<{ i: number }> = ({ i }) => {
  const f = useCurrentFrame();
  const s = SHOTS[i];
  const d = (i + 1 < SHOTS.length ? SHOTS[i + 1].at : TOTAL) - s.at;
  return <s.C t={f} d={d} f0={s.at} />;
};

/** Words the picture marks in red: the bugs. */
const RED = /^(500s|dead|infinite|cry|myth|missing|comma|leaked|blocked|cors|pain|hundred)$/i;
const clean = (w: string) => w.replace(/^["“]+|[,.!?;:"”…—]+$/g, '');

const lineEnd = (i: number) => {
  const next = i + 1 < LINES.length ? CUT[i + 1] : TOTAL;
  if (i === LINES.length - 1) return CUT[i] + 168; // the credits take over
  return Math.min(next, LINES[i].words[LINES[i].words.length - 1][1] + 150);
};

const LyricLine: React.FC<{ i: number; f: number }> = ({ i, f }) => {
  const l = LINES[i];
  const start = CUT[i], end = lineEnd(i);
  if (f < start || f >= end) return null;
  const shot = [...SHOTS].reverse().find((s) => s.at <= start + 6);
  if (shot?.ly === 'none') return null;
  const out = prog(f, end - 9, end, E.exit);
  const long = l.text.length > 44;
  const size = long ? 92 : 108;
  const vis = prog(f, start, start + 10, E.out) * (1 - out);
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, opacity: vis, background: 'radial-gradient(ellipse 1500px 620px at 0% 100%, rgba(3,4,6,0.82) 0%, rgba(3,4,6,0.5) 45%, rgba(3,4,6,0) 100%)' }} />
      <div style={{ position: 'absolute', left: 96, bottom: 92, width: 1500, display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: size * 0.26, opacity: 1 - out, transform: `translateY(${(-out * 14).toFixed(2)}px)` }}>
        {l.words.map(([w], k) => {
          const at = Math.min(Math.max(wf(i, k), start + 2), end - 12) - 3;
          const p = prog(f, at, at + 9, E.out);
          const red = RED.test(clean(w));
          return (
            <span key={k} style={{ font: `700 ${size}px ${sans}`, letterSpacing: '-0.045em', lineHeight: 1.0, color: red ? '#FF655A' : '#FFFFFF', opacity: clamp(p * 1.4) * (0.15 + 0.85 * p), filter: p < 1 ? `blur(${((1 - p) * 8).toFixed(2)}px)` : undefined, transform: `translateY(${((1 - p) * 22).toFixed(2)}px)`, textShadow: '0 6px 40px rgba(0,0,0,0.55)', whiteSpace: 'pre' }}>
              {w}
            </span>
          );
        })}
      </div>
    </>
  );
};

const Lyrics: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <>
      {LINES.map((l) => (
        <LyricLine key={l.i} i={l.i} f={f} />
      ))}
    </>
  );
};

export const MV: React.FC = () => (
  <FontGate>
    <AbsoluteFill style={{ background: '#050608' }}>
      {SHOTS.map((s, i) => (
        <Sequence key={i} from={s.at} durationInFrames={(i + 1 < SHOTS.length ? SHOTS[i + 1].at : TOTAL) - s.at} name={s.name}>
          <ShotSeq i={i} />
        </Sequence>
      ))}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.45) 100%)', pointerEvents: 'none' }} />
      <Lyrics />
    </AbsoluteFill>
  </FontGate>
);
