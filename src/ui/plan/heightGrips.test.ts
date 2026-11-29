// Checks Byggeregel X14 (docs/byggeregler.md): the height grip of a textile wall, the same on a wall and on foot plates,
// steps in whole metres from 2540, in 500 with Fin and in 10 mm with Fri, within the lowest frame and the tallest textile.
import { describe, expect, it } from 'vitest'
import { RULES } from '../../rules/rules'
import { createVariant } from '../../domain/variant'
import { addFreeTextile } from '../../domain/textile/free'
import { addTextileSpan } from '../../domain/textile/inFrame'
import { textileHeightStep } from '../../domain/textile/limits'
import { dragHeight, heightGripOf, heightOf } from './heightGrips'

describe('X14 textile height steps', () => {
  it('whole metres from the full frame, 500 with Fin, 10 mm with Fri', () => {
    expect(textileHeightStep(RULES, 3.2, 'metre')).toBe(3.54)
    expect(textileHeightStep(RULES, 2.9, 'metre')).toBe(2.54)
    expect(textileHeightStep(RULES, 3.2, 'standard')).toBe(3.04)
    expect(textileHeightStep(RULES, 3.33, 'standard')).toBe(3.54)
    expect(textileHeightStep(RULES, 3.207, 'free')).toBe(3.21)
  })
  it('never under the lowest frame nor over the tallest textile, on the steps', () => {
    expect(textileHeightStep(RULES, 9, 'metre')).toBe(4.54)
    expect(textileHeightStep(RULES, 9, 'standard')).toBe(4.54)
    expect(textileHeightStep(RULES, 9, 'free')).toBe(RULES.textile.maxHeight)
    expect(textileHeightStep(RULES, 0, 'metre')).toBe(0.54)
    expect(textileHeightStep(RULES, 0, 'standard')).toBe(0.54)
    expect(textileHeightStep(RULES, 0, 'free')).toBe(RULES.textile.minHeight)
  })
})

describe('the height grip', () => {
  const v0 = createVariant('A', { width: 8, depth: 6, type: 'row' })
  it('on a frame on a wall and on one on foot plates alike', () => {
    const w = addTextileSpan(v0, RULES, 'side-back', 1, 1, 2)
    if (!w || 'error' in w) throw new Error('no frame')
    const f = addFreeTextile(w.v, RULES, [1, 4], [3, 4])
    if ('error' in f) throw new Error(f.error)
    for (const id of [w.id, f.id]) {
      const on = heightGripOf(f.v, { textileId: id })!
      expect(on).toEqual({ what: 'textile', id })
      const r = dragHeight(f.v, on, 3.1, true, false)
      expect(r.h).toBe(3.04)
      expect(heightOf(r.v, on)).toBe(3.04)
      // Back where it was: the sketch as it was
      expect(dragHeight(f.v, on, 2.6, false, false).v).toBe(f.v)
    }
  })
  it('frames joined in a 92LTX corner change height together (X7: only the same height is joined)', () => {
    const a = addFreeTextile(v0, RULES, [1, 4], [3, 4])
    if ('error' in a) throw new Error(a.error)
    const b = addFreeTextile(a.v, RULES, [3, 4], [3, 5.5])
    if ('error' in b) throw new Error(b.error)
    const r = dragHeight(b.v, { what: 'textile', id: a.id }, 3.6, false, false)
    expect(heightOf(r.v, { what: 'textile', id: b.id })).toBe(3.54)
  })
  it('only on what is chosen', () => {
    expect(heightGripOf(v0, {})).toBeNull()
  })
})
