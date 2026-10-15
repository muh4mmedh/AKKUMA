// The sound events of the film, computed from the picture code. scripts/export-cues.ts calls the
// default export and writes out/cues.json; scripts/audio/score.py turns each event into a tuned
// sound on its exact frame (schema and recipes: references/sound.md).
//
// The rules this file follows:
// - Every sound has a visible cause, but not every picture event gets a sound: sound discrete
//   state changes (a press, an insert, a lock, a landing, the logo assembling), leave continuous
//   motion silent, and let the music carry most cuts. A class of action, once sounded, is
//   sounded every time.
// - Impacts go on the contact frame, pops on the 50% frame, settles on the 97% frame, and a
//   whoosh's apex on the velocity peak of the move it belongs to.
// - Import the constants the acts animate with (they export them for this file) and compute the
//   frame; a frame typed by hand drifts the first time an act is retimed.
import { BEATS, DOWN, LINES } from './song';
import { CONFIG_LINES } from './stage/containers';
import { drumRollAt, drumRun, isDrum } from './stage/timing';
import { charFrame, TYPED_COMMA } from './stage/typing';
import { ACT, CUE, FPS, SLIP, TOTAL } from './timeline';

export type Kind =
  | 'tick' | 'tock' | 'hit' | 'land' | 'pop' | 'whoosh' | 'riser'
  | 'drop' | 'key' | 'click' | 'snap' | 'swell' | 'bell' | 'suck';

export type SoundEvent = {
  f: number; // absolute frame the sound belongs on (fractional is fine)
  kind: Kind;
  weight?: number; // 0..2, 1 = normal; scales level (and size for whoosh and land)
  pan?: number; // -1 left .. +1 right from screen x; score.py keeps effects within +-0.15, a whoosh travels the full amount
  pitch?: number | string; // MIDI number or "Eb6"; omit and score.py picks a tone in key
  apexFrac?: number; // whoosh / suck: where in its length the loudest point sits (lands on f)
  dur?: number; // frames: whoosh, riser, swell and suck length
  variant?: string; // key: 'word' | 'space' | 'return' | 'back'; tick: 'crisp'; click: 'confirm'; land: 'light'; bell: 'motif'; pop: 'down'
  id?: string; // a name for QA reports
};

/** The act a frame belongs to, so QA reports read "bridge:flood" rather than a bare frame. */
const actOf = (f: number) => Object.entries(ACT).find(([, a]) => f >= a.from && f < a.from + a.dur)?.[0] ?? 'tail';
void FPS;

export default function cues(): SoundEvent[] {
  const ev: SoundEvent[] = [];

  // This film's soundtrack is the user's song, so nothing here is synthesized: these are the
  // picture's sync points, exported so av-audit and forensics can check them against the song's
  // own onsets. Each one is a frame the picture was built to hit.
  // Every sung word pops in on its syllable; every intro token is typed on its beat.
  LINES.forEach((l, i) => l.words.forEach(([, wf], k) => ev.push({ f: wf, kind: k === 0 ? 'pop' : 'key', weight: k === 0 ? 0.6 : 0.3, variant: 'word', id: `line${i}w${k}` })));
  CONFIG_LINES.forEach((row, r) => { for (let c = 0; c < row.length; c++) { const t = charFrame(r, c); if (Number.isFinite(t) && (c === 0 || charFrame(r, c - 1) !== t - 2)) ev.push({ f: t, kind: 'key', weight: 0.4, id: `type${r}.${c}` }); } });
  // The resting comma ticks on every downbeat once it exists (device.ts tickAt): the clock through the holds.
  // Before the comma exists, the config's caret blinks on the beat (Containers.tsx caretOn).
  BEATS.forEach((d, k) => ev.push(d >= TYPED_COMMA ? { f: d + 2, kind: 'tick', weight: k % 4 === DOWN ? 0.4 : 0.15, id: `tick${k}` } : { f: d, kind: 'tick', weight: 0.1, variant: 'crisp', id: `caret${k}` }));
  ev.push({ f: CUE.push, kind: 'whoosh', weight: 1, id: 'push' });
  ev.push({ f: CUE.land, kind: 'land', weight: 1, id: 'comma-lands' });
  for (const a of [21, 45]) for (let k = a + 1; k <= drumRun(a).z; k++) if (isDrum(k)) ev.push({ f: drumRollAt(k) + 10, kind: 'snap', weight: 0.8, id: `drum${k}` });
  ev.push({ f: CUE.flood, kind: 'hit', weight: 1.4, id: 'flood' });
  ev.push({ f: CUE.home, kind: 'land', weight: 1, id: 'comma-home' });
  ev.push({ f: CUE.rebuild, kind: 'hit', weight: 0.8, id: 'layers' });
  ev.push({ f: CUE.dawn, kind: 'swell', weight: 1, id: 'dawn' });
  ev.push({ f: CUE.cpu, kind: 'hit', weight: 0.8, id: 'cpu' });
  ev.push({ f: SLIP, kind: 'tick', weight: 0.6, id: 'slip' });

  for (const e of ev) {
    if (!(e.f >= 0 && e.f < TOTAL)) throw new Error(`sync: ${e.id} at f=${e.f} is outside the film (0..${TOTAL - 1})`);
    e.id = `${actOf(e.f)}:${e.id}`;
  }
  return ev;
}
