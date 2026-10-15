import React from 'react';
import { COMMA } from '../brand/Mark';
import { deviceAt, type Dev } from './device';

// The device on screen. Its hops and the flood move far faster than 12 px/f, so instead of the
// whole-film blur pass it carries its own true motion blur: N samples of its exact path across a
// 180-degree shutter (f - 0.25 .. f + 0.25), each at the alpha that sums to ~98% where they all
// overlap. Same maths as accumulation, for one small object (references/finishing.md §1).

const glyphTransform = (d: Dev) =>
  `translate(${d.x.toFixed(3)} ${d.y.toFixed(3)}) ` +
  `translate(${COMMA.cx * d.em} ${COMMA.cy * d.em}) rotate(${d.rot.toFixed(3)}) scale(${d.sx.toFixed(4)} ${d.sy.toFixed(4)}) ` +
  `translate(${-COMMA.cx * d.em} ${-COMMA.cy * d.em}) scale(${d.em.toFixed(4)})`;

export const Comma: React.FC<{ f: number }> = ({ f }) => {
  const d = deviceAt(f);
  if (!d.on) return null;
  const a = deviceAt(f - 0.25), b = deviceAt(f + 0.25);
  const speed = a.on && b.on ? Math.hypot(b.x - a.x, b.y - a.y) * 2 + Math.abs(Math.log(b.em / a.em)) * d.em : 0;
  const n = speed < 3 ? 1 : Math.min(16, Math.ceil(speed / 3));
  const samples: Dev[] = n === 1 ? [d] : Array.from({ length: n }, (_, i) => deviceAt(f - 0.25 + (0.5 * i) / (n - 1))).filter((s) => s.on);
  const alpha = n === 1 ? 1 : 1 - Math.pow(0.02, 1 / samples.length);
  return (
    <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
      <defs>
        {/* tx-brushed-micro-streaks: a 1 px satin grain across the comma's face, only at hero scale. */}
        <pattern id="brush" width={1920} height={3} patternUnits="userSpaceOnUse">
          <rect width={1920} height={1} fill="#FFFFFF" />
        </pattern>
      </defs>
      {samples.map((s, i) => (
        <g key={i} transform={glyphTransform(s)} opacity={alpha}>
          <path d={COMMA.d} fill={s.color} />
        </g>
      ))}
      {d.brushed > 0 && (
        <>
          <clipPath id="commaFace">
            <path d={COMMA.d} transform={glyphTransform(d)} />
          </clipPath>
          {/* streaks stay 1 px in screen space however large the comma is */}
          <rect width={1920} height={1080} fill="url(#brush)" clipPath="url(#commaFace)" opacity={0.06 * d.brushed} style={{ mixBlendMode: 'overlay' }} />
        </>
      )}
    </svg>
  );
};
