// Byggeregel X17: how short a textile wall may be, one limit whatever it stands on (Bjørn 28.11.2026: it follows the
// build system, not the placement). Pure.
import { wallHeight, type Rules } from '../../rules/rules';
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

/**
 * Byggeregler X14, X9: the height a drag gives a textile wall, m, from the height `h` wanted (Bjørn 29.11.2026). As the
 * length (`TextileStep`): without Fin whole metres from the standard frame height (2540, 3540, 4540 …), with Fin 500 steps
 * on the standard heights (3040, 4040 …), with Fri any height in 10 mm. Always within the lowest frame and the tallest
 * textile (X17, X14); the heights are read from the rules, never typed.
 */
export function textileHeightStep(rules: Rules, h: number, step: TextileStep): number {
  const min = rules.textile.minHeight;
  const max = rules.textile.maxHeight;
  const r3 = (x: number) => Math.round(x * 1000) / 1000;
  if (step === 'free') return r3(Math.min(max, Math.max(min, Math.round(h * 100) / 100)));
  // The full frame, as high as a wall (2540): the standard heights step from it (X14)
  const base = wallHeight(rules);
  const d = step === 'standard' ? STANDARD_STEP : 2 * STANDARD_STEP;
  const lo = base - Math.floor((base - min) / d + 1e-9) * d;
  const hi = base + Math.floor((max - base) / d + 1e-9) * d;
  return r3(Math.min(hi, Math.max(lo, base + Math.round((h - base) / d) * d)));
}

/** Byggeregel X9 with Fin, free-standing: a drawn run `L` m long on the 500 steps (500 the shortest), m. */
export const onSteps = (L: number) => Math.round(Math.max(STANDARD_STEP, Math.round(L / STANDARD_STEP) * STANDARD_STEP) * 1000) / 1000;

/** Byggeregler X14, X18: the quick heights on the pill, m: the full frame (2540) and each standard height over it up to
 *  the tallest textile (3040, 3540, 4040, 4540), read from the rules. */
export function quickHeights(rules: Rules): number[] {
  const base = wallHeight(rules);
  const n = Math.floor((rules.textile.maxHeight - base) / STANDARD_STEP + 1e-9);
  return Array.from({ length: n + 1 }, (_, i) => Math.round((base + i * STANDARD_STEP) * 1000) / 1000);
}
