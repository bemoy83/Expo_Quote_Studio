import { describe, expect, it } from 'vitest';
import type { PriceItem } from '../cost/items';
import { dgTarget, targetPrice, orderDrag } from './target';

// a: rental, cost 10, target price 40 (DG 75 %); b: sale, cost 30, target price 39 (DG 23 %); c: not costed by the engine
const tr = (direct: number, price: number) => ({ rows: [], direct, indirect: 0, dg: 1 - direct / price, dgGroup: 'utleie' as const, price });
const list = new Map<string, PriceItem>([
  ['a', { id: 'a', name: 'A', unit: 'stk', cost: 10, price: 40, trace: tr(10, 40) }],
  ['b', { id: 'b', name: 'B', unit: 'stk', cost: 30, price: 39, trace: tr(30, 39) }],
  ['c', { id: 'c', name: 'C', unit: 'stk', cost: 5, price: 9 }],
]);

describe('DG target from the price items', () => {
  it('a line: its items’ target prices; none without uses, cost or a costed item', () => {
    expect(
      targetPrice(
        {
          sum: 100,
          cost: 40,
          uses: [
            { id: 'a', qty: 1 },
            { id: 'b', qty: 1 },
          ],
        },
        list,
      ),
    ).toBe(79);
    expect(targetPrice({ sum: 100, cost: 40 }, list)).toBeNull();
    expect(targetPrice({ sum: 100, cost: null, uses: [{ id: 'a', qty: 1 }] }, list)).toBeNull();
    expect(
      targetPrice(
        {
          sum: 100,
          cost: 15,
          uses: [
            { id: 'a', qty: 1 },
            { id: 'c', qty: 1 },
          ],
        },
        list,
      ),
    ).toBeNull();
  });
  it('a set: target is the cost-weighted mix; below when the sum is under the target price', () => {
    // rental and sale together: cost 40, target price 79 → target 49 %
    const r = dgTarget(
      [
        {
          sum: 60,
          cost: 40,
          uses: [
            { id: 'a', qty: 1 },
            { id: 'b', qty: 1 },
          ],
        },
      ],
      list,
    )!;
    expect(r.target).toBeCloseTo(1 - 40 / 79);
    expect(r.dg).toBeCloseTo(1 - 40 / 60);
    expect(r.below).toBe(true);
    expect(
      dgTarget(
        [
          {
            sum: 80,
            cost: 40,
            uses: [
              { id: 'a', qty: 1 },
              { id: 'b', qty: 1 },
            ],
          },
        ],
        list,
      )!.below,
    ).toBe(false);
  });
  it('rounding to whole kroner on an engine-priced line is not below', () => {
    expect(dgTarget([{ sum: 39.6, cost: 10, uses: [{ id: 'a', qty: 1 }] }], list)!.below).toBe(false);
  });
  it('a discount on the lines can take them below the target', () => {
    const l = [
      {
        sum: 80,
        cost: 40,
        uses: [
          { id: 'a', qty: 1 },
          { id: 'b', qty: 1 },
        ],
      },
    ];
    expect(dgTarget(l, list, 0)!.below).toBe(false);
    expect(dgTarget(l, list, 0.1)!.below).toBe(true);
    expect(dgTarget(l, list, 0.1)!.dg).toBeCloseTo(1 - 40 / 72);
  });
  it('lines without a target are left out; none at all gives null', () => {
    const r = dgTarget(
      [
        { sum: 40, cost: 10, uses: [{ id: 'a', qty: 1 }] },
        { sum: 1, cost: 100 },
      ],
      list,
    )!;
    expect(r.dg).toBeCloseTo(0.75);
    expect(dgTarget([{ sum: 1, cost: 100 }], list)).toBeNull();
  });
});

describe('order cost under DG (docs/prismodell.md §5)', () => {
  const met = { target: 0.6, dg: 0.7, below: false };
  it('named when the stand meets its target without the order cost, but not with it', () => {
    expect(orderDrag(-0.82, 516, 283, met)).toBe(516);
    expect(orderDrag(0.65, 516, 3776, met)).toBeNull();
  });
  it('not when other lines pull the stand down by themselves (E1: floor and furniture without a target)', () => {
    // 0,42 + 516 / 3776 = 0,56: still under 0,6 without the order cost
    expect(orderDrag(0.42, 516, 3776, met)).toBeNull();
  });
  it('not when the lines are below by themselves, there is no target or no order cost', () => {
    expect(orderDrag(0.2, 516, 1000, { ...met, below: true })).toBeNull();
    expect(orderDrag(0.2, 516, 1000, null)).toBeNull();
    expect(orderDrag(0.2, 0, 1000, met)).toBeNull();
  });
});
