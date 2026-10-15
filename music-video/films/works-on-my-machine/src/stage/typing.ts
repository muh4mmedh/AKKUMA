// The intro: the config object is typed on the beat, one token every second beat, each token's
// letters 2 f apart (a 30 char/s burst). The comma is its own token: the device is born typed.
import { BEATS } from '../song';
import { CONFIG_LINES } from './containers';

/** Tokens: [row, from col, to col). Spaces and indentation appear with the token after them. */
const TOKENS: [number, number, number][] = [
  [0, 0, 1], // {
  [1, 0, 9], //   "host":
  [1, 9, 19], //  "0.0.0.0"
  [1, 19, 20], // ,   <- the device
  [2, 0, 9], //   "port":
  [2, 9, 14], //  8080
  [3, 0, 1], // }
];
const FIRST_BEAT = 2;
const CHAR = 2;

/** Frame at which character `col` of config row `row` appears. */
export const charFrame = (row: number, col: number) => {
  const k = TOKENS.findIndex(([r, a, b]) => r === row && col >= a && col < b);
  if (k < 0) return Infinity;
  const [, a] = TOKENS[k];
  return BEATS[FIRST_BEAT + 2 * k] + (col - a) * CHAR;
};

/** Frame the comma is typed. */
export const TYPED_COMMA = charFrame(1, 19);
/** Frame the last character is typed. */
export const TYPED_DONE = charFrame(3, 0);

/** How much of row `row` is visible at frame f (columns). */
export const typedCols = (row: number, f: number) => {
  const s = CONFIG_LINES[row];
  let n = 0;
  for (let c = 0; c < s.length; c++) if (charFrame(row, c) <= f) n = c + 1;
  return n;
};
