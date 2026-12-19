// The price items come from the grunnlag's rules, not from the standard rules: rules with other shelf heights get the
// shelf rails those heights need, costed from any kostgrunnlag (docs/kostmodell.md).
import { describe, expect, it } from 'vitest';
import { STANDARD, withRules } from '../calc/grunnlag';
import { railLengths } from '../domain/shelves/corners';
import { DEFAULT_PRICING, ITEM, pricingFrom } from '../pricing/data';
import { RULES, type Rules } from '../rules/rules';
import { EXAMPLE_BASIS, forItems, parseBasis, serializeBasis } from './basis';
import { basisFields } from './fields';
import { isItemId, lengthRecipe, itemDefs } from './itemDefs';

/** The standard rules with other quick heights for shelves, so other rails. */
const other: Rules = { ...RULES, shelf: { ...RULES.shelf, heights: [0.7, 1.1, 1.5] } };
const rails = (r: Rules) => itemDefs(r).filter((d) => /^hylleskinne-01-\d+$/.test(d.id));

describe('price items from the rules', () => {
  it('the standard rules give a rail for each of their standard lengths (H12), as before', () => {
    expect(rails(RULES).map((d) => d.id)).toEqual(railLengths(RULES).map(ITEM.shelfRail));
    expect(DEFAULT_PRICING).toEqual(pricingFrom(EXAMPLE_BASIS, RULES));
  });

  it('other shelf heights give their own rails, costed from the example basis without anything missing', () => {
    const lengths = railLengths(other);
    expect(lengths).not.toEqual(railLengths(RULES));
    expect(rails(other).map((d) => d.id)).toEqual(lengths.map(ITEM.shelfRail));
    const p = pricingFrom(EXAMPLE_BASIS, other);
    expect(p.missing).toEqual([]);
    for (const l of lengths) expect(p.items.get(ITEM.shelfRail(l))?.cost).toBeGreaterThan(0);
  });

  it('a longer rail costs more than a shorter one: its recipe is the 01 rail of its length', () => {
    expect(lengthRecipe(ITEM.shelfRail(1234))).toEqual({ parts: [['01', 1.234]], dg: 'utleie' });
    const [long, short] = [Math.max(...railLengths(other)), Math.min(...railLengths(other))];
    const p = pricingFrom(EXAMPLE_BASIS, other);
    expect(p.items.get(ITEM.shelfRail(long))!.cost).toBeGreaterThan(p.items.get(ITEM.shelfRail(short))!.cost);
  });

  it('a grunnlag with other rules prices with their items; the same rules keep the grunnlag', () => {
    const g = withRules(STANDARD, other);
    expect(g.pricing).toEqual(pricingFrom(STANDARD.costBasis, other));
    expect(g.code).not.toBe(STANDARD.code);
    expect(withRules(STANDARD, RULES)).toBe(STANDARD);
  });

  it('a kostgrunnlag may hold a recipe for a rail of any length, and still not for an unknown item', () => {
    expect(isItemId(ITEM.shelfRail(1234))).toBe(true);
    expect(isItemId(ITEM.post())).toBe(true);
    expect(isItemId('hylleskinne-01-')).toBe(false);
    expect(isItemId('noe-annet')).toBe(false);
    const file = JSON.parse(serializeBasis({ ...EXAMPLE_BASIS, version: '2026-12 A', fromExample: [] })) as Record<string, unknown>;
    const ok = parseBasis(JSON.stringify({ ...file, oppskrifter: { [ITEM.shelfRail(1234)]: { parts: [['01', 1.3]], dg: 'utleie' } } }));
    expect(ok.ok && ok.basis.recipes[ITEM.shelfRail(1234)]).toEqual({ parts: [['01', 1.3]], dg: 'utleie' });
    expect(parseBasis(JSON.stringify({ ...file, oppskrifter: { 'noe-annet': { dg: 'utleie' } } })).ok).toBe(false);
  });

  it('a rail recipe the kostgrunnlag lacks is the example, marked so, and never written into its file', () => {
    const own = { ...EXAMPLE_BASIS, version: '2026-12 A', fromExample: [] };
    const b = forItems(own, itemDefs(other));
    const id = ITEM.shelfRail(railLengths(other)[0]!);
    expect(b.recipes[id]).toEqual(lengthRecipe(id));
    expect(b.fromExample).toContain(`oppskrifter.${id}`);
    expect(JSON.parse(serializeBasis(b)).oppskrifter[id]).toBeUndefined();
    expect(forItems(b, itemDefs(other))).toBe(b);
    expect(lengthRecipe(ITEM.post())).toBeUndefined();
    const field = basisFields(own, other).find((f) => f.path.startsWith(`oppskrifter.${id}.`));
    expect(field?.own).toBe(false);
  });
});
