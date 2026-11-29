// The height grip of what is chosen, one system for all drawn things (Bjørn 29.11.2026, Disker og podier as the model):
// each kind of thing says here what its grip changes, where it stands, the heights it may take and what a drag stores.
// The drawers' drawings and the 3D view go through this file; a grip shows only on what is chosen, so a press and drag on
// a thing is always a move. To give a new kind of thing a height grip: add it to HeightOn, heightGripsOf, heightOf,
// heightLabel, heightHint and dragHeight. Textile walls, sections of Disker og podier and system walls have one.
import type { Point, Variant } from '../../domain/types'
import { kindOf, type PlanSelection } from './selection'
import { toPlan } from '../../domain/counterShape'
import { HEIGHTS, heightName, outerHeight, setSectionHeight } from '../../domain/podiums'
import { cornerGroup } from '../../domain/textile/corners'
import { setTextileSize } from '../../domain/textile/edit'
import { textileHeight } from '../../domain/textile/inFrame'
import { textileHeightStep, textileStepOf } from '../../domain/textile/limits'
import { setWallRaise } from '../../domain/raise'
import { raiseTop, wallHeight } from '../../rules/rules'
import { rules } from '../env'

/** What a height grip belongs to: a textile wall (X14), a section of a counter or podium of Disker og podier (K18), or a
 *  system wall (its raise, V18, V19). */
export type HeightOn = { what: 'textile'; id: string } | { what: 'podium'; id: string; section: number } | { what: 'wall'; id: string }

/** The heights a system wall takes, mm from the floor: the standard 2540, then each raise of V19 (0 = not raised). */
const wallSteps = () => [0, ...rules.wall.raise.lengths].map((len) => ({ len, top: len ? raiseTop(len, rules) : Math.round(wallHeight(rules) * 1000) }))
/** A system wall's top, m from the floor. */
const wallTopOf = (raise: number | undefined) => (raise ? raiseTop(raise, rules) : Math.round(wallHeight(rules) * 1000)) / 1000

/** The same thing's height grip. */
export const sameHeightOn = (a: HeightOn, b: HeightOn) => a.what === b.what && a.id === b.id && (a.what !== 'podium' || (b.what === 'podium' && a.section === b.section))

/** A height grip and where it stands: on the middle of the top, plan m, `top` m from the floor. */
export interface HeightGrip {
  on: HeightOn
  at: Point
  top: number
}

/** The height grips of what is chosen: a textile wall, on a wall or on foot plates, has one; a counter or podium one on
 *  each section; a system wall, chosen whole (not a felt or what is on it), one. */
export function heightGripsOf(v: Variant, s: PlanSelection): HeightGrip[] {
  if (kindOf(s)?.kind === 'wall' && s.felt === undefined) {
    const w = v.walls.find((x) => x.id === s.wallId)
    return w ? [{ on: { what: 'wall', id: w.id }, at: [(w.from[0] + w.to[0]) / 2, (w.from[1] + w.to[1]) / 2], top: wallTopOf(w.raise) }] : []
  }
  const t = s.textileId ? v.textiles.find((x) => x.id === s.textileId) : undefined
  if (t) return [{ on: { what: 'textile', id: t.id }, at: [(t.from[0] + t.to[0]) / 2, (t.from[1] + t.to[1]) / 2], top: textileHeight(t, rules) }]
  const o = s.objectId ? v.objects.find((x) => x.id === s.objectId) : undefined
  if (!o?.sections) return []
  return o.sections.map((sec, i) => ({
    on: { what: 'podium', id: o.id, section: i },
    at: toPlan(o, [(sec.x[0] + sec.x[1]) / 2, (sec.z[0] + sec.z[1]) / 2]),
    top: outerHeight(sec.h) / 1000,
  }))
}

/** The height of what the grip is on, m from the floor to its top. */
export function heightOf(v: Variant, on: HeightOn): number {
  if (on.what === 'wall') {
    const w = v.walls.find((x) => x.id === on.id)
    return w ? wallTopOf(w.raise) : 0
  }
  if (on.what === 'podium') {
    const s = v.objects.find((x) => x.id === on.id)?.sections?.[on.section]
    return s ? outerHeight(s.h) / 1000 : 0
  }
  const t = v.textiles.find((x) => x.id === on.id)
  return t ? textileHeight(t, rules) : 0
}

/** The height as the grip says it: a textile wall in mm from the floor, a counter's section by its height (K12). */
export function heightLabel(v: Variant, on: HeightOn): string {
  if (on.what === 'podium') {
    const s = v.objects.find((x) => x.id === on.id)?.sections?.[on.section]
    return s ? heightName(s.h) : ''
  }
  return String(Math.round(heightOf(v, on) * 1000))
}

/** What a height grip says on hover. */
export const heightHint = (on: HeightOn) =>
  on.what === 'wall'
    ? `Dra opp eller ned for høyden · ${wallSteps().map((x) => x.top).join(', ')} mm`
    : on.what === 'podium' ? `Dra opp eller ned for høyden · ${HEIGHTS.map((h) => h / 10).join(', ')} cm` : 'Dra opp eller ned for høyden · hele meter, Fin eller Shift 500, Fri eller Alt 10 mm'

/**
 * The grip dragged to height `h` m (wanted, from the floor), from the sketch `v0` at the press: the sketch at the height
 * it takes in its steps. A textile wall (X14): whole metres, 500 with Fin or Shift, 10 mm with Fri or Alt; in 92LTX corners
 * it takes the frames joined to it along (X7: only frames of the same height are joined). A section of a counter (K18):
 * the nearest of its heights, Fin and Fri change nothing; the shelves a lower height takes away come back when it goes up
 * again before the release, as the drag is from `v0`. A system wall (V19): the nearest of the standard height and its
 * raises; Fin and Fri change nothing.
 */
export function dragHeight(v0: Variant, on: HeightOn, h: number, fine: boolean, free: boolean): Variant {
  if (on.what === 'wall') {
    const to = wallSteps().reduce((a, b) => (Math.abs(b.top - h * 1000) < Math.abs(a.top - h * 1000) ? b : a))
    return to.top / 1000 === heightOf(v0, on) ? v0 : setWallRaise(v0, on.id, to.len || undefined)
  }
  if (on.what === 'podium') {
    const cc = HEIGHTS.reduce((a, b) => (Math.abs(outerHeight(b) - h * 1000) < Math.abs(outerHeight(a) - h * 1000) ? b : a))
    return outerHeight(cc) / 1000 === heightOf(v0, on) ? v0 : setSectionHeight(v0, on.id, [on.section], cc)
  }
  const to = textileHeightStep(rules, h, textileStepOf(fine, free))
  if (to === heightOf(v0, on)) return v0
  return cornerGroup(v0, on.id).reduce((v, id) => setTextileSize(v, rules, id, { height: to }), v0)
}
