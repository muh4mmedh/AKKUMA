// The single source of truth for time. Picture (src/acts, src/stage), and QA (scripts/grid-check.ts)
// import this file, so a change here moves everything together. Keep it free of React and CSS.
//
// This film runs on a SUPPLIED track (the user's song, ~122.45 BPM = 29.4 f per beat). Its beat is
// not a whole number of frames, so per timing-grid.md §2 the film stays at 60 fps and every cue is
// the nearest frame to a measured beat or sung word (src/song.ts), never a b() grid position. BPM
// below is only the nominal grid the scaffold and grid-check need; every cue is declared off-grid
// with the reason "supplied track" in OFFGRID.
import { BEATS, DOWN, LINES, SONG_END, type Section } from './song';

export const FPS = 60;
export const BPM = 120; // nominal only: the real grid is BEATS in song.ts (see above)
export const W = 1920;
export const H = 1080;
export const BEAT = (60 / BPM) * FPS;
export const BAR = BEAT * 4;
export const b = (bar: number, beat = 0, sub = 0) => Math.round(((bar - 1) * 4 + beat) * BEAT + sub * (BEAT / 4));
export const f60 = (frames: number) => Math.round((frames * FPS) / 60);

/** The song carries its own fade; the picture holds to its last sample. */
export const TAIL = 0;
export const TOTAL = SONG_END;

/** Downbeat frames of the song. */
export const DOWNBEATS = BEATS.filter((_, i) => i % 4 === DOWN);

// Acts: one per song section. Each opens on its first sung word (most sections open on a pickup a
// beat or two before the downbeat) minus a 6 f lead, so its picture is set when the word lands.
const firstOf = (sec: Section) => LINES.find((l) => l.sec === sec)!.in - 6;
const starts = {
  intro: 0,
  verse1: firstOf('verse1'),
  pre: firstOf('pre'),
  chorus: firstOf('chorus'),
  verse2: firstOf('verse2'),
  bridge: firstOf('bridge'),
  final: firstOf('final'),
  outro: firstOf('outro'),
  end: LINES[60].end + 30, // the end card builds after the last sung word
};
const order = Object.keys(starts) as (keyof typeof starts)[];
export const ACT = Object.fromEntries(
  order.map((k, i) => [k, { from: starts[k], dur: (i + 1 < order.length ? starts[order[i + 1]] : TOTAL) - starts[k] }]),
) as Record<keyof typeof starts, { from: number; dur: number }>;

// Named sync points (absolute frames).
export const CUE = {
  push: LINES[1].words[1][1], // "push": the config is pushed off and the comma falls out
  land: LINES[1].words[2][1] + 10, // the comma lands on the eye line (contact frame): landing 1 of 2
  wait: LINES[42].words[0][1], // "Wait...": the bridge; the config comes back with its empty slot
  flood: LINES[42].words[4][1], // "comma.": the one accent flood (portal opens inside the comma)
  home: LINES[42].words[4][1] + 70, // the comma locks into the config's slot: landing 2 of 2
  rebuild: LINES[44].words[0][1], // "Rebuild": the image layers explode
  dawn: LINES[56].words[0][1], // "Build passing.": the stage flips to paper
  wait2: LINES[57].words[0][1], // "Wait.": the hole; everything holds
  cpu: LINES[58].words[3][1], // "CPU": the core bars sweep
  end: TOTAL - 1,
};
/** On the end card, after the title has held: the comma slips out of the mark, one more time. */
export const SLIP = ACT.end.from + 200;

// Every cue here sits on the song's measured grid, not on the nominal b() grid.
export const OFFGRID: Record<string, string> = Object.fromEntries(Object.keys(CUE).map((k) => [k, 'supplied track (122.45 BPM, measured word/beat frame)']));

export type Copy = {
  id: string;
  text: string;
  in: number;
  resolved: number;
  out: number;
  kind?: 'copy' | 'ui';
};

/** When line i starts to leave: right after its last word, but always clear before the next line sings. */
export const exitOf = (i: number) => {
  const l = LINES[i];
  const last = l.words[l.words.length - 1][1];
  const next = i + 1 < LINES.length ? LINES[i + 1].in : TOTAL;
  const hold = Math.max(last + 18, l.end + 6);
  // Before a long instrumental gap or one of the song's holes, the line stays and creeps until the next one.
  return Math.min(next - 22, i + 1 < LINES.length && next - hold > 150 ? next - 40 : hold);
};

// Lyrics are the song's words, so they are tracked as kind 'ui' (counted apart from the film's own
// copy budget, BRIEF.md). The end-card title is the film's only copy.
export const COPY: Copy[] = [
  ...LINES.map((l) => ({
    id: `line${l.i}`,
    text: l.text,
    in: l.in,
    resolved: l.words[l.words.length - 1][1] + 20,
    out: Math.max(l.words[l.words.length - 1][1] + 20, exitOf(l.i)),
    kind: 'ui' as const,
  })),
  { id: 'title', text: 'It works on my machine', in: ACT.end.from + 20, resolved: ACT.end.from + 80, out: TOTAL },
];

export const copy = (id: string): Copy => {
  const c = COPY.find((x) => x.id === id);
  if (!c) throw new Error(`timeline: no COPY entry "${id}"`);
  return c;
};
