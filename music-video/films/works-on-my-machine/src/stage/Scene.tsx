import React from 'react';
import { LINES } from '../song';
import { Comma } from './Comma';
import { ConfigCard, Terminal } from './Containers';
import { MODE } from './layout';
import { Drum, HeroSwap, LyricLine } from './Lyric';
import { Cpu, dayAt, EndCard, Layers, Merge, Pipeline, Stage, Swarm } from './SetPieces';
import { drumRun, isDrum, lineSpan } from './timing';

/**
 * The whole film at absolute frame f. Every act renders this same scene for its own range, so
 * the device (and anything else that crosses an act seam) is continuous by construction.
 * Paint order: stage, set pieces, containers, lyrics, then the comma on top of everything.
 */
export const Scene: React.FC<{ f: number }> = ({ f }) => {
  const day = dayAt(f);
  const lines: React.ReactNode[] = [];
  const drums = new Set<number>();
  LINES.forEach((_, i) => {
    if (MODE[i] === 'term') return;
    const { from, to } = lineSpan(i);
    if (f < from || f >= to) return;
    if (isDrum(i)) drums.add(drumRun(i).a);
    else lines.push(<LyricLine key={i} i={i} f={f} day={day} />);
  });
  // A drum run stays mounted from its swap to its last line's exit.
  for (const a of [21, 45]) {
    const { z } = drumRun(a);
    if (f >= lineSpan(a).from && f < lineSpan(z).to) drums.add(a);
  }
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      <Stage f={f} />
      <Swarm f={f} />
      <Merge f={f} />
      <Layers f={f} />
      <Pipeline f={f} day={day} />
      <Cpu f={f} day={day} />
      <ConfigCard f={f} />
      <Terminal f={f} day={day} />
      <EndCard f={f} />
      {lines}
      {[...drums].map((a) => (
        <Drum key={`d${a}`} i={a} f={f} day={day} />
      ))}
      <HeroSwap i={21} f={f} day={day} />
      <HeroSwap i={45} f={f} day={day} />
      <Comma f={f} />
    </div>
  );
};
