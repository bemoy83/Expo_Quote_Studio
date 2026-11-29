// Byggeregel X17: how short a textile wall may be, one limit whatever it stands on (Bjørn 28.11.2026: it follows the
// build system, not the placement). Pure.
import type { Rules } from '../../rules/rules';
import { metreGap, STANDARD_CC, standardLengths } from '../../foga/recipes';

/** Byggeregel X17: the shortest span a frame on a wall is drawn in, m: the shortest frame of any textile wall plus the
 *  side deduction and air (X2), so the frame itself is as short as one on foot plates may be. */
export const minSpan = (rules: Rules) => rules.textile.minLength + (rules.textile.inFrame.side + rules.textile.inFrame.air) / 1000;

/** Byggeregel X17: the message when a textile wall is shorter than the shortest frame. */
export const tooShort = (rules: Rules) => `Tekstilveggen må være minst ${String(rules.textile.minLength).replace('.', ',')} m`;

/**
 * How the textile pen and a textile wall's end grips step (Bjørn 29.11.2026): `metre` without Fin, whole metres (a
 * frame filling a metre is 970, X9); `standard` with Fin or Shift, the standard lengths on the shelf (X9: c/c − 30 and
 * c/c + 40 in 500 c/c steps), never a cut; `free` with Fri or Alt, any length in 10 mm, cut.
 */
export type TextileStep = 'metre' | 'standard' | 'free';

/** The step of a drag: Fri wins over Fin, as they never are on together. */
export const textileStepOf = (fine: boolean, free: boolean): TextileStep => (free ? 'free' : fine ? 'standard' : 'metre');

/** Byggeregel X9: with Fin a frame on a wall ends on the 500 grid from the wall's start (Bjørn 29.11.2026: «500 steg»),
 *  so inside a span it is a c/c − 30 standard and past a free end gross. m. */
export const STANDARD_STEP = STANDARD_CC.step / 1000;

let shelf: { key: string; lengths: number[] } | null = null;

/** Byggeregel X9: every standard length of a free-standing frame, m, shortest first. Past one rail (5 m) the same
 *  c/c steps go on, the frame spliced. */
export function standardFrames(rules: Rules): number[] {
  const s = rules.textile.inFrame;
  const key = `${metreGap(s)}:${s.prof}`;
  if (shelf?.key !== key) {
    const lengths = standardLengths({ step: STANDARD_CC.step, max: 40 * STANDARD_CC.step }, metreGap(s), s.prof, Infinity);
    shelf = { key, lengths: lengths.map((x) => x / 1000) };
  }
  return shelf.lengths.filter((x) => x >= rules.textile.minLength - 1e-9);
}

/** Byggeregel X9: the standard length nearest `L` m, at least the shortest standard. */
export function nearestStandard(rules: Rules, L: number): number {
  let best = standardFrames(rules)[0];
  for (const x of standardFrames(rules)) if (Math.abs(x - L) < Math.abs(best - L)) best = x;
  return best;
}
