// End-card geometry: the lockup is the mark `{ , }` beside the title, centred on the paper stage.
// A slow push (1.0 -> 1.08 on E.dolly) keeps the hold alive; the comma's slot follows it.
import { TYPE } from '../brand/tokens';
import { E, lmix, prog } from '../lib/anim';
import { measureTracked } from '../lib/measure';
import { ACT, TOTAL } from '../timeline';
import { COMMA, MARK } from '../brand/Mark';

export const END = { mark: 210, gap: 44, size: 112 };
export const TITLE = 'It works on my machine';

export const lockup = () => {
  const t = TYPE.slam;
  const tw = measureTracked(TITLE, END.size, t.weight, t.track);
  const total = END.mark + END.gap + tw;
  const x0 = 960 - total / 2;
  return { x0, tw, markX: x0, markY: 540 - END.mark / 2, titleX: x0 + END.mark + END.gap, base: 540 + END.size * 0.34 };
};

/** The hold's push about the frame centre. */
export const endPush = (f: number) => lmix(1, 1.08, prog(f, ACT.end.from + 70, TOTAL, E.dolly));

/** The comma's slot in the mark (baseline-left, screen px) and its em, at frame f. */
export const endMarkSlot = (f: number) => {
  const L = lockup();
  const k = endPush(f);
  const u = END.mark / 100;
  const x = L.markX + MARK.D.x * u, y = L.markY + MARK.D.y * u;
  return { x: 960 + (x - 960) * k, y: 540 + (y - 540) * k, em: MARK.D.em * u * k };
};
export { COMMA };
