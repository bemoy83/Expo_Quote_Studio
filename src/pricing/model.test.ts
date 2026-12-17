import { describe, expect, it } from 'vitest';
import { dgOf, priceLine, sumItems } from './model';
import type { PriceItem } from '../cost/items';

const list = new Map<string, PriceItem>([
  ['a', { id: 'a', name: 'A', unit: 'stk', cost: 10, price: 20, transfer: 'leie', time: { plukk: 6 } }],
  ['b', { id: 'b', name: 'B', unit: 'm²', cost: 30, price: 50, transfer: 'salg' }],
]);

describe('price model', () => {
  it('sums cost, price and time per step of the items; rental + sale is blandet', () => {
    expect(
      sumItems(
        [
          { id: 'a', qty: 3 },
          { id: 'b', qty: 0.5 },
        ],
        list,
      ),
    ).toEqual({ cost: 45, price: 85, time: { plukk: 18 }, transfer: 'blandet', missing: [] });
    expect(
      sumItems(
        [
          { id: 'a', qty: 1 },
          { id: 'x', qty: 1 },
        ],
        list,
      ).missing,
    ).toEqual(['x']);
  });
  it('sum: unit price from the items, rounded to whole kroner', () => {
    // 3 × 20 + 0,5 × 50 = 85 over 2 units → 42,5 → 43
    const p = priceLine(
      2,
      'sum',
      { price: 999 },
      [
        { id: 'a', qty: 3 },
        { id: 'b', qty: 0.5 },
      ],
      list,
    );
    expect(p).toMatchObject({ price: 43, cost: 45, strategy: 'sum' });
    expect(p.dg).toBeCloseTo(dgOf(86, 45));
  });
  it('fast: own price; cost from the built items when known, else own cost', () => {
    expect(priceLine(2, 'fast', { price: 60 }, [{ id: 'a', qty: 2 }], list)).toMatchObject({ price: 60, cost: 20 });
    expect(priceLine(2, 'fast', { price: 60, cost: 25 }, null, list)).toMatchObject({ price: 60, cost: 50 });
    expect(priceLine(2, 'fast', { price: 60 }, null, list)).toMatchObject({ cost: null, dg: null, time: {} });
    expect(priceLine(3, 'fast', { price: 60, time: { montering: 2 } }, null, list).time).toEqual({ montering: 6 });
  });
  it('sum with a missing item falls back to own price, cost unknown', () => {
    expect(priceLine(1, 'sum', { price: 70, cost: 5 }, [{ id: 'x', qty: 1 }], list)).toMatchObject({ price: 70, strategy: 'fast', cost: 5 });
  });
});
