// The height grip of what is chosen, one system for all drawn things (Bjørn 29.11.2026, Disker og podier as the model):
// each kind of thing says here what its grip changes, the heights it may take and what a drag stores. The wall drawer's
// drawing, the textile drawer's drawing and the 3D view all go through this file; a grip shows only on what is chosen,
// so a press and drag on a thing is always a move. To give a new kind of thing a height grip: add it to HeightOn,
// heightGripOf, heightOf and dragHeight.
import type { Variant } from '../../domain/types'
import type { PlanSelection } from './selection'
import { cornerGroup } from '../../domain/textile/corners'
import { setTextileSize } from '../../domain/textile/edit'
import { textileHeight } from '../../domain/textile/inFrame'
import { textileHeightStep, textileStepOf } from '../../domain/textile/limits'
import { rules } from '../env'

/** What a height grip belongs to. */
export type HeightOn = { what: 'textile'; id: string }

/** The height grip of what is chosen, if it has one: a textile wall, on a wall or on foot plates (Byggeregel X14). */
export function heightGripOf(v: Variant, s: PlanSelection): HeightOn | null {
  if (s.textileId && v.textiles.some((t) => t.id === s.textileId)) return { what: 'textile', id: s.textileId }
  return null
}

/** The height of what the grip is on, m from the floor to its top. */
export function heightOf(v: Variant, on: HeightOn): number {
  const t = v.textiles.find((x) => x.id === on.id)
  return t ? textileHeight(t, rules) : 0
}

/**
 * The grip dragged to height `h` m (wanted), from the sketch `v0` at the press: the height it takes in its steps
 * (Byggeregel X14: whole metres, 500 with Fin or Shift, 10 mm with Fri or Alt) and the sketch with it. A textile wall in
 * 92LTX corners takes the frames joined to it along (X7: only frames of the same height are joined).
 */
export function dragHeight(v0: Variant, on: HeightOn, h: number, fine: boolean, free: boolean): { v: Variant; h: number } {
  const to = textileHeightStep(rules, h, textileStepOf(fine, free))
  if (to === heightOf(v0, on)) return { v: v0, h: to }
  return { v: cornerGroup(v0, on.id).reduce((v, id) => setTextileSize(v, rules, id, { height: to }), v0), h: to }
}

/** What a height grip says on hover. */
export const heightHint = () => 'Dra opp eller ned for høyden · hele meter, Fin eller Shift 500, Fri eller Alt 10 mm'

/** A height as the grip says it, mm. */
export const heightLabel = (h: number) => String(Math.round(h * 1000))
