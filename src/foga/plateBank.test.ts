import { describe, expect, it } from 'vitest'
import { fromStock } from './plateBank'
import { plateWidth } from './section'

describe('plate bank (plan step 5): a plate is a part with two measures, turned as it stands', () => {
  it('a whole module takes the standard plate uncut', () => {
    expect(fromStock(plateWidth(1000), 2440)).toEqual({ size: [976, 2440], cut: false })
  })
  it('a lav vegg 1000 c/c on 2040 and a fence 2000 c/c on 1040 take the same plate, turned', () => {
    expect(fromStock(976, 1976)).toEqual({ size: [976, 1976], cut: false })
    expect(fromStock(plateWidth(2000), 976)).toEqual({ size: [1976, 976], cut: false })
  })
  it('a shorter module is cut from the plate it fits', () => {
    expect(plateWidth(750)).toBe(726)
    expect(fromStock(726, 2440)).toEqual({ size: [976, 2440], cut: true })
  })
  it('both sides over 976: none in stock (a stock limit, not the system\'s)', () => {
    expect(fromStock(1976, 1476)).toBeNull()
  })
})
