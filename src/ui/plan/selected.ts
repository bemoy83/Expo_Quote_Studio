// Motor 3, step 2 (Bjørn 7.12.2026, «Færrest mulig filer per produkt»): what the plan does with each kind of chosen
// thing, in one table: where its pill stands, what the pill holds, and what Delete removes. The pill, its place and
// Delete read this instead of a switch each. A new kind of selection: one entry here (the type asks for it).
import { removeFoil } from '../../domain/decor'
import { removeOpening } from '../../domain/doors'
import { removeLane } from '../../domain/floor/edit'
import { removeFill } from '../../domain/floor/rollFill'
import { moduleStart, wallLength } from '../../domain/grid'
import { removeInnerBeam } from '../../domain/innerBeams'
import { footprintBox, objectBoxes, objectFootprint, removeSet } from '../../domain/objects'
import { removeRoom } from '../../domain/rooms'
import { removeShelves } from '../../domain/shelves/edit'
import { shelfBox } from '../../domain/shelves/model'
import { removeTextileDoor } from '../../domain/textile/door'
import { removeTextile } from '../../domain/textile/edit'
import { removeTextileRoom } from '../../domain/textile/rooms'
import type { Variant } from '../../domain/types'
import { place } from '../env'
import { doorPill, textileDoorPill } from './pill/door'
import { fillPill, lanePill } from './pill/floor'
import { beamPill, objectPill, roomPill, textileRoomPill } from './pill/objects'
import type { Content, PillActions, SecondFace } from './pill/parts'
import { box, counterAnchor, over, tilesBox, wallAnchor, type PillAnchor } from './pill/pillAnchor'
import { shelfPill } from './pill/shelf'
import { textilePill } from './pill/textile'
import { cornerPill, foilPill, freeCornerPill, wallPill } from './pill/wall'
import { chosen, chosenShelves, doorWall, type Chosen, type ChosenOf, type PlanSelection } from './selection'

/** What Delete does: the edit, and what is selected after. */
export interface Removal {
  edit: (v: Variant) => Variant
  select: PlanSelection
}

export interface Selected<C extends Chosen> {
  /** Where its pill stands; null when there is nothing to stand by. */
  anchor: (v: Variant, c: C) => PillAnchor | null
  /** What its pill holds; `second`: the pill's second face, `remove`: Delete. */
  pill: (p: PillActions, c: C, second: SecondFace, remove: () => void) => Content | null
  /** What Delete removes; none: it is not removed from the pill or the keyboard. */
  remove?: (v: Variant, c: C, sel: PlanSelection) => Removal
}

type SelectedKinds = { [K in Chosen['kind']]: Selected<ChosenOf<K>> }

// A frame, decal or shelf: the wall drawer stays on its face
const onFace = (sel: PlanSelection): PlanSelection => ({ wallId: sel.wallId, side: sel.side })

export const SELECTED: SelectedKinds = {
  corner: { anchor: (v, c) => over(v, box([c.corner.at])), pill: (p, c) => cornerPill(p, c) },
  freeCorner: { anchor: (v, c) => over(v, box([c.corner.at])), pill: (p, c) => freeCornerPill(p, c) },
  fill: {
    anchor: (v, c) => over(v, tilesBox(c.tiles)),
    pill: (_p, c, _s, del) => fillPill(c, del),
    remove: (_v, c) => ({ edit: (x) => removeFill(x, c.fill), select: {} }),
  },
  lane: {
    anchor: (v, c) => over(v, tilesBox([c.tile])),
    pill: (p, c, _s, del) => lanePill(p, c, del),
    remove: (_v, c) => ({ edit: (x) => removeLane(x, c.lane), select: {} }),
  },
  room: {
    anchor: (v, c) => over(v, box(c.room.outline)),
    pill: (p, c, _s, del) => roomPill(p, c, del),
    remove: (_v, c) => ({ edit: (x) => removeRoom(x, c.room.id), select: {} }),
  },
  textileRoom: {
    anchor: (v, c) => over(v, box(c.at.area.outline)),
    pill: (p, c, _s, del) => textileRoomPill(p, c, del),
    remove: (_v, c) => ({ edit: (x) => removeTextileRoom(x, c.at.room.id), select: {} }),
  },
  beam: {
    anchor: (v, c) => over(v, box([c.beam.from, c.beam.to])),
    pill: (p, c, _s, del) => beamPill(p, c, del),
    remove: (_v, c) => ({ edit: (x) => removeInnerBeam(x, c.beam.id), select: {} }),
  },
  object: {
    anchor: (v, c) => {
      const f = objectFootprint(place, c.object)
      if (!f) return null
      if (!place.isCounter(c.object.product)) return over(v, footprintBox(c.object, f))
      // A counter by what it covers, as its measures are (an L's pieces)
      const bs = objectBoxes(place, c.object)
      return counterAnchor(v, { x0: Math.min(...bs.map((b) => b.x0)), y0: Math.min(...bs.map((b) => b.y0)), x1: Math.max(...bs.map((b) => b.x1)), y1: Math.max(...bs.map((b) => b.y1)) })
    },
    pill: (p, c, _s, del) => objectPill(p, c, del),
    // A piece of a furniture set takes its set with it, as it moves and turns with it (Bjørn 14.11.2026); Tøm erases one
    remove: (_v, c) => ({ edit: (x) => removeSet(x, c.object.id), select: {} }),
  },
  opening: {
    anchor: (v, c) => {
      const m = moduleStart(c.wall, c.opening.module)
      return wallAnchor(v, c.wall, m, m + place.rules.wall.span.max)
    },
    pill: (p, c, _s, del) => doorPill(p, c, del),
    // The wall drawer stays open on the wall the door stood in
    remove: (v, c, sel) => ({ edit: (x) => removeOpening(x, c.opening.id), select: doorWall(v, sel) }),
  },
  textileDoor: {
    anchor: (v, c) => over(v, box([c.door.a, c.door.b])),
    pill: (p, c, _s, del) => textileDoorPill(p, c, del),
    remove: (_v, c) => ({ edit: (x) => removeTextileDoor(x, c.door.id), select: {} }),
  },
  // One pill for every textile wall, on a wall or on foot plates (X18); on a wall the drawer stays on its face, on foot
  // plates nothing is left chosen
  free: {
    anchor: (v, c) => over(v, box([c.textile.from, c.textile.to])),
    pill: (p, c, _s, del) => textilePill(p, c, del),
    remove: (_v, c) => ({ edit: (x) => removeTextile(x, c.textile.id), select: {} }),
  },
  // A frame or decal: along the whole wall, as the wall
  textile: {
    anchor: (v, c) => wallAnchor(v, c.wall, 0, wallLength(c.wall)),
    pill: (p, c, _s, del) => textilePill(p, c, del),
    remove: (_v, c) => ({ edit: (x) => removeTextile(x, c.textile.id), select: { wallId: c.wall.id, side: c.side } }),
  },
  foil: {
    anchor: (v, c) => wallAnchor(v, c.wall, 0, wallLength(c.wall)),
    pill: (p, c, _s, del) => foilPill(p, c, del),
    remove: (_v, c, sel) => ({ edit: (x) => removeFoil(x, c.foil.id), select: onFace(sel) }),
  },
  shelf: {
    anchor: (v, c) => {
      const b = shelfBox(v, place.rules, c.shelf)
      return b ? over(v, b) : null
    },
    pill: (p, c, second, del) => shelfPill(p, c, second, del),
    remove: (_v, _c, sel) => ({ edit: (x) => removeShelves(x, chosenShelves(x, sel)), select: onFace(sel) }),
  },
  wall: { anchor: (v, c) => wallAnchor(v, c.wall, 0, wallLength(c.wall)), pill: (p, c, second) => wallPill(p, c, second) },
}

/** The entry for what is chosen (the type of one kind, for the table). */
const entryOf = <C extends Chosen>(c: C) => SELECTED[c.kind] as unknown as Selected<C>

/** The pill's anchor for a selection, or null when there is nothing to anchor to (it was removed). */
export function pillAnchor(v: Variant, sel: PlanSelection): PillAnchor | null {
  const c = chosen(v, sel)
  return c && entryOf(c).anchor(v, c)
}

/** Delete (or Backspace) on the selection: what it removes, and what is selected after. Null when nothing is removed. */
export function deleteSelection(v: Variant, sel: PlanSelection): Removal | null {
  const c = chosen(v, sel)
  return c ? (entryOf(c).remove?.(v, c, sel) ?? null) : null
}

/** What the selection pill holds, or null when the selection is gone. */
export function pillContent(p: PillActions, second: SecondFace): Content | null {
  const c = chosen(p.v, p.selection)
  if (!c) return null
  const del = () => {
    const d = deleteSelection(p.v, p.selection)
    if (!d) return
    p.onEdit(d.edit)
    p.onSelect({})
  }
  return entryOf(c).pill(p, c, second, del)
}
