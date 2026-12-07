// What is selected in the plan (and 3D): one wall, room, object, frame, decal, shelf, door, beam or lane, and the wall face shown.
import { openingsOf } from '../../domain/doorList';
import { removeFoil } from '../../domain/decor'
import { doorFace, openingById, removeOpening } from '../../domain/doors'
import type { DoorSurface } from '../../domain/types'
import { faces, type FaceSide } from '../../domain/faces'
import { removeLane } from '../../domain/floor/edit'
import { removeFill } from '../../domain/floor/rollFill'
import { removeInnerBeam } from '../../domain/innerBeams'
import { removeSet } from '../../domain/objects'
import { removeRoom } from '../../domain/rooms'
import { removeShelves } from '../../domain/shelves/edit'
import { shelfRow, shelvesOf } from '../../domain/shelves/model'
import type { FaceKey } from '../../domain/textile/free'

import type { FloorTile, Foil, FreeTextile, InnerBeam, Opening, PlacedObject, Point, Room, Shelf, TextileWall, Variant, Wall } from '../../domain/types'
import { freeCorners, wallCorners, type FreeCorner, type WallCorner } from '../../domain/textile/cornerJoin'
import { freeTextiles, mountedOn, onCounterOf, wallTextiles } from '../../domain/textile/mounts'
import { removeTextile, seenFaces } from '../../domain/textile/edit'
import { doorBuilt, removeTextileDoor, textileDoors, type DoorAt } from '../../domain/textile/door'
import { removeTextileRoom, textileRooms, type TextileRoomAt } from '../../domain/textile/rooms'

export interface PlanSelection {
  wallId?: string
  roomId?: string
  objectId?: string
  /** Wall face shown in the wall drawer. */
  side?: FaceSide
  /** A textile wall, on a system wall or on foot plates: one product, one selection (Byggeregel X1, X18). Where it is
   *  mounted is read from where it stands (chosen), so it stays chosen as it goes on or off a wall. */
  textileId?: string
  /** With `textileId` on foot plates: the face shown in its drawer. */
  face?: FaceKey
  foilId?: string
  /** A corner between two frames on system walls, joined by a 92LTX or let go (Byggeregel X7, M5): where their centre
   *  lines cross. */
  corner?: Point
  /** «Løsne» on the chosen inner wall or free-standing textile wall (Byggeregel M5): its drags move it alone, out of
   *  the group it is joined to. */
  loose?: boolean
  /** An innvendig takdrager. */
  beamId?: string
  /** A shelf (hylle 6311), chosen in the wall drawer of its wall, on its face. With it comes its row (the shelves beside it
   *  at its height), unless `shelfOnly`: then only this one (chosenShelves). */
  shelfId?: string
  shelfOnly?: boolean
  /** A felt (module) of the wall, chosen in the wall drawer to put shelves in it (Bjørn 9.11.2026). Only with `wallId`. */
  felt?: number
  /** With `felt`: its upper felt over the middle rail, on a raised wall (Byggeregel V20). */
  upper?: boolean
  /** A door or curtain, chosen in the wall drawer of the wall it stands in. */
  openingId?: string
  /** A textile door (Byggeregel X21), by its id (domain/textile/door.ts doorId): it has a pill, no drawer yet. */
  textileDoorId?: string
  /** A room of textile walls (Byggeregel X22). */
  textileRoomId?: string
  /** With a door: the surface chosen in the wall drawing, its header or its leaf, to colour and print (Bjørn 18.11.2026);
   *  none: the door itself (type, swing, where it stands). */
  doorSurface?: DoorSurface
  /** A lane of engangsteppe placed on its own: its top left cell. */
  lane?: { i: number; j: number }
  /** Engangsteppe laid by Fyll (domain/floor/rollFill.ts). */
  fill?: string
  /** A counter of Disker og podier: the side its drawer shows (podiumDrawer/podiumView.ts sideKeyOf) and, left to right
   *  on it, the part chosen, and in it the light opening (from the floor, K16); none: the whole side or part. Only with
   *  `objectId`. */
  podiumSide?: string
  podiumPart?: number
  podiumLight?: number
  /** A decal on it (K20), by id. */
  podiumDecal?: string
}

/** How the drawer under the plan stands: closed, or open in one of its two heights (docs/pille-og-skuff.md). A plain
 *  click only selects; Detaljer in the pill opens it. */
export type DrawerState = 'closed' | 'compact' | 'detail'

/** What a selection is about. The one order a selection is read in: the first field set says it (a selection made by a
 *  click sets only one of these, besides the wall and face a frame, decal or shelf is on). */
export type Kind = 'corner' | 'fill' | 'lane' | 'textileDoor' | 'textileRoom' | 'textile' | 'foil' | 'shelf' | 'beam' | 'opening' | 'object' | 'room' | 'wall'

/** The kind and id of what a selection is about, without looking it up; null when nothing is selected. */
export function kindOf(s: PlanSelection): { kind: Kind; id: string } | null {
  if (s.corner) return { kind: 'corner', id: `${s.corner[0]},${s.corner[1]}` }
  if (s.fill) return { kind: 'fill', id: s.fill }
  if (s.lane) return { kind: 'lane', id: `${s.lane.i},${s.lane.j}` }
  if (s.textileDoorId) return { kind: 'textileDoor', id: s.textileDoorId }
  if (s.textileId) return { kind: 'textile', id: s.textileId }
  if (s.foilId) return { kind: 'foil', id: s.foilId }
  if (s.shelfId) return { kind: 'shelf', id: s.shelfId }
  if (s.beamId) return { kind: 'beam', id: s.beamId }
  if (s.openingId) return { kind: 'opening', id: s.openingId }
  if (s.objectId) return { kind: 'object', id: s.objectId }
  if (s.roomId) return { kind: 'room', id: s.roomId }
  if (s.textileRoomId) return { kind: 'textileRoom', id: s.textileRoomId }
  if (s.wallId) return { kind: 'wall', id: s.wallId }
  return null
}

/** The kinds that open in the wall drawer: the wall, and a door, frame, decal or shelf on it. */
const ON_WALL: ReadonlySet<Chosen['kind']> = new Set<Chosen['kind']>(['opening', 'textile', 'foil', 'shelf', 'wall'])

/** The object a selection is about, so a second click on it can be told apart: the face shown does not count. */
export function selectionKey(s: PlanSelection): string {
  const k = kindOf(s)
  return k ? `${k.kind}:${k.id}` : ''
}

/** Whether the selection has a drawer: a wall with its doors, frames and decals, a textile wall, a counter
 *  of Disker og podier (its sides, trinn 2), or engangsteppe (only under the plan). Other furniture, 6560, rooms and
 *  drawn takdragere have none. */
export function hasDrawer(s: PlanSelection, view: 'plan' | '3d' = 'plan', v?: Variant): boolean {
  const k = kindOf(s)?.kind
  if (k === 'object') return !!v?.objects.find((o) => o.id === s.objectId)?.sections
  return k === 'fill' || k === 'lane' ? view === 'plan' : !!k && (k === 'textile' || ON_WALL.has(k))
}

/** A wall and the face its drawer and pill act on, with what on it is chosen. */
export type OnWall = { wall: Wall; side: FaceSide } & (
  | { kind: 'opening'; opening: Opening }
  | { kind: 'textile'; textile: TextileWall }
  | { kind: 'foil'; foil: Foil }
  | { kind: 'shelf'; shelf: Shelf }
  /** The wall itself, with the felt chosen in its drawer (unchecked: the drawer knows which felts take one). */
  | { kind: 'wall'; felt?: number; upper?: boolean }
)

/** Whether what is chosen opens in the wall drawer. */
export const isOnWall = (c: Chosen | null): c is OnWall => !!c && ON_WALL.has(c.kind)

/** What is selected, looked up in the sketch: one place that reads a selection, for the pill, its anchor and the drawers. */
export type Chosen =
  | { kind: 'corner'; corner: WallCorner }
  /** A corner between textile walls on foot plates: its 92LTX or 194 (Byggeregel X23). */
  | { kind: 'freeCorner'; corner: FreeCorner }
  | { kind: 'fill'; fill: string; tiles: FloorTile[] }
  | { kind: 'lane'; lane: { i: number; j: number }; tile: FloorTile }
  | { kind: 'room'; room: Room }
  | { kind: 'beam'; beam: InnerBeam }
  | { kind: 'object'; object: PlacedObject }
  /** A textile wall on foot plates, or on a counter of Disker og podier (`counter`, Byggeregel K24): there the face is
   *  the one that looks out. */
  | { kind: 'free'; textile: FreeTextile; face: FaceKey; counter?: PlacedObject }
  /** A textile door between two textile walls (Byggeregel X21). */
  | { kind: 'textileDoor'; door: DoorAt }
  /** A room of textile walls with a textile door (Byggeregel X22). */
  | { kind: 'textileRoom'; at: TextileRoomAt }
  | OnWall

/**
 * What the selection is about in `v`, or null when it is gone (or nothing is selected). A frame, decal or shelf that is
 * gone (undone) leaves its wall chosen. The face is the one the selection names, else the one a door's drawer shows, else
 * the wall's first.
 */
export function chosen(v: Variant, sel: PlanSelection): Chosen | null {
  const k = kindOf(sel)
  if (!k) return null
  switch (k.kind) {
    case 'corner': {
      const at = sel.corner!
      const here = (c: { at: Point }) => Math.abs(c.at[0] - at[0]) < 1e-6 && Math.abs(c.at[1] - at[1]) < 1e-6
      const corner = wallCorners(v).find(here)
      if (corner) return { kind: 'corner', corner }
      const free = freeCorners(v).find(here)
      return free ? { kind: 'freeCorner', corner: free } : null
    }
    case 'fill': {
      const tiles = v.floor.tiles.filter((t) => t.fill === sel.fill)
      return tiles.length ? { kind: 'fill', fill: k.id, tiles } : null
    }
    case 'lane': {
      const lane = sel.lane!
      const tile = v.floor.tiles.find((t) => t.i === lane.i && t.j === lane.j)
      return tile ? { kind: 'lane', lane, tile } : null
    }
    case 'textileDoor': {
      const door = textileDoors(v).find((x) => x.id === k.id && doorBuilt(x))
      return door ? { kind: 'textileDoor', door } : null
    }
    case 'room': {
      const room = v.rooms.find((x) => x.id === k.id)
      return room ? { kind: 'room', room } : null
    }
    case 'textileRoom': {
      const at = textileRooms(v).find((x) => x.room.id === k.id)
      return at ? { kind: 'textileRoom', at } : null
    }
    case 'beam': {
      const beam = v.innerBeams?.find((x) => x.id === k.id)
      return beam ? { kind: 'beam', beam } : null
    }
    case 'object': {
      const object = v.objects.find((x) => x.id === k.id)
      return object ? { kind: 'object', object } : null
    }
    case 'textile': {
      // One selection whatever it stands on: on a wall it opens on that wall's face, on foot plates on its own
      const textile = freeTextiles(v).find((x) => x.id === k.id)
      if (textile) return { kind: 'free', textile, face: sel.face ?? 'a' }
      // On a counter (K24): its one face, out from the counter
      const c = onCounterOf(v, k.id)
      const run = c && v.textiles.find((x) => x.id === k.id)
      if (c && run) return { kind: 'free', textile: run, face: seenFaces(v, k.id)[0], counter: c.counter }
      const on = mountedOn(v, k.id)
      const view = on && wallTextiles(v).find((x) => x.id === k.id)
      if (on && view) return { kind: 'textile', wall: on.wall, side: on.side, textile: view }
      // Gone (undone): the wall it was on stays chosen
      break
    }
  }
  // A door is chosen without its wall: it stands in its own
  const opening = k.kind === 'opening' ? openingById(v, k.id) : undefined
  const wall = v.walls.find((x) => x.id === (opening?.wallId ?? sel.wallId))
  if (!wall) return null
  const fs = faces(v, wall)
  const want = sel.side ?? (opening && doorFace(v, wall, opening))
  const side = want && fs.includes(want) ? want : fs[0]
  if (opening) return { kind: 'opening', wall, side, opening }
  const foil = sel.foilId ? v.foils.find((x) => x.id === sel.foilId && x.wallId === wall.id) : undefined
  if (foil) return { kind: 'foil', wall, side, foil }
  const shelf = sel.shelfId ? shelvesOf(v).find((x) => x.id === sel.shelfId && x.wallId === wall.id) : undefined
  if (shelf) return { kind: 'shelf', wall, side, shelf }
  return { kind: 'wall', wall, side, felt: sel.felt, ...(sel.upper && { upper: true }) }
}

/** The wall a chosen door stands in, on the face its drawer showed: the wall drawer with colour and graphics. */
export function doorWall(v: Variant, sel: PlanSelection): PlanSelection {
  const o = openingsOf(v).find((x) => x.id === sel.openingId)
  const w = o && v.walls.find((x) => x.id === o.wallId)
  return o && w ? { wallId: w.id, side: sel.side ?? doorFace(v, w, o) } : {}
}

/** Delete (or Backspace) on the selection: what it removes, and what is selected after. Null when nothing is removed. */
export function deleteSelection(v: Variant, sel: PlanSelection): { edit: (v: Variant) => Variant; select: PlanSelection } | null {
  const k = kindOf(sel)
  // A frame, decal or shelf: the wall drawer stays on its face
  const onFace = { wallId: sel.wallId, side: sel.side }
  switch (k?.kind) {
    case 'fill':
      return { edit: (x) => removeFill(x, k.id), select: {} }
    case 'lane':
      return { edit: (x) => removeLane(x, sel.lane!), select: {} }
    // On a wall the wall drawer stays on its face; on foot plates nothing is left chosen
    case 'textileDoor':
      return { edit: (x) => removeTextileDoor(x, k.id), select: {} }
    case 'textile': {
      const on = mountedOn(v, k.id)
      return { edit: (x) => removeTextile(x, k.id), select: on ? { wallId: on.wall.id, side: on.side } : {} }
    }
    case 'foil':
      return { edit: (x) => removeFoil(x, k.id), select: onFace }
    case 'shelf':
      return { edit: (x) => removeShelves(x, chosenShelves(x, sel)), select: onFace }
    case 'beam':
      return { edit: (x) => removeInnerBeam(x, k.id), select: {} }
    case 'room':
      return { edit: (x) => removeRoom(x, k.id), select: {} }
    case 'textileRoom':
      return { edit: (x) => removeTextileRoom(x, k.id), select: {} }
    // The wall drawer stays open on the wall the door stood in
    case 'opening':
      return { edit: (x) => removeOpening(x, k.id), select: doorWall(v, sel) }
    // A piece of a furniture set takes its set with it, as it moves and turns with it (Bjørn 14.11.2026); Tøm erases one
    case 'object':
      return { edit: (x) => removeSet(x, k.id), select: {} }
    default:
      return null
  }
}

/** The shelves a selection acts on: the chosen shelf's row, or only that shelf with `shelfOnly` (Bjørn 9.11.2026). */
export function chosenShelves(v: Variant, sel: PlanSelection): string[] {
  if (!sel.shelfId) return []
  return sel.shelfOnly ? [sel.shelfId] : shelfRow(v, sel.shelfId).map((x) => x.id)
}
