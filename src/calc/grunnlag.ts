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
import { DEFAULT_PRICING, pricingFrom, type PricingData } from '../pricing/data';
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

/** The code of a grunnlag: the rules' and catalog's fingerprint, then the price items' (which covers the kostgrunnlag). */
const codeOf = (p: GrunnlagParts, pricing: PricingData) => `${fingerprint({ rules: p.rules, catalog: p.catalog })}-${pricing.code}`;

/** A grunnlag from its parts. `pricing` may be given when it is already costed from this `costBasis`. */
export function grunnlag(p: GrunnlagParts, pricing: PricingData = pricingFrom(p.costBasis)): Grunnlag {
  return { rules: p.rules, catalog: p.catalog, costBasis: p.costBasis, pricing, code: codeOf(p, pricing) };
}

/** The standard grunnlag: the building rules, the product catalog and the example kostgrunnlag as the app ships them.
 *  What a sketch without a grunnlag of its own is calculated with, and what the tests run on. */
export const STANDARD: Grunnlag = grunnlag({ rules: RULES, catalog: DEFAULT_CATALOG, costBasis: EXAMPLE_BASIS }, DEFAULT_PRICING);

/** `g` with other rules (a new grunnlag, new code). */
export const withRules = (g: Grunnlag, rules: Rules): Grunnlag => (rules === g.rules ? g : grunnlag({ ...g, rules }, g.pricing));

/** `g` with another catalog (a new grunnlag, new code). */
export const withCatalog = (g: Grunnlag, catalog: Catalog): Grunnlag => (catalog === g.catalog ? g : grunnlag({ ...g, catalog }, g.pricing));

/** `g` with another kostgrunnlag, its price items costed from it (a new grunnlag, new code). */
export const withCostBasis = (g: Grunnlag, costBasis: CostBasis): Grunnlag => (costBasis === g.costBasis ? g : grunnlag({ ...g, costBasis }));
