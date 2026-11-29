// Velg in the 3D view, as in the plan: a press picks what to drag (decor or a shelf on its face, furniture, the top of
// a section of Disker og podier (its height, Byggeregel K18), a room, an inner wall, a free-standing textile wall), a move drags it, a release drops it or, without moving, selects what was pressed. Anything else orbits
// the camera. A click is a click, a drag is never one (Bjørn 9.11.2026): letting go after a drag (or an orbit) leaves the
// selection as it was, so the drawer does not open when something is only moved.
import { moduleMovedBy } from '../../../domain/grid'
import { moveFoilBy } from '../../../domain/decor'
import { canMoveWall } from '../../../domain/edit'
import { sideOf, type FaceSide } from '../../../domain/faces'
import { toLocal } from '../../../domain/counterShape'
import { moveObject } from '../../../domain/objects'
import { HEIGHTS, outerHeight, setSectionHeight } from '../../../domain/podiums'
import { RECIPES } from '../../../foga/recipes'
import type * as THREE from 'three'
import { faceOfPoint } from '../../../domain/textile/free'
import { moveTextileBy } from '../../../domain/textile/inFrame'
import { dragShelves, placeShelves } from '../../../domain/shelves/edit'
import { shelfHeight, shelfRow, shelvesOf } from '../../../domain/shelves/model'
import type { Foil, Motif, Point, Shelf, TextileWall, Variant, Wall } from '../../../domain/types'
import { dragGrip, type GripOn } from '../../plan/grips'
import { gripWorld, type SceneGrip } from '../grips'
import { dragHeight, heightOf, type HeightOn } from '../../plan/heightGrips'
import { dragBeam, dragFreeTextile, dragRoom, dragWall, dropObject, dropRoom, roomDrag, wallDrag, type FreeDrag, type RoomDrag, type WallDrag } from '../../drag'
import { standardRuns } from '../../../calc/beams/beams'
import { place, rules } from '../../env'
import { findMotif } from '../../motifs'
import { chosenShelves, type PlanSelection } from '../../plan/selection'
import { clickSelection } from '../../plan/pointer/click'
import type { Hit, SceneHits } from './hits'
import { freeTextiles, wallTextiles } from '../../../domain/textile/mounts'

/** What the 3D view hands the pointer: the model now, and how to change it. */
export interface PointerProps {
  v: Variant
  selection: PlanSelection
  onSelect: (s: PlanSelection) => void
  onEdit: (fn: (v: Variant) => Variant, history?: boolean) => void
  onCheckpoint: () => void
  /** A drag let go (any kind): what it walled in since its checkpoint becomes a room (App, Byggeregel R3). */
  onDragEnd?: () => void
  onToast: (text: string) => void
  motifs: Motif[]
  /** «Fin» on (ui/fine.tsx): a room moves and stretches in 250, as with Shift. */
  fine: boolean
  /** «Fri» on (ui/fine.tsx): a textile wall's end grip in 10 mm, a cut, as with Alt. */
  free: boolean
  /** The drawer is open: a click on what is chosen keeps it (clickSelection). */
  drawerOpen?: boolean
}

export type Drag =
  | { kind: 'orbit' }
  | { kind: 'object'; id: string; start: { x: number; y: number }; off: { x: number; y: number }; moved: boolean }
  | ({ kind: 'wall'; moved: boolean } & WallDrag)
  /** A free-standing textile wall, as in the plan (freeMove): with its group, onto a system wall mounted (M2, X13). */
  | ({ kind: 'free'; moved: boolean } & FreeDrag)
  /** A drawn takdrager moved as in the plan (pointer/beam.ts), on a level plane at its height `y`. */
  | ({ kind: 'beam'; moved: boolean; y: number } & WallDrag)
  /** A room: moved, or one side dragged. Tracked on a level plane at the height it was grabbed. */
  | ({ kind: 'room'; y: number } & RoomDrag)
  /** A textile or foil dragged on its face: deltas from where it was grabbed (t along the wall, h up). */
  | { kind: 'decor'; item: { textile: TextileWall } | { foil: Foil }; w: Wall; s: FaceSide; t0: number; h0: number; moved: boolean }
  /** A shelf dragged on its face: up and down in 50 mm steps, sideways felt by felt (as in the wall drawer). `follow`: the
   *  shelves were chosen at the press, so the choice goes over to the copies. */
  | { kind: 'shelf'; shelf: Shelf; ids: string[]; w: Wall; s: FaceSide; t0: number; h0: number; moved: boolean; copy: Variant | null; follow: boolean }
  /** The top of a section of Disker og podier dragged up or down (K18), snapping to CC 250–1000, from the sketch at the
   *  press (shelves a lower height takes away come back when it goes up again before the release). */
  | { kind: 'podiumTop'; id: string; section: number; h0: number; y0: number; at: THREE.Vector3; v0: Variant; moved: boolean }
  /** A grip of what is chosen (scene3d/grips.ts), on a level plane at its height, from the sketch at the press: what the
   *  plan's grip stores, shown live; `error`/`toast` told on release. */
  | { kind: 'grip'; on: GripOn; p0: Point; y: number; v0: Variant; moved: boolean; error?: string; toast?: string }
  /** The height grip of what is chosen (plan/heightGrips.ts) dragged up and down on an upright plane through it, from
   *  the sketch at the press, in its steps (whole metres, Fin or Shift 500, Fri or Alt 10 mm), shown live. */
  | { kind: 'height'; on: HeightOn; h0: number; y0: number; at: THREE.Vector3; v0: Variant; moved: boolean }

/** How far down from the top of a section a press grabs it to change its height, m. */
const TOP_GRIP = 0.08

/** The section of a counter of Disker og podier whose top is under a hit (world point), if any. */
export function podiumTopAt(v: Variant, hit: Hit | null): { id: string; section: number; h: number } | undefined {
  const o = hit?.objectId ? v.objects.find((x) => x.id === hit.objectId) : undefined
  if (!o?.sections || !hit) return undefined
  const [x, z] = toLocal(o, [hit.point.x + v.stand.width / 2, hit.point.z + v.stand.depth / 2])
  const f = RECIPES.counter.face
  const i = o.sections.findIndex((s) => x > s.x[0] - f && x < s.x[1] + f && z > s.z[0] - f && z < s.z[1] + f && hit.point.y > outerHeight(s.h) / 1000 - TOP_GRIP)
  return i < 0 ? undefined : { id: o.id, section: i, h: o.sections[i].h }
}

/** Pointer moves under this many px are a click. */
export const CLICK_PX = 4

/** What a press on `hit` starts dragging; orbit when it is nothing that moves. */
export function startDrag(P: PointerProps, hits: SceneHits, hit: Hit | null, e: PointerEvent, grip?: SceneGrip | null): Drag {
  if (grip?.kind === 'height') {
    const at = gripWorld(P.v, grip)
    return { kind: 'height', on: grip.height, h0: heightOf(P.v, grip.height), y0: hits.onUpright(e, at) ?? grip.y, at, v0: P.v, moved: false }
  }
  if (grip) {
    const q = hits.onFloor(e, grip.y)
    if (q) return { kind: 'grip', on: grip.on, p0: [q.x, q.y], y: grip.y, v0: P.v, moved: false }
  }
  const deco = hit?.textileId ? wallTextiles(P.v).find((x) => x.id === hit.textileId) : hit?.foilId ? P.v.foils.find((x) => x.id === hit.foilId) : undefined
  const w = deco && P.v.walls.find((x) => x.id === deco.wallId)
  const sh = hit?.shelfId ? shelvesOf(P.v).find((x) => x.id === hit.shelfId) : undefined
  const sw = sh && P.v.walls.find((x) => x.id === sh.wallId)
  if (sh && sw) {
    const s = sideOf(P.v, sh)
    const q = hits.onFace(e, sw, s)
    // The chosen shelves go with it when it is one of them, else its row (Bjørn 9.11.2026)
    const chosen = chosenShelves(P.v, P.selection)
    const follow = chosen.includes(sh.id)
    const ids = follow ? chosen : shelfRow(P.v, sh.id).map((x) => x.id)
    // Alt (Option) held: copies go where it is dragged, and the shelves stay (from the sketch at the press)
    if (q) return { kind: 'shelf', shelf: sh, ids, w: sw, s, t0: q.t, h0: q.h, moved: false, copy: e.altKey ? P.v : null, follow }
  }
  if (deco && w) {
    const s = sideOf(P.v, deco)
    const q = hits.onFace(e, w, s)
    if (q) return { kind: 'decor', item: 'from' in deco ? { textile: deco } : { foil: deco }, w, s, t0: q.t, h0: q.h, moved: false }
  } else if (podiumTopAt(P.v, hit)) {
    const t = podiumTopAt(P.v, hit)!
    return { kind: 'podiumTop', id: t.id, section: t.section, h0: t.h, y0: hit!.point.y, at: hit!.point.clone(), v0: P.v, moved: false }
  } else if (hit?.objectId) {
    const o = P.v.objects.find((x) => x.id === hit.objectId)
    const q = hits.onFloor(e)
    if (o && q) return { kind: 'object', id: o.id, start: { x: o.x, y: o.y }, off: { x: q.x - o.x, y: q.y - o.y }, moved: false }
  } else if (onFeet(P.v, hit)) {
    const q = hits.onFloor(e)
    // «Løsne» on it, or Alt held: alone, out of its group (M5), as in the plan
    const loose = e.altKey || (!!P.selection.loose && P.selection.textileId === hit!.textileId)
    if (q) return { kind: 'free', id: hit!.textileId!, p0: q, v0: P.v, moved: false, loose }
  } else if (hit?.beamId) {
    const b = P.v.innerBeams?.find((x) => x.id === hit.beamId)
    const y = hit.point.y
    const q = hits.onFloor(e, y)
    if (b && q) return { kind: 'beam', ...wallDrag(b, q, P.v, P.fine), fineLock: P.fine, y }
  } else if (hit?.roomId || P.v.walls.find((x) => x.id === hit?.wallId)?.room) {
    // Its roof or its own wall moves a room; its grips resize it (R5)
    const w = P.v.walls.find((x) => x.id === hit!.wallId)
    const id = hit!.roomId ?? w!.room!.id
    const y = hit!.point.y
    const q = hits.onFloor(e, y)
    if (q) return { kind: 'room', ...roomDrag(id, 'move', q, P.v, P.fine), y }
  } else if (hit?.wallId) {
    const w = P.v.walls.find((x) => x.id === hit.wallId)
    const q = hits.onFloor(e)
    const loose = e.altKey || (!!P.selection.loose && P.selection.wallId === w?.id && !P.selection.textileId)
    if (w && q && canMoveWall(w)) return { kind: 'wall', ...wallDrag(w, q, P.v, P.fine), fineLock: P.fine, loose }
  }
  return { kind: 'orbit' }
}

/** The first move of a drag that edits the sketch marks the undo step; from then on it is not a click. */
function started(P: PointerProps, d: { moved: boolean }) {
  if (!d.moved) P.onCheckpoint()
  d.moved = true
}

/** A move of a drag that has gone past the click distance. */
export function moveDrag(P: PointerProps, hits: SceneHits, drag: Exclude<Drag, { kind: 'orbit' }>, e: PointerEvent) {
  if (drag.kind === 'decor') {
    const f = hits.onFace(e, drag.w, drag.s)
    if (!f) return
    started(P, drag)
    const { item, t0, h0 } = drag
    const dt = f.t - t0
    const dh = f.h - h0
    if ('textile' in item) P.onEdit((x) => moveTextileBy(x, rules, item.textile, dt), false)
    else P.onEdit((x) => moveFoilBy(x, rules, item.foil, dt, dh, findMotif(P.motifs, item.foil.motif)?.ratio ?? 0), false)
    return
  }
  if (drag.kind === 'shelf') {
    const f = hits.onFace(e, drag.w, drag.s)
    if (!f) return
    started(P, drag)
    const { shelf } = drag
    const module = moduleMovedBy(drag.w, shelf.module, f.t - drag.t0)
    const y = shelfHeight(rules, shelf.y + f.h - drag.h0)
    if (!drag.copy) {
      P.onEdit((x) => dragShelves(x, rules, shelf.id, drag.ids, module, y), false)
      return
    }
    const r = placeShelves(drag.copy, rules, drag.ids, shelf.id, { wallId: shelf.wallId, s: drag.s, module, dy: y - shelf.y }, true)
    if (!r) return
    P.onEdit(() => r.v, false)
    if (drag.follow) P.onSelect({ wallId: shelf.wallId, side: drag.s, shelfId: r.ids[drag.ids.indexOf(shelf.id)], shelfOnly: P.selection.shelfOnly })
    return
  }
  if (drag.kind === 'podiumTop') {
    const y = hits.onUpright(e, drag.at)
    if (y === null) return
    const mm = drag.h0 + (y - drag.y0) * 1000
    const h = HEIGHTS.reduce((a, b) => (Math.abs(b - mm) < Math.abs(a - mm) ? b : a))
    started(P, drag)
    const { v0, id, section } = drag
    P.onEdit(() => setSectionHeight(v0, id, [section], h), false)
    return
  }
  if (drag.kind === 'height') {
    const y = hits.onUpright(e, drag.at)
    if (y === null) return
    const r = dragHeight(drag.v0, drag.on, drag.h0 + y - drag.y0, e.shiftKey || (P.fine && !e.altKey), e.altKey || (!e.shiftKey && P.free))
    if (!drag.moved && r.v === drag.v0) return
    started(P, drag)
    P.onEdit(() => r.v, false)
    return
  }
  if (drag.kind === 'grip') {
    const q = hits.onFloor(e, drag.y)
    if (!q) return
    const r = dragGrip(drag.v0, drag.on, drag.p0, [q.x, q.y], e.shiftKey || (P.fine && !e.altKey), e.altKey || (!e.shiftKey && P.free))
    if (!r) return
    started(P, drag)
    const d = drag
    d.error = 'error' in r ? r.error : undefined
    d.toast = 'error' in r ? undefined : r.toast
    P.onEdit(() => ('error' in r ? d.v0 : r.v), false)
    return
  }
  if (drag.kind === 'room') {
    const q = hits.onFloor(e, drag.y)
    // Shift held (or «Fin» on in the pill): 250 steps (Byggeregel R5)
    drag.fine = e.shiftKey || !!drag.fineLock
    if (q) dragRoom(drag, q, P.onEdit, P.onCheckpoint)
    return
  }
  if (drag.kind === 'beam') {
    const q = hits.onFloor(e, drag.y)
    if (!q) return
    drag.moved = true
    // Shift held (or «Fin» on in the pill): 50 mm across, half metres along (Byggeregler T8, T15)
    drag.fine = e.shiftKey || !!drag.fineLock
    dragBeam(drag, q, standardRuns(drag.v0, rules.beam.max), P.onEdit, P.onCheckpoint)
    return
  }
  const q = hits.onFloor(e)
  if (!q) return
  if (drag.kind === 'free') {
    started(P, drag)
    dragFreeTextile(drag, q, P.onEdit)
  } else if (drag.kind === 'object') {
    started(P, drag)
    const d = drag
    P.onEdit((x) => moveObject(x, place, d.id, q.x - d.off.x, q.y - d.off.y), false)
  } else {
    drag.moved = true
    // Shift held (or «Fin» on in the pill): 250 steps (Byggeregel V7)
    drag.fine = e.shiftKey || !!drag.fineLock
    dragWall(drag, q, P.onEdit, P.onCheckpoint)
  }
}

/** The textile wall on foot plates a hit is on: one pick for every textile wall, where it stands says how it moves. */
const onFeet = (v: Variant, hit: Hit | null) => (hit?.textileId ? freeTextiles(v).find((x) => x.id === hit.textileId) : undefined)

/** The release: drop what was dragged, or select what was pressed. `click`: let go within CLICK_PX of the press. */
export function endDrag(P0: PointerProps, hits: SceneHits, d: Drag | null, hit: Hit | null, click: boolean) {
  // A click selects as in the plan: a second click on what is chosen lets go of it (click.ts)
  const P = { ...P0, onSelect: (s: PlanSelection) => P0.onSelect(clickSelection(P0.selection, s, P0.drawerOpen)) }
  if (d?.kind === 'object' && d.moved) return dropObject(P.v, d.id, d.start, P.onEdit, P.onToast)
  if (d?.kind === 'room' && d.moved) return dropRoom(d, P.onEdit, P.onToast)
  // Mounted on a wall by the drag: the selection follows it there when it was the one chosen (X13)
  if (d?.kind === 'free' && d.moved) {
    const t = d.mounted ? wallTextiles(P.v).find((x) => x.id === d.mounted) : undefined
    if (t && P0.selection.textileId === d.id) P0.onSelect({ wallId: t.wallId, side: sideOf(P.v, t), textileId: t.id })
    return
  }
  if (d?.kind === 'height') return
  if (d?.kind === 'grip') {
    const say = d.error ?? d.toast
    if (say) P.onToast(say)
    return
  }
  // A drag (also one that came back to where it started) is not a click: the selection stays
  if (!click || (d && 'moved' in d && d.moved)) return
  if (hit?.shelfId) {
    const f = shelvesOf(P.v).find((x) => x.id === hit.shelfId)
    // A shelf already chosen keeps the choice (its row, or only it)
    const keep = chosenShelves(P.v, P.selection).includes(hit.shelfId)
    if (f) P.onSelect({ wallId: f.wallId, side: sideOf(P.v, f), shelfId: f.id, shelfOnly: keep ? P.selection.shelfOnly : undefined })
    return
  }
  if (hit?.textileId || hit?.foilId) {
    const deco = wallTextiles(P.v).find((x) => x.id === hit.textileId) ?? P.v.foils.find((x) => x.id === hit.foilId)
    // A textile wall on foot plates is not on a wall: it is chosen below
    if (deco) return P.onSelect({ wallId: deco.wallId, side: sideOf(P.v, deco), ...(hit.textileId ? { textileId: deco.id } : { foilId: deco.id }) })
  }
  if (hit?.objectId) P.onSelect({ objectId: hit.objectId })
  else if (hit?.beamId) P.onSelect({ beamId: hit.beamId })
  else if (onFeet(P.v, hit)) {
    const t = onFeet(P.v, hit)!
    P.onSelect({ textileId: t.id, face: faceOfPoint(t, hits.toModel(hit!.point)) })
  } else if (hit?.openingId) P.onSelect({ openingId: hit.openingId })
  else if (hit?.roomId) P.onSelect({ roomId: hit.roomId })
  else if (hit?.wallId) P.onSelect({ wallId: hit.wallId, side: hits.faceOf(hit)?.s })
  else P.onSelect({})
}

/** The cursor over what is under the pointer while nothing is pressed. */
export function hoverCursor(v: Variant, hit: Hit | null) {
  const w = hit?.wallId ? v.walls.find((x) => x.id === hit.wallId) : undefined
  if (podiumTopAt(v, hit)) return 'ns-resize'
  const movable = hit?.beamId || hit?.objectId || hit?.textileId || hit?.foilId || hit?.shelfId || hit?.roomId || (w && (w.room || canMoveWall(w)))
  return movable ? 'move' : hit ? 'pointer' : 'grab'
}
