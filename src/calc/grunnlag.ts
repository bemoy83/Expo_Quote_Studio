// The grunnlag: everything the calculation runs on, as one value. Building rules, the product catalog, the kostgrunnlag
// and the price items costed from it, and a code that tells which of all this a result was calculated with. Nothing in
// calc/ or domain/ reads the rules from a global: they come in here, so a quote can be calculated with the rules and
// prices it was made with, and a customer or a date can have a grunnlag of its own (docs/arkitektur.md, section 5).
//
// A grunnlag is never changed in place. A change (an edited catalog, another kostgrunnlag, other production
// assumptions) makes a new one with a new code, so anything kept per grunnlag (a cache) cannot give an old answer.
import { DEFAULT_CATALOG } from '../catalog/defaultCatalog';
import type { Catalog } from '../catalog/types';
import { EXAMPLE_BASIS, type CostBasis } from '../cost/basis';
import { fingerprint } from '../cost/fingerprint';
import { RECIPES } from '../foga/recipes';
import { DEFAULT_PRICING, pricingFrom, type PricingData } from '../pricing/data';
import { MEASURES } from '../rules/measures';
import { RULES, type Rules } from '../rules/rules';

export interface Grunnlag {
  readonly rules: Rules;
  readonly catalog: Catalog;
  readonly costBasis: CostBasis;
  /** The price items, costed from `costBasis`. */
  readonly pricing: PricingData;
  /** Which grunnlag this is: the same rules, catalog and kostgrunnlag give the same code, any change another. */
  readonly code: string;
}

export interface GrunnlagParts {
  rules: Rules;
  catalog: Catalog;
  costBasis: CostBasis;
}

/** The system the app is built on: the Foga recipes and the system measures (rules/measures.ts). Not a choice a grunnlag
 *  makes, the same for every grunnlag of one app version, but in its code, so a result calculated by an app with other
 *  recipes can be told apart (docs/arkitektur.md §5). */
export const SYSTEM_CODE = fingerprint({ recipes: RECIPES, measures: MEASURES });

/** The code of a grunnlag: the rules' and catalog's fingerprint, the price items' (which covers the kostgrunnlag), then
 *  the system's. */
const codeOf = (p: GrunnlagParts, pricing: PricingData) => `${fingerprint({ rules: p.rules, catalog: p.catalog })}-${pricing.code}-${SYSTEM_CODE}`;

/** The rule values that are system measures (rules/measures.ts), as the rules hold them. */
const measuresIn = (r: Rules) =>
  JSON.stringify([
    r.wall.span.max,
    r.wall.span.min,
    r.wall.span.step,
    r.wall.height,
    r.wall.feet,
    r.wall.post,
    r.wall.raise.lengths,
    r.fence.span.max,
    r.fence.span.min,
    r.fence.span.step,
    r.fence.post,
    r.textile.depth,
    r.floor.cell,
    r.floor.rollEnd,
  ]);
const M = MEASURES;
const MEASURED = JSON.stringify([
  M.wall.span.max,
  M.wall.span.min,
  M.wall.span.step,
  M.wall.height,
  M.wall.feet,
  M.wall.post,
  M.wall.raise,
  M.fence.span.max,
  M.fence.span.min,
  M.fence.span.step,
  M.fence.post,
  M.textile.depth,
  M.floor.cell,
  M.floor.rollEnd,
]);

/** Whether `r` has the system measures: a sketch is drawn in them, so rules with others cannot calculate it. */
export const hasMeasures = (r: Rules) => measuresIn(r) === MEASURED;

/** A grunnlag from its parts. Rules whose system measures differ from rules/measures.ts are refused (an error): the
 *  sketch's walls, heights and frames are drawn in those, so the calc would build another stand than the one drawn.
 *  `pricing` may be given when it is already costed from this `costBasis` with these `rules`. */
export function grunnlag(p: GrunnlagParts, pricing: PricingData = pricingFrom(p.costBasis, p.rules)): Grunnlag {
  if (!hasMeasures(p.rules)) throw new Error('Reglene har andre systemmål enn skissen er tegnet i (rules/measures.ts)');
  return { rules: p.rules, catalog: p.catalog, costBasis: p.costBasis, pricing, code: codeOf(p, pricing) };
}

/** The standard grunnlag: the building rules, the product catalog and the example kostgrunnlag as the app ships them.
 *  What a sketch without a grunnlag of its own is calculated with, and what the tests run on. */
export const STANDARD: Grunnlag = grunnlag({ rules: RULES, catalog: DEFAULT_CATALOG, costBasis: EXAMPLE_BASIS }, DEFAULT_PRICING);

/** `g` with other rules (a new grunnlag, new code), its price items those of the new rules (`itemDefs`). */
export const withRules = (g: Grunnlag, rules: Rules): Grunnlag => (rules === g.rules ? g : grunnlag({ ...g, rules }));

/** `g` with another catalog (a new grunnlag, new code). */
export const withCatalog = (g: Grunnlag, catalog: Catalog): Grunnlag => (catalog === g.catalog ? g : grunnlag({ ...g, catalog }, g.pricing));

/** `g` with another kostgrunnlag, its price items costed from it (a new grunnlag, new code). */
export const withCostBasis = (g: Grunnlag, costBasis: CostBasis): Grunnlag => (costBasis === g.costBasis ? g : grunnlag({ ...g, costBasis }));
