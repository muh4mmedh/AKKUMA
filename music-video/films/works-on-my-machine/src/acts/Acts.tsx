import React from 'react';
import { useCurrentFrame } from 'remotion';
import { Scene } from '../stage/Scene';
import { ACT } from '../timeline';

// One act per song section. Each is a pure function of useCurrentFrame() (act-local) and renders
// the film's single Scene at the absolute frame, so seams need no hand-off code: the comma, the
// card and the drum are continuous across every act boundary.
export type ActName = keyof typeof ACT;
export const makeAct = (name: ActName): React.FC => {
  const A: React.FC = () => <Scene f={useCurrentFrame() + ACT[name].from} />;
  A.displayName = `Act_${name}`;
  return A;
};
export const ACTS = (Object.keys(ACT) as ActName[]).map((name) => ({ name, Comp: makeAct(name) }));
