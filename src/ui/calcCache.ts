// The calculation of a variant, kept while the variant is unchanged. calc is pure, so the result is kept per grunnlag,
// stand-wall terms and variant object, and unchanged variants are not recalculated. A new grunnlag (product list,
// production assumptions, kostgrunnlag) is a new object (ui/grunnlag.ts), so it never meets an answer from an old one,
// and the answers for one no longer in use go with it.
import { calc, type CalcResult } from '../calc/calc';
import type { Grunnlag } from '../calc/grunnlag';
import type { StandWallTerms, Variant } from '../domain/types';
import { current } from './grunnlag';

const cache = new WeakMap<Grunnlag, WeakMap<StandWallTerms, WeakMap<Variant, CalcResult>>>();

/** `v` calculated with `g` (by default the grunnlag in use) and stand-wall terms `terms`. */
export function calcOf(v: Variant, terms: StandWallTerms, g: Grunnlag = current().grunnlag): CalcResult {
  let byTerms = cache.get(g);
  if (!byTerms) cache.set(g, (byTerms = new WeakMap()));
  let byVariant = byTerms.get(terms);
  if (!byVariant) byTerms.set(terms, (byVariant = new WeakMap()));
  let r = byVariant.get(v);
  if (!r) {
    r = calc(v, g, terms);
    byVariant.set(v, r);
  }
  return r;
}
