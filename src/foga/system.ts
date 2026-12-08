// The Foga profiles a stand is built of, by what each is for (plan step 7b, Bjørn 8.12.2026). One list: the recipes
// (foga/recipes.ts) name their parts from it, and the drawing rules (rules/rules.ts) take their measures from the
// profile library (foga/profiles.ts, foga/nodes.ts) through it, so no measure of a profile is written down twice.
import type { ProfileName } from './profiles';

export const SYSTEM = {
  /** Every wall post: a channel on each face (V2). */
  post: '94',
  topRail: '92',
  bottomRail: '91',
  /** Takdrager (T1). */
  beam: '292',
  /** The textile frame (X1). */
  frame: '43TX',
  /** A textile corner (X7). */
  cornerPost: '92LTX',
} as const satisfies Record<string, ProfileName>;
