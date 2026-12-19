import { EXAMPLE_LIST } from './example-list';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PRICING, ITEM } from '../pricing/data';
import { EXAMPLE_RECIPES as ITEM_RECIPES, itemDefs } from './itemDefs';
import { RULES } from '../rules/rules';
import { EXAMPLE_BASIS as B, forItems, supplierList } from './basis';
import { basisYear, costItem, costItems, type PriceItem } from './items';
import { fogaPartPerUse, labourCost, purchaseCost } from './model';
import { OWN_SUPPLIER } from './own-list';

const base: PriceItem = { id: 'x', name: 'x', unit: 'stk', cost: 1, price: 2, time: { plukk: 1, montering: 5 } };
const P = B.params;
const year = basisYear(B);

describe('price items from the cost engine', () => {
  it('cost = parts per use + person-minutes, price from the DG target of the group', () => {
    const c = costItem(
      base,
      {
        parts: [
          ['94', 2.49],
          ['700', 1],
        ],
        dg: 'utleie',
      },
      B,
    );
    const material = fogaPartPerUse('94', year, P, EXAMPLE_LIST)! * 2.49 + fogaPartPerUse('700', year, P, EXAMPLE_LIST)!;
    expect(c.missing).toEqual([]);
    expect(c.material).toBeCloseTo(material);
    expect(c.labour).toBeCloseTo(labourCost(6, year, P));
    expect(c.item.cost).toBeCloseTo(material + c.labour, 2);
    // Indirect cost (10 %) on top, then the DG target
    expect(c.item.price).toBeCloseTo(((material + c.labour) * 1.1) / (1 - 0.75), 1);
  });
  it('work only: labour at the arbeid DG', () => {
    const c = costItem(base, { dg: 'arbeid' }, B);
    expect(c.item.cost).toBeCloseTo(labourCost(6, year, P), 2);
    expect(c.item.price).toBeCloseTo((c.item.cost * 1.1) / (1 - 1.25 / 2.25), 1);
  });
  it('a part the kostgrunnlag has no price for says which', () => {
    const c = costItem(base, { parts: [['92LL', 1]], own: [['NOPE', 1, 'plate']], dg: 'utleie' }, B);
    expect(c.missing).toEqual(['92LL', 'NOPE']);
  });
  it('an item that cannot be costed is left out and named, never given a number to stand in', () => {
    const recipes = { ...B.recipes, [ITEM.post()]: { parts: [['92LL', 1]], dg: 'utleie' } } as typeof B.recipes;
    const { [ITEM.module]: _gone, ...rest } = recipes;
    const r = costItems(itemDefs(RULES), forItems({ ...B, recipes: rest }, itemDefs(RULES)));
    expect(r.items.has(ITEM.post())).toBe(false);
    expect(r.items.has(ITEM.module)).toBe(false);
    expect(r.missing).toEqual([
      { id: ITEM.post(), name: 'Stolpe 94, 2490 mm, med justeringsfot', parts: ['92LL'] },
      { id: ITEM.module, name: 'Montering per veggmodul', parts: [] },
    ]);
  });
  it('the trace is the same arithmetic: its rows add up to the cost, its formula gives the price', () => {
    for (const it of DEFAULT_PRICING.items.values()) {
      const t = it.trace!;
      expect(t, it.id).toBeDefined();
      const rows = t.rows.reduce((a, r) => a + r.sum, 0);
      expect(rows, it.id).toBeCloseTo(it.cost, 2);
      for (const r of t.rows) expect(r.qty * r.each, `${it.id} ${r.label}`).toBeCloseTo(r.sum, 6);
      expect((t.direct * (1 + t.indirect)) / (1 - t.dg), it.id).toBeCloseTo(it.price, 2);
      expect(
        t.rows.every((r) => r.from.length > 0),
        it.id,
      ).toBe(true);
    }
    const post = DEFAULT_PRICING.items.get(ITEM.post())!.trace!;
    expect(post.rows.map((r) => r.label)).toEqual([
      'Stolpe eller skinne, fire kanaler (94)',
      'Innsats for 90-serien, M10 (700)',
      'Settskrue M10 × 65, sort (M10x65)',
      'Arbeid',
    ]);
    expect(post.rows[0].from).toContain('oppskrifter.stolpe-94-2490');
    expect(post.rows[3].from).toContain('tider.stolpe-94-2490');
  });
  it('the example basis costs every price item', () => {
    expect(DEFAULT_PRICING.missing).toEqual([]);
    expect(DEFAULT_PRICING.items.size).toBe(itemDefs(RULES).length);
  });
  it('every wall and takdrager item is costed from the example basis', () => {
    for (const [id, r] of Object.entries(ITEM_RECIPES)) {
      const it = DEFAULT_PRICING.items.get(id);
      expect(it, id).toBeDefined();
      expect(costItem(it!, r, B).missing, id).toEqual([]);
    }
  });
  it('printed textile is bought for the job: purchase with waste, at the salg DG', () => {
    const c = costItem(base, ITEM_RECIPES[ITEM.print], B);
    const buy = purchaseCost(supplierList(B, OWN_SUPPLIER), 'TRYKK-BLACKBACK', year, P)!;
    expect(c.material).toBeCloseTo(buy * (1 + P.boughtWaste));
    expect(DEFAULT_PRICING.items.get(ITEM.print)!.cost).toBeCloseTo(c.material, 2);
  });
});
