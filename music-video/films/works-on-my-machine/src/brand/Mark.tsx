import React from 'react';
import { C } from './tokens';

// The mark: `{ , }`, the config object's braces around the one comma that went missing. Three
// pieces on a 100-unit box, every gap >= 8 units so it reads at 16 px: the left brace (A), the
// right brace (B) and the comma (D). The comma is the film's story device; it is drawn from the
// same COMMA geometry wherever it appears (a lyric line, the config file, the mark), so it is one
// object all film long.

/**
 * The comma glyph in em units (1 em = the font size), origin at its slot's left edge on the
 * baseline, y down. Built to sit where Space Grotesk's own comma sits: a round head on the
 * baseline, a tail sweeping down-left. Width COMMA.adv em is the advance it replaces.
 */
export const COMMA = {
  d: 'M0.152 -0.064 A0.078 0.078 0 1 1 0.300 -0.040 C0.300 0.040 0.262 0.112 0.170 0.172 L0.128 0.142 C0.178 0.104 0.206 0.064 0.214 0.020 A0.078 0.078 0 0 1 0.152 -0.064 Z',
  adv: 0.30, // em: the slot it fills in a line
  cx: 0.226, // em: head centre, for scaling about the head
  cy: -0.04,
};

export const MARK = {
  A: { d: 'M30 6 C17 6 16 14 16 26 L16 40 C16 47 12 50 4 50 C12 50 16 53 16 60 L16 74 C16 86 17 94 30 94' }, // left brace (stroke)
  B: { d: 'M70 6 C83 6 84 14 84 26 L84 40 C84 47 88 50 96 50 C88 50 84 53 84 60 L84 74 C84 86 83 94 70 94' }, // right brace (stroke)
  D: { x: 38, y: 62, em: 82 }, // the comma: its slot's baseline-left at (x, y), drawn at `em` units per em
  stroke: 8,
};

export type Piece = 'A' | 'B' | 'D';

/** Per-piece pose: `draw` 0..1 strokes a brace on (stroke-dashoffset), `s` scales, `o` fades. */
export type PieceXf = { x?: number; y?: number; rot?: number; s?: number; o?: number; draw?: number };

export const Mark: React.FC<{
  size: number; // px on screen for the 100-unit box
  ink?: string;
  dot?: string;
  a?: PieceXf;
  b?: PieceXf;
  d?: PieceXf;
  only?: Piece[];
  style?: React.CSSProperties;
}> = ({ size, ink = C.paper, dot = C.accent, a, b, d, only, style }) => {
  const show = (p: Piece) => !only || only.includes(p);
  const brace = (path: string, p: PieceXf | undefined, ox: number) => (
    <path
      d={path}
      fill="none"
      stroke={ink}
      strokeWidth={MARK.stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      pathLength={1}
      strokeDasharray={1}
      strokeDashoffset={1 - Math.max(0, Math.min(1, p?.draw ?? 1))}
      opacity={p?.o ?? 1}
      transform={`translate(${p?.x ?? 0} ${p?.y ?? 0}) rotate(${p?.rot ?? 0} ${ox} 50)`}
    />
  );
  const D = MARK.D;
  const ds = Math.max(0, d?.s ?? 1);
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: 'visible', display: 'block', ...style }}>
      {show('A') && brace(MARK.A.d, a, 16)}
      {show('B') && brace(MARK.B.d, b, 84)}
      {show('D') && (
        <g
          opacity={d?.o ?? 1}
          transform={`translate(${D.x + (d?.x ?? 0)} ${D.y + (d?.y ?? 0)}) translate(${COMMA.cx * D.em} ${COMMA.cy * D.em}) rotate(${d?.rot ?? 0}) scale(${ds}) translate(${-COMMA.cx * D.em} ${-COMMA.cy * D.em}) scale(${D.em})`}
        >
          <path d={COMMA.d} fill={dot} />
        </g>
      )}
    </svg>
  );
};

/** The comma alone at `em` px per em, for placing the device inside lines and files. */
export const CommaGlyph: React.FC<{ em: number; color?: string }> = ({ em, color = C.accent }) => (
  <svg
    width={em * 0.5}
    height={em * 0.6}
    viewBox="0 -0.3 0.5 0.6"
    style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', transform: `translate(0px, ${-0.3 * em}px)` }}
  >
    <path d={COMMA.d} fill={color} />
  </svg>
);

/**
 * Transform that places a Mark rendered at `size` so its box's top-left sits at (x, y) scaled by k.
 * Scale the whole SVG by transform instead of changing `size` per frame: no relayout, no pixel snapping.
 */
export const placeMark = (x: number, y: number, k = 1): React.CSSProperties => ({
  position: 'absolute',
  left: 0,
  top: 0,
  transformOrigin: '0 0',
  transform: `translate(${x}px, ${y}px) scale(${Math.max(1e-4, k)})`,
});
