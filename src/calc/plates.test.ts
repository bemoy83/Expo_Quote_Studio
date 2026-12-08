import { describe, expect, it } from 'vitest'
import { DEFAULT_PRICING } from '../pricing/data'
import { ITEM } from '../pricing/data'
import { plateUses } from './plates'

const cost = (id: string) => DEFAULT_PRICING.items.get(id)!.cost

describe('a plate is priced by its size (Bjørn 8.12.2026)', () => {
  it('a size of the range is its own item, either way round, for wall, counter and fence alike', () => {
    expect(plateUses(976, 476)).toEqual([{ id: ITEM.plate(476, 976), qty: 1 }])
    expect(plateUses(476, 976, 2)).toEqual([{ id: ITEM.plate(476, 976), qty: 2 }])
    expect(plateUses(1976, 976)).toEqual([{ id: ITEM.plate(976, 1976), qty: 1 }])
  })

  it('any other size that a whole plate covers is its m²: cut from a 976 × 2440 with nothing wasted', () => {
    expect(plateUses(976, 726, 2)).toEqual([{ id: ITEM.plateM2, qty: 1.417 }])
    // A size of the range is its share of the whole one too: the plate bought, before handling
    const hdf = (id: string) => DEFAULT_PRICING.items.get(id)!.trace!.rows[0].sum
    expect(hdf(ITEM.plate(476, 976))).toBeCloseTo(hdf(ITEM.plateM2) * 0.476 * 0.976, 0)
  })

  it('one no whole plate covers is ordered to size: its m² and a surcharge per plate', () => {
    expect(plateUses(1200, 1200)).toEqual([{ id: ITEM.plateSpecialM2, qty: 1.44 }, { id: ITEM.plateSpecial, qty: 1 }])
    expect(cost(ITEM.plateSpecial)).toBeGreaterThan(0)
  })
})
