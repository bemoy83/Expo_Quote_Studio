// What a product needs of the wall it stands on or in (plan step 4, Bjørn 8.12.2026). A profile has no height limit:
// a 292 or a 94 can be mounted anywhere at any height. The limit comes from the product using it: a takdrager rests on
// the top of a whole post (2540, Byggeregel V23), a door or curtain needs a whole module's height under its header (D1,
// V23). Every reader asks here whether a module takes the product, instead of asking whether the wall is a lav vegg.
import { standardPost, RULES, type Rules } from '../rules/rules';
import type { BuiltModule } from './walls';
import { feil, type Feil } from './result';

/** A product that stands on or in a wall module, and what it needs of it. */
export type WallUse = 'beam' | 'door';

interface WallNeed {
  /** The shortest post (mm from its foot) the module may stand on. */
  minPost: (r: Rules) => number;
  /** Why not, as the user is told. */
  why: Feil;
}

export const WALL_NEEDS: Record<WallUse, WallNeed> = {
  // Byggeregel V23: the takdrager lies on the post top of a whole wall; over a lower wall it holds nothing
  beam: { minPost: standardPost, why: feil('drager-lav-vegg') },
  // Bjørn 7.12.2026: no door or curtain under 2540
  door: { minPost: standardPost, why: feil('dør-lav-vegg') },
};

/** The post a module stands on, mm from its foot: a lav vegg's shorter one, else the standard (a raise is joined on). */
export const modulePost = (m: Pick<BuiltModule, 'low'>, r: Rules = RULES) => m.low ?? standardPost(r);

/** Whether a module can carry or hold the product `use`. */
export const takes = (m: Pick<BuiltModule, 'low'>, use: WallUse, r: Rules = RULES) => modulePost(m, r) >= WALL_NEEDS[use].minPost(r);
