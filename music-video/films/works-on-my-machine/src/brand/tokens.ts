// Brand tokens: the only place a colour, face or type size is written down. Acts import these;
// scripts/lint-film.mjs fails any hex colour that is not declared here.
//
// The film's own look, derived from the song's world (TREATMENT.md): a graphite 2 AM stage that
// turns to paper at dawn, one red that means only "the missing comma", Space Grotesk (a grotesk
// cut from a mono: it sits next to code without looking like a template) plus JetBrains Mono for
// the code the song names. Built with scripts/palette.py (out/qa/palette.json).
import type React from 'react';
import { safeInsets } from '../lib/safe';
import { H, W } from '../timeline';

export const C = {
  ink: '#100E0D', // the night stage (OKLCH 0.165 0.004 27)
  ink2: '#1B1918', // raised surfaces on the stage: the config card, the terminal
  line: '#32302F', // hairlines on the stage, >= 1.5 px
  paper: '#F5F3F2', // type on the stage; the dawn stage for the outro and end card
  mist: '#E0DDDD', // panels on paper
  mute: '#A6A4A3', // WAS tone and secondary text on ink (7.8:1)
  next: '#4C4948', // dim tone on ink: lines and labels waiting their turn
  inkDay: '#110F0E', // type on the paper stage (17.8:1)
  muteDay: '#6B6868', // WAS tone on paper (5.1:1)
  lineDay: '#DBD8D8', // hairlines on paper
  // The one accent, and what it means: THE MISSING COMMA, the bug. It is the comma, and nothing
  // else is ever red: no error states, no 500s, no alerts. The eye learns it in the intro and
  // follows it all night. It floods the frame exactly once (the bridge).
  accent: '#FF655A', // on the ink stage: 6.7:1, L 0.70
  accentDay: '#EA3D38', // the same hue at paper-stage lightness (3.7:1 on paper): the comma after dawn
  white: '#FFFFFF', // only the starter Cursor fx uses it
};

export const FONT = {
  text: '"Space Grotesk Variable", system-ui, sans-serif', // the film's one sans, for every role; typeStyle and measure.ts read it
  mono: '"JetBrains Mono Variable", ui-monospace, monospace',
};

/** Faces the FontGate waits for before anything renders or measures (one entry per weight in use). */
export const FACES = ['500 16px "Space Grotesk Variable"', '600 16px "Space Grotesk Variable"', '700 16px "Space Grotesk Variable"', '500 16px "JetBrains Mono Variable"'];

/** Layout unit: 1 at 1080p, scales every size with the short side of the frame (16:9, 9:16, 1:1). */
export const U = Math.min(W, H) / 1080;

// One token per role, reused everywhere, so nothing is "almost matched" (size in px at 1080p).
export const TYPE = {
  lyric: { size: 128, weight: 600, track: -0.03, lead: 1.02 }, // a sung line, one at a time, left-aligned on the eye line
  slam: { size: 168, weight: 700, track: -0.04, lead: 0.96 }, // chorus lines (centred on the drum) and the end-card title
  hero: { size: 300, weight: 700, track: -0.05, lead: 0.9 }, // the blur-swap's giant words
  secondary: { size: 46, weight: 500, track: -0.01, lead: 1.15 }, // labels that carry meaning (swarm, merge)
  code: { size: 54, weight: 500, track: 0, lead: 1.3 }, // the config file and terminal (JetBrains Mono)
  ui: { size: 28, weight: 500, track: 0, lead: 1.3 }, // smallest readable size on screen
  display: { size: 104, weight: 600, track: -0.03, lead: 1.04 }, // the starter fx components' default role (= lyric)
};

/** CSS for a type role at a size (px). Tabular figures always, so numbers never jitter in width. */
export const typeStyle = (role: keyof typeof TYPE, size = TYPE[role].size * U): React.CSSProperties => ({
  fontFamily: role === 'code' ? FONT.mono : FONT.text,
  fontSize: size,
  fontWeight: TYPE[role].weight,
  letterSpacing: `${TYPE[role].track}em`,
  lineHeight: TYPE[role].lead,
  fontVariantNumeric: 'tabular-nums',
  whiteSpace: 'pre',
});

/**
 * Safe margins for a w x h frame as a symmetric envelope: the larger inset of each pair from the
 * frame's safe-zone preset (src/lib/safe.ts), so a centred layout that fits inside clears every
 * side. 96 x 64 px at 1920x1080; 120 x 420 at 1080x1920, where the feed zones are asymmetric
 * (use safeBox() from lib/safe.ts there to centre on the clear band instead of the frame).
 */
export const safeArea = (w: number, h: number) => {
  const i = safeInsets(undefined, w, h);
  return { x: Math.max(i.left, i.right), y: Math.max(i.top, i.bottom) };
};
/** The film's safe margins; text stays inside them (scripts/layout-audit.sh checks). */
export const SAFE = safeArea(W, H);
