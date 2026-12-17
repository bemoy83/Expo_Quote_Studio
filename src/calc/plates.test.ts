import { describe, expect, it } from 'vitest';
import { DEFAULT_PRICING, ITEM } from '../pricing/data';
import { plateUses } from './plates';

const cost = (id: string) => DEFAULT_PRICING.items.get(id)!.cost;

describe('a plate is priced by its size (Bjørn 8.12.2026)', () => {
  it('a size of the range is its own item, either way round, for wall, counter and fence alike', () => {
    expect(plateUses(976, 476)).toEqual([{ id: ITEM.plate(476, 976), qty: 1 }]);
    expect(plateUses(726, 976, 2)).toEqual([{ id: ITEM.plate(726, 976), qty: 2 }]);
    expect(plateUses(1976, 976)).toEqual([{ id: ITEM.plate(976, 1976), qty: 1 }]);
  });

  it('cut from a whole 976 × 2440 with nothing wasted: its share by area', () => {
    expect(cost(ITEM.plate(476, 976))).toBeCloseTo((cost(ITEM.plate(976, 2440)) * 476 * 976) / (976 * 2440), 0);
  });

  it('one outside the range is ordered to size: its m² and a surcharge per plate', () => {
    expect(plateUses(1200, 1200)).toEqual([
      { id: ITEM.plateSpecialM2, qty: 1.44 },
      { id: ITEM.plateSpecial, qty: 1 },
    ]);
    expect(plateUses(600, 600)).toEqual([
      { id: ITEM.plateSpecialM2, qty: 0.36 },
      { id: ITEM.plateSpecial, qty: 1 },
    ]);
    expect(cost(ITEM.plateSpecial)).toBeGreaterThan(0);
  });
});
