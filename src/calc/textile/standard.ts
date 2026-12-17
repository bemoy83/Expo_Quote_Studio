// Byggeregel X9: whether a frame is on standard lengths, and the nearest standard lengths to suggest for one that is
// cut. Only for a frame whose rails could be a standard length: one rail, no 92LTX corner (a rail toward a corner post
// is always cut, X7; a spliced rail is judged by its pieces, cutPieces).
import { RECIPES, type TextileFrameRecipe } from '../../foga/recipes';
import type { FrameParts } from '../../foga/structure';
import { isStandardLength } from './common';

interface FrameLike {
  /** Rail length, mm (the run length of a frame without corners). */
  length: number;
  nCorners: number;
  railCuts: readonly number[];
}

/** «standard» or «kapp» for a frame that could be on standard lengths; null for one that is always cut. */
export function lengthKind(f: FrameLike, r: TextileFrameRecipe = RECIPES.textileFrame): 'standard' | 'kapp' | null {
  if (f.nCorners > 0 || f.railCuts.length !== 1) return null;
  return isStandardLength(f.railCuts[0], r) ? 'standard' : 'kapp';
}

/** The nearest standard lengths below and above a cut frame's length, at least `min` and at most one rail, mm. Empty
 *  for a frame on standard lengths or one that is always cut. */
export function standardChoices(f: FrameLike, min: number, r: TextileFrameRecipe = RECIPES.textileFrame): number[] {
  if (lengthKind(f, r) !== 'kapp') return [];
  const L = f.railCuts[0];
  const ok = r.standard.filter((x) => x >= min && x <= r.maxRail);
  const below = ok.filter((x) => x < L).sort((a, b) => b - a)[0];
  const above = ok.filter((x) => x > L).sort((a, b) => a - b)[0];
  return [below, above].filter((x): x is number => x !== undefined);
}

/** The 43TX pieces of a frame cut for the job, length and qty (Byggeregel X9): a length outside the standard ones. A
 *  splice piece at a standard length is picked like any other (Bjørn 16.12.2026: the splice is mitred). */
export function cutPieces(p: FrameParts, r: TextileFrameRecipe = RECIPES.textileFrame): [number, number][] {
  return p.cuts.filter(([l, q]) => q > 0 && !isStandardLength(l, r)).map(([l, q]): [number, number] => [l, q]);
}
