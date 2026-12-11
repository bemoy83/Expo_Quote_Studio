// The grips of what is chosen in the plan, one system for all (Bjørn 15.11.2026, Disker og podier as the model,
// domain/grips.ts): each kind of thing says here where its grips stand and what a drag of one stores. The pointer
// (pointer/grip.ts), the hits (pointer/hits.ts), the preview (next.ts) and the drawing (layers/Grips.tsx) go through
// this file only. To give a new kind of thing grips: add it to GripOn, gripsOf, dragGrip and gripHint.
import { runEnds } from '../../calc/textile/ends';
import { placeFrames } from '../../calc/textile/placement';
import { productGrips } from '../products'
import { openingsOf } from '../../domain/doorList';
import { lengthKind } from '../../calc/textile/standard'
import { freeFrames } from '../../calc/textile/free'
import { textileFrameOf } from '../../foga/recipes'
import { furthest, stepsOf, turnOf, type GripKind, type RunEnd } from '../../domain/grips'
import { textileStepOf } from '../../domain/textile/limits'
import { groupOf, type Part } from '../../domain/joints'
import { cornerGrips, dragCorner, groupBox, segOf, turnGroup } from '../../domain/groupGrips'
import { footprintBox, objectBoxes, objectFootprint, rotateObject, setMembers, settleAll, union } from '../../domain/objects'
import { toPlan } from '../../domain/counterShape'
import { podiumLinks } from '../../domain/podiumLinks'
import { bounds, CELL, labelRect } from '../../domain/outline'
import { areaGone, areaGrips, gripArea, type SideMove } from '../../domain/areaGrips'
import { roomGripStep, ROOM_NO_ROOM, type RoomGrip } from '../../domain/roomGrips'
import { moveRoomSides } from '../../domain/rooms'
import { textileRooms } from '../../domain/textile/rooms'
import { moveTextileRoomSides } from '../../domain/textile/roomSides'
import { TEXTILE_UNIT } from '../../domain/runDraw'
import { NO_ROOM } from '../../domain/podiums'
import { gripPodium, podiumGrips, type PodiumGrip } from '../../domain/podiumGrips'
import type { PlacedObject, Point, Variant } from '../../domain/types'
import { moduleEnd, moduleStart, pointAlong } from '../../domain/grid'
import { place, rules } from '../env'
import type { Brush, Tool } from '../tools'
import { mm } from './dims'
import type { Box } from './nextArea'
import type { PlanSelection } from './selection'
import { freeTextiles, mountedOn } from '../../domain/textile/mounts'
import { textileDoors, turnFreeDoor } from '../../domain/textile/door'
import { moveFlexDoor, moveTextileDoor } from './pointer/opening'
import { midOf } from '../../domain/geom'
import { LINE_ENDS, type LineEnds, type LineKind } from './lineEnds'

/** What a grip belongs to, and which of its grips it is. */
export type GripOn =
  | { type: 'podium'; id: string; grip: PodiumGrip }
  /** A side or a box corner of a room (R8): a Flex room, or one of textile walls (`profile` 'textile', X22). */
  | { type: 'room'; id: string; grip: RoomGrip; profile?: RoomProfile }
  /** The middle of a room or a piece of furniture (a counter too): moves it, as dragging it in Velg does (Bjørn
   *  15.11.2026: also without Velg). */
  | { type: 'move'; what: 'room' | 'textileRoom' | 'object' | 'wall' | 'textile' | 'beam'; id: string }
  /** Where two arms of a group of inner walls or textile walls meet (Byggeregel M6): moves the corner, both arms
   *  stretch. */
  | { type: 'corner'; h: Part; v: Part; at: Point }
  /** Out from the bottom right corner of a group of inner walls or textile walls that stands free: turns the whole
   *  group round its middle, 90° a step (M6). */
  | { type: 'turn'; part: Part }
  /** A free end of a chosen inner wall or free-standing textile wall, either end of a textile frame on a system wall
   *  (`frame`, X12) or of a drawn takdrager: moves along it (wallEnds.ts, textile/free.ts, textile/inFrame.ts,
   *  innerBeams.ts). */
  | { type: 'end'; what: LineKind; id: string; end: RunEnd }
  /** Out from the bottom right corner of a piece of furniture or a counter: turns it round its middle, 90° a step, 15° with
   *  Shift or Fin (furniture only; a counter turns by quarters). */
  | { type: 'rotate'; id: string }
  /** The middle of a chosen door (motor 1, Bjørn 7.12.2026: one grip for every door, DOOR_MOVES): a Flex door or curtain
   *  moves along its wall or to another, whole metres, 250 with Shift or Fin (D8); a textile door anywhere the
   *  Tekstildør pen can put one (X21). */
  | { type: 'door'; door: DoorKind; id: string }
  /** Out from the corner of a textile door standing on its own: turns it round its middle, 90° a step (as M6). */
  | { type: 'turnDoor'; id: string }

/** A grip as the plan shows it: what it moves, its kind (the shape drawn) and where it stands, plan m. */
export interface PlanGrip {
  on: GripOn
  kind: GripKind
  at: Point
}

/** The grips of what is chosen, if it has any: a room (R8), a counter of Disker og podier (K14), a piece of furniture;
 *  each with a move grip in its middle. */
export function gripsOf(v: Variant, selection: PlanSelection): PlanGrip[] {
  // A door: moved by dragging it (its grip for the pen and 3D), turned as a wall (Bjørn 6.12.2026: the door section as
  // one): the group of the wall it is in, or itself when it stands alone
  const door = doorGrip(v, selection)
  const op = selection.openingId ? openingsOf(v).find((x) => x.id === selection.openingId) : undefined
  if (door && op) return [door, ...turnGrips(v, { kind: 'wall', id: op.wallId })]
  const td = selection.textileDoorId ? textileDoors(v).find((x) => x.id === selection.textileDoorId) : undefined
  if (td) {
    const move: PlanGrip = { on: { type: 'door', door: 'textile', id: td.id }, kind: 'move', at: midOf(td.a, td.b) }
    if (td.jambs.length) return [move, ...turnGrips(v, { kind: 'textile', id: td.jambs[0].run.id })]
    const b = doorBox(td.a, td.b)
    return [move, { on: { type: 'turnDoor', id: td.id }, kind: 'rotate', at: [b.x1 + ROTATE_OUT, b.y1 + ROTATE_OUT] }]
  }
  const ends = endGrips(v, selection)
  if (ends) return ends
  const r = selection.roomId ? v.rooms.find((x) => x.id === selection.roomId) : undefined
  if (r) return roomGripsOn(r.outline, r.id, 'flex')
  const tr = selection.textileRoomId ? textileRooms(v).find((x) => x.room.id === selection.textileRoomId) : undefined
  if (tr) return roomGripsOn(tr.area.outline, tr.room.id, 'textile')
  const o = selection.objectId ? v.objects.find((x) => x.id === selection.objectId) : undefined
  if (!o) return []
  const on: GripOn = { type: 'move', what: 'object', id: o.id }
  const u = turnBox(v, o)
  // A round piece alone looks the same whatever its turn: no turn grip
  const turns = !!o.set || !objectFootprint(place, o)?.round
  const rotate: PlanGrip[] = turns ? [{ on: { type: 'rotate', id: o.id }, kind: 'rotate', at: [u.x1 + ROTATE_OUT, u.y1 + ROTATE_OUT] }] : []
  if (!o.sections) return [{ on, kind: 'move', at: [o.x, o.y] }, ...rotate]
  const grips = podiumGrips(o).map(({ grip, at }): PlanGrip => ({ on: { type: 'podium', id: o.id, grip }, kind: grip.kind, at }))
  return [...grips, { on, kind: 'move', at: counterMiddle(v, o, grips) }, ...rotate]
}

/** The grips of a room (R8), whatever it is built of: on the sides and box corners of its outline (areaGrips.ts), and a
 *  move grip in the largest free rectangle, inside the room also for an L, under its name, which stands in the middle. */
function roomGripsOn(outline: Point[], id: string, profile: RoomProfile): PlanGrip[] {
  const l = labelRect(outline)
  const under = Math.max(0, Math.min(MOVE_UNDER_NAME, l.d / 2 - 0.2))
  const move: PlanGrip = { on: { type: 'move', what: profile === 'textile' ? 'textileRoom' : 'room', id }, kind: 'move', at: [l.x + l.w / 2, l.y + l.d / 2 + under] }
  const of = profile === 'textile' ? { profile } : {}
  return [...areaGrips(outline).map(({ grip, at }): PlanGrip => ({ on: { type: 'room', id, grip, ...of }, kind: grip.kind, at })), move]
}

/** The grip of a chosen door or curtain, in the middle of its module on the wall. */
function doorGrip(v: Variant, s: PlanSelection): PlanGrip | null {
  const o = s.openingId ? openingsOf(v).find((x) => x.id === s.openingId) : undefined
  const w = o && v.walls.find((x) => x.id === o.wallId)
  if (!o || !w) return null
  return { on: { type: 'door', door: 'flex', id: o.id }, kind: 'move', at: pointAlong(w, moduleStart(w, o.module) + 0.5) }
}

/** The end grips of what is chosen (Byggeregler V13, X12), when it is an inner wall (alone, not a door or felt on it), a textile wall,
 *  with the grips of its group (M6); else null. */
function endGrips(v: Variant, s: PlanSelection): PlanGrip[] | null {
  const wall = s.wallId && !s.openingId && !s.textileId && !s.foilId && !s.shelfId && s.felt === undefined ? v.walls.find((w) => w.id === s.wallId) : undefined
  if (wall && !wall.room && !wall.id.startsWith('side')) return [...lineEndGrips(v, 'wall', wall.id), ...groupGrips(v, { kind: 'wall', id: wall.id })]
  if (wall) return []
  const t = s.textileId ? freeTextiles(v).find((x) => x.id === s.textileId) : undefined
  if (t) return [...lineEndGrips(v, 'textile', t.id), ...groupGrips(v, { kind: 'textile', id: t.id })]
  // A frame on a system wall: both ends, also one in a 92LTX corner, which a drag takes out of it (X12)
  const f = s.textileId && mountedOn(v, s.textileId) ? v.textiles.find((x) => x.id === s.textileId) : undefined
  if (f) return lineEndGrips(v, 'frame', f.id)
  // A drawn takdrager: both ends (Byggeregel T8), and in its middle the move Velg does on it, for the Takdrager pen
  const b = s.beamId ? v.innerBeams?.find((x) => x.id === s.beamId) : undefined
  if (b) return [...lineEndGrips(v, 'beam', b.id), { on: { type: 'move', what: 'beam', id: b.id }, kind: 'move', at: midOf(b.from, b.to) }]
  return null
}

/** The end grips of a line (lineEnds.ts). */
function lineEndGrips(v: Variant, what: LineKind, id: string): PlanGrip[] {
  const run = LINE_ENDS[what].run(v, id)
  return run ? LINE_ENDS[what].ends(v, id).map((end): PlanGrip => ({ on: { type: 'end', what, id, end }, kind: 'end', at: run[end] })) : []
}

/** Byggeregel M6: the grips of the group a chosen inner wall or textile wall is in: a corner grip where two arms meet,
 *  and when it stands free a move grip in the middle of the part chosen and a turn grip out from its box. */
function groupGrips(v: Variant, part: Part): PlanGrip[] {
  const g = groupOf(v, part)
  const s = segOf(v, part)
  if (!s) return []
  const corners = cornerGrips(v, g).map(({ at, h, v: vt }): PlanGrip => ({ on: { type: 'corner', h, v: vt, at }, kind: 'corner', at }))
  if (g.anchored) return corners
  const b = groupBox(v, g)
  return [
    ...corners,
    { on: { type: 'move', what: part.kind, id: part.id }, kind: 'move', at: midOf(s.from, s.to) },
    { on: { type: 'turn', part }, kind: 'rotate', at: [b.x1 + ROTATE_OUT, b.y1 + ROTATE_OUT] },
  ]
}

/** The turn grip of the group `part` is in (M6), when it stands free. */
function turnGrips(v: Variant, part: Part): PlanGrip[] {
  const g = groupOf(v, part)
  if (g.anchored || !segOf(v, part)) return []
  const b = groupBox(v, g)
  return [{ on: { type: 'turn', part }, kind: 'rotate', at: [b.x1 + ROTATE_OUT, b.y1 + ROTATE_OUT] }]
}

/** The box round a door's opening a–b and the floor its leaf swings over, either side. */
function doorBox(a: Point, b: Point) {
  const r = rules.door.swing
  const h = Math.abs(a[1] - b[1]) < 1e-6
  return { x0: Math.min(a[0], b[0]) - (h ? 0 : r), y0: Math.min(a[1], b[1]) - (h ? r : 0), x1: Math.max(a[0], b[0]) + (h ? 0 : r), y1: Math.max(a[1], b[1]) + (h ? r : 0) }
}

/** How far under the middle of a room (its name) its move grip stands, plan m, less in a small room. */
const MOVE_UNDER_NAME = 0.5

/** How far out from the box's corner the turn grip stands, each way, plan m. */
const ROTATE_OUT = 0.25

/** The box round what turns with `o`: its set, else itself. */
const turnBox = (v: Variant, o: PlacedObject) => union(setMembers(v, o).flatMap((m) => objectBoxes(place, m)))

/** Where a counter's move grip stands: on the counter also for an L or a T, as far as it goes from its links (which come
 *  first, K15) and its other grips; the middle of a section or of one of its 500 modules, the first of the furthest. */
function counterMiddle(v: Variant, o: PlacedObject, grips: PlanGrip[]): Point {
  const mid = (a: number, b: number) => (a + b) / 2
  const cells = (a: number, b: number) => Array.from({ length: Math.round((b - a) / 500) }, (_, i) => a + 250 + i * 500)
  const local = o.sections!.flatMap((s) => [
    [mid(...s.x), mid(...s.z)] as Point,
    ...cells(...s.x).flatMap((x) => cells(...s.z).map((z): Point => [x, z])),
  ])
  const near = [...podiumLinks(v, o).map((l) => l.at), ...grips.map((g) => g.at)]
  const room = (p: Point) => Math.min(...near.map((n) => Math.hypot(n[0] - p[0], n[1] - p[1])))
  return local.map((p) => toPlan(o, p)).reduce((best, p) => (room(p) > room(best) + 1e-9 ? p : best))
}

/** Whether a grip is shown and taken with the pen in hand: in Velg all but the move grip (there the whole thing is one:
 *  a drag of it moves it, and a small piece would hide under it); with Disker og podier those of the chosen counter;
 *  with Vegg those of the chosen room (R8). */
export function gripWith(on: GripOn, tool: Tool, brush: Brush | null): boolean {
  // A door is moved by dragging it (Bjørn 6.12.2026), as furniture: no move grip there either
  if (tool === 'select') return on.type !== 'move' && on.type !== 'door'
  // With a pen: the grips its product shows (motor 3, ui/products/)
  return !!brush && productGrips(brush, on)
}

/** What stays chosen when the pen `b` is picked: what it has grips for (a room for Vegg, a counter for Disker og
 *  podier), else nothing. */
export function keptFor(selection: PlanSelection, b: Brush, v: Variant): PlanSelection {
  if (b.kind === 'wall' && selection.roomId) return { roomId: selection.roomId }
  if (b.kind === 'wall' && selection.wallId) return { wallId: selection.wallId }
  if (b.kind === 'opening' && selection.openingId) return { openingId: selection.openingId }
  if (b.kind === 'textileDoor' && selection.textileDoorId) return { textileDoorId: selection.textileDoorId }
  if (b.kind === 'textile' && selection.textileRoomId) return { textileRoomId: selection.textileRoomId }
  if (b.kind === 'textile' && selection.textileId) return { textileId: selection.textileId }
  if (b.kind === 'textile' && selection.textileId && mountedOn(v, selection.textileId)) return { wallId: selection.wallId, textileId: selection.textileId }
  if (b.kind === 'beam' && selection.beamId) return { beamId: selection.beamId }
  if (b.kind === 'podium' && selection.objectId && v.objects.find((o) => o.id === selection.objectId)?.sections) return { objectId: selection.objectId }
  return {}
}

/** The same grip (by what it moves; the place changes while it is dragged). */
export const sameGrip = (a: GripOn, b: GripOn) => JSON.stringify(a) === JSON.stringify(b)

/** What a grip dragged stores: the sketch after, with the size in the pill and what goes away hatched; or why not, with
 *  where it would stand hatched when it has no room. */
export type GripDraw =
  | { v: Variant; key: string; pill: { a: Point; b: Point; text: string }; erased?: Box[]; toast?: string; select?: PlanSelection }
  | { error: string; key: string; invalid?: Box }

const boxOf = (o: PlacedObject) => footprintBox(o, objectFootprint(place, o)!)

/** `on` dragged from p0 to q (plan m), in 250 steps with `fine`. Null when what it belongs to is gone. */
export function dragGrip(v: Variant, on: GripOn, p0: Point, q: Point, fine: boolean, free = false): GripDraw | null {
  // A move grip starts the drag Velg does (pointer/grip.ts), not this one
  if (on.type === 'move') return null
  if (on.type === 'room') return dragRoomGrip(v, on, p0, q, fine, free)
  if (on.type === 'rotate') return dragTurnGrip(v, on.id, p0, q, fine)
  if (on.type === 'corner') return dragCornerGrip(v, on, p0, q, fine)
  if (on.type === 'turn') return dragGroupTurn(v, on.part, p0, q)
  if (on.type === 'end') return dragEndGrip(v, on, p0, q, fine, free)
  if (on.type === 'door') return DOOR_MOVES[on.door].drag(v, on.id, p0, q, fine, free)
  if (on.type === 'turnDoor') return dragDoorTurn(v, on.id, p0, q)
  const o = v.objects.find((x) => x.id === on.id)
  if (!o) return null
  const r = gripPodium(v, place, o, on.grip, p0, q, fine)
  const key = `${'error' in r ? r.error : ''}:${JSON.stringify(r.o)}`
  if ('error' in r) return { error: r.error, key, ...(r.error === NO_ROOM && { invalid: boxOf(r.o) }) }
  const b = boxOf(r.o)
  const erased = r.gone ? objectBoxes(place, r.gone) : undefined
  return { v: r.v, key, pill: { a: [b.x0, b.y1], b: [b.x1, b.y1], text: `${mm(b.x1 - b.x0)} × ${mm(b.y1 - b.y0)}` }, erased }
}

/** Byggeregel M6 for a textile door standing alone: its turn grip dragged round its middle, 90° a step. */
function dragDoorTurn(v: Variant, id: string, p0: Point, q: Point): GripDraw | null {
  const f = v.textileDoors?.find((x) => x.id === id)
  if (!f) return null
  const n = stepsOf(turnOf(midOf(f.from, f.to), p0, q), 90)
  const r = furthest(n, 0, (a) => (a ? turnFreeDoor(v, id, a) : v))
  if (!r || (n && !r.a)) return { error: NO_TURN, key: `${NO_TURN}:${n}` }
  const after = r.value.textileDoors!.find((x) => x.id === id)!
  return { v: r.value, key: `turnDoor:${r.a}`, pill: { a: after.from, b: after.to, text: `${(((r.a * 90) % 360) + 360) % 360}°` }, select: { textileDoorId: id } }
}

/** The turn grip dragged round the middle of what turns: whole steps of 90°, 15° with Shift or Fin for furniture; the
 *  furthest that has room, else why not. */
function dragTurnGrip(v: Variant, id: string, p0: Point, q: Point, fine: boolean): GripDraw | null {
  const o = v.objects.find((x) => x.id === id)
  if (!o) return null
  const u = turnBox(v, o)
  const step = fine && !o.sections ? 15 : 90
  const n = stepsOf(turnOf([(u.x0 + u.x1) / 2, (u.y0 + u.y1) / 2], p0, q), step)
  const r = furthest(n, 0, (a) => (a ? rotateObject(v, place, id, a * step) : v))
  if (!r || (n && !r.a)) return { error: NO_TURN, key: `${NO_TURN}:${n}` }
  const after = r.value.objects.find((x) => x.id === id)!
  const b = turnBox(r.value, after)
  return { v: r.value, key: `${id}:${after.rot}`, pill: { a: [b.x0, b.y1], b: [b.x1, b.y1], text: `${after.rot}°` } }
}

const NO_TURN = 'Ikke plass til å rotere her'

/** A corner grip of a group dragged (Byggeregel M6): whole metres each way, 250 with Shift or Fin; the furthest step
 *  that works, else why not. The pill gives both arms. */
function dragCornerGrip(v: Variant, on: Extract<GripOn, { type: 'corner' }>, p0: Point, q: Point, fine: boolean): GripDraw | null {
  if (!segOf(v, on.h) || !segOf(v, on.v)) return null
  const step = fine ? CELL : 1
  const nx = stepsOf(q[0] - p0[0], step)
  const ny = stepsOf(q[1] - p0[1], step)
  const r = furthest(nx, ny, (a, b) => (a || b ? dragCorner(v, rules, on, a * step, b * step) : v))
  if (!r || ((nx || ny) && !r.a && !r.b)) return { error: NO_CORNER, key: `${NO_CORNER}:${nx},${ny}` }
  const h = segOf(r.value, on.h)!
  const vt = segOf(r.value, on.v)!
  const len = (x: { from: Point; to: Point }) => Math.hypot(x.to[0] - x.from[0], x.to[1] - x.from[1])
  return { v: r.value, key: `corner:${r.a},${r.b}`, pill: { a: h.from, b: h.to, text: `${mm(len(h))} × ${mm(len(vt))}` } }
}

const NO_CORNER = 'Hjørnet kan ikke gå dit: en dør, en annen vegg, standkanten eller et minste mål er i veien'

/** The turn grip of a group dragged round the middle of its box (Byggeregel M6): 90° a step, the furthest that has room. */
function dragGroupTurn(v: Variant, part: Part, p0: Point, q: Point): GripDraw | null {
  if (!segOf(v, part)) return null
  const g = groupOf(v, part)
  const b = groupBox(v, g)
  const n = stepsOf(turnOf([(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2], p0, q), 90)
  const r = furthest(n, 0, (a) => (a ? turnGroup(v, rules, g, a) : v))
  if (!r || (n && !r.a)) return { error: NO_TURN, key: `${NO_TURN}:${n}` }
  const after = groupBox(r.value, groupOf(r.value, part))
  return { v: r.value, key: `turn:${r.a}`, pill: { a: [after.x0, after.y1], b: [after.x1, after.y1], text: `${(((r.a * 90) % 360) + 360) % 360}°` } }
}

/** An end grip dragged along its line (lineEnds.ts): whole metres, the kind's fine step with Shift or Fin, its free
 *  length with Fri where it has one. The furthest step that works, else why not. */
function dragEndGrip(v: Variant, on: Extract<GripOn, { type: 'end' }>, p0: Point, q: Point, fine: boolean, free: boolean): GripDraw | null {
  const line: LineEnds = LINE_ENDS[on.what]
  const run = line.run(v, on.id)
  if (!run) return null
  // Out from the other end is plus
  const len = Math.hypot(run.to[0] - run.from[0], run.to[1] - run.from[1])
  const sign = on.end === 'to' ? 1 : -1
  const along = (sign * ((q[0] - p0[0]) * (run.to[0] - run.from[0]) + (q[1] - p0[1]) * (run.to[1] - run.from[1]))) / len
  const how = textileStepOf(fine, line.free && free)
  const step = how !== 'metre' ? line.fine : 1
  let why = line.no
  const at = (d: number): Variant | null => {
    const r = line.stretch(v, on.id, on.end, d, how)
    if (r && 'error' in r) why = r.error
    return r && 'error' in r ? null : r
  }
  const n = stepsOf(along, step)
  const r = furthest(n, 0, (a) => at(a * step))
  if (!r || (n && !r.a)) return { error: why, key: `${why}:${n}` }
  const after = line.run(r.value, on.id)!
  const L = Math.hypot(after.to[0] - after.from[0], after.to[1] - after.from[1])
  // Byggeregel X9: a free-standing frame says whether it is a standard length or cut
  const f = on.what === 'textile' ? freeFrames(r.value, textileFrameOf(rules.textile.inFrame), rules.textile.inFrame, '', runEnds(r.value, rules, placeFrames(r.value, rules))).find((x) => x.textileId === on.id) : undefined
  const kind = f && lengthKind(f, textileFrameOf(rules.textile.inFrame))
  return { v: r.value, key: `${on.id}:${after.from}:${after.to}`, pill: { a: after.from, b: after.to, text: f ? `${mm(f.length / 1000)}${kind ? ` · ${kind}` : ''}` : mm(L) } }
}

/** Which door a door grip moves. */
type DoorKind = 'flex' | 'textile'

/** Motor 1 (Bjørn 7.12.2026): every door is moved by one grip in its middle, its leaf and header as one; what differs is
 *  only where it may stand and its steps. Which pen shows it: its product (ui/products/). */
interface DoorMove {
  hint: string
  drag: (v: Variant, id: string, p0: Point, q: Point, fine: boolean, free: boolean) => GripDraw | null
}

const DOOR_MOVES: Record<DoorKind, DoorMove> = {
  flex: {
    hint: 'Dra for å flytte døren · langs veggen, til en annen vegg eller en tom standkant · hele meter, Shift eller Fin 250',
    drag: (v, id, p0, q, fine) => dragDoorGrip(v, id, p0, q, fine),
  },
  textile: {
    hint: 'Dra for å flytte døren · langs veggen, til en åpning eller ut på gulvet · hele meter, Fin 250, Fri 10 mm',
    drag: dragTextileDoorGrip,
  },
}

/** A door's grip dragged along its wall (Byggeregel D8): whole metres from where it stands, 250 with Shift or Fin; the
 *  furthest step that works, else why not. The pill says how far it stands from the wall's left or back end. */
function dragDoorGrip(v: Variant, id: string, p0: Point, q: Point, fine: boolean): GripDraw | null {
  const o = openingsOf(v).find((x) => x.id === id)
  const w = o && v.walls.find((x) => x.id === o.wallId)
  if (!o || !w) return null
  const [a0, b0] = [pointAlong(w, moduleStart(w, o.module)), pointAlong(w, moduleEnd(w, o.module))]
  const r = doorMoved(a0, b0, p0, q, (m) => moveFlexDoor(v, id, m, fine))
  if ('error' in r) return r
  return { v: r.v, key: `${id}:${r.a}:${r.b}`, pill: movedPill(a0, b0, r.a, r.b), select: { openingId: id } }
}

/** A door with the opening a0–b0 dragged p0 → q: `put` stands it with its middle at a point (backOff); why not, keyed
 *  by where its middle would be. The same for a Flex door and a textile door. */
function doorMoved<R extends object>(a0: Point, b0: Point, p0: Point, q: Point, put: (mid: { x: number; y: number }) => R | { error: string }): R | { error: string; key: string } {
  const m0 = midOf(a0, b0)
  const r = backOff(p0, q, (dx, dy) => put({ x: m0[0] + dx, y: m0[1] + dy }))
  if (!('error' in r)) return r
  const mid = [m0[0] + q[0] - p0[0], m0[1] + q[1] - p0[1]]
  return { error: r.error, key: `${r.error}:${mid.map((k) => k.toFixed(2))}` }
}

/** A door dragged p0 → q: where `put` can stand it with its middle moved by the drag, else the furthest back along the
 *  drag toward where it stood that it can, as the other grips stop at the last step that works; else why not. */
function backOff<R extends object>(p0: Point, q: Point, put: (dx: number, dy: number) => R | { error: string }): R | { error: string } {
  const dx = q[0] - p0[0]
  const dy = q[1] - p0[1]
  const first = put(dx, dy)
  if (!('error' in first)) return first
  const L = Math.hypot(dx, dy)
  for (let s = L - BACK_STEP; s > BACK_STEP / 2; s -= BACK_STEP) {
    const r = put((dx * s) / L, (dy * s) / L)
    if (!('error' in r)) return r
  }
  return first
}

/** How far back along the drag a door is tried again, m. */
const BACK_STEP = 0.125

/** The pill while a door is dragged: how far its middle has moved. */
const movedPill = (a0: Point, b0: Point, a: Point, b: Point) => ({ a, b, text: `flyttet ${mm(Math.hypot((a[0] + b[0] - a0[0] - b0[0]) / 2, (a[1] + b[1] - a0[1] - b0[1]) / 2))}` })

/** Byggeregel X21: a textile door's grip dragged: its middle follows the pointer, put as the Tekstildør pen puts it
 *  there (moveTextileDoor), its start in whole metres, 250 with Fin, 10 mm with Fri. Still chosen after. */
function dragTextileDoorGrip(v: Variant, id: string, p0: Point, q: Point, fine: boolean, free: boolean): GripDraw | null {
  const d = textileDoors(v).find((x) => x.id === id)
  if (!d) return null
  const r = doorMoved(d.a, d.b, p0, q, (m) => moveTextileDoor(v, id, m, textileStepOf(fine, free)))
  if ('error' in r) return r
  return { v: r.v, key: `${r.door}:${r.a}:${r.b}:${JSON.stringify(r.v.textiles)}:${JSON.stringify(r.v.textileDoors)}`, pill: movedPill(d.a, d.b, r.a, r.b), select: { textileDoorId: r.door } }
}
/** What a room is built of: Flex walls (a Flex room, `Room`) or textile walls (X22, read from where they stand). */
export type RoomProfile = 'flex' | 'textile'

/** Bjørn 11.12.2026: one grip engine for rooms of every profile (areaGrips.ts). What differs is only where its outline
 *  is read, the steps, and what moving its sides moves: a Flex room its outline (moveRoomSides), a room of textile
 *  walls the walls and doors on the sides (moveTextileRoomSides). */
interface RoomGrips {
  outline(v: Variant, id: string): Point[] | undefined
  /** The step of a drag, m: whole metres, 250 with Shift or Fin, and the textile's 10 mm with Fri. */
  step(fine: boolean, free: boolean): number
  /** The sketch with the sides moved, and whether a door had to move; null when it cannot be so. */
  sides(v: Variant, id: string, moves: SideMove[]): { v: Variant; doorsMoved?: boolean } | null
  /** What stays chosen after. */
  select(id: string): PlanSelection
  /** The hint on a side or corner grip. */
  hint(grip: RoomGrip): string
}

const ROOMS: Record<RoomProfile, RoomGrips> = {
  flex: {
    outline: (v, id) => v.rooms.find((x) => x.id === id)?.outline,
    step: (fine) => roomGripStep(fine),
    sides: (v, id, moves) => moveRoomSides(v, id, moves),
    select: (id) => ({ roomId: id }),
    hint: (grip) => `Dra for å flytte ${grip.kind === 'corner' ? 'hjørnet' : 'siden'} · hele meter, Shift eller Fin 250`,
  },
  textile: {
    outline: (v, id) => textileRooms(v).find((x) => x.room.id === id)?.area.outline,
    step: (fine, free) => (free ? TEXTILE_UNIT : fine ? CELL : 1),
    sides: (v, id, moves) => {
      const n = moveTextileRoomSides(v, rules, id, moves)
      return n && { v: n }
    },
    select: (id) => ({ textileRoomId: id }),
    hint: (grip) => `Dra for å flytte ${grip.kind === 'corner' ? 'hjørnet' : 'siden'} med tekstilveggene · hele meter, Shift eller Fin 250, Alt eller Fri 10 mm`,
  },
}

/** The outline of the room a room grip belongs to, if it stands. */
export const roomGripOutline = (v: Variant, on: Extract<GripOn, { type: 'room' }>) => ROOMS[on.profile ?? 'flex'].outline(v, on.id)

/** A room's grip dragged (R5, R8): furniture it pushes into moved clear, as a release stores it; what the room gives up
 *  hatched; a door that had to move is told on release. */
function dragRoomGrip(v: Variant, on: Extract<GripOn, { type: 'room' }>, p0: Point, q: Point, fine: boolean, free: boolean): GripDraw | null {
  const kind = ROOMS[on.profile ?? 'flex']
  const before = kind.outline(v, on.id)
  if (!before) return null
  const r = gripArea(before, on.grip, p0, q, kind.step(fine, free), (moves) => kind.sides(v, on.id, moves))
  if (!r) return { error: ROOM_NO_ROOM, key: ROOM_NO_ROOM }
  const after = r === 'still' ? v : r.value.v
  const outline = kind.outline(after, on.id)!
  const b = bounds(outline)
  const erased = areaGone(before, outline)
  return {
    v: after === v ? v : settleAll(after, place),
    key: JSON.stringify(outline),
    pill: { a: [b.x, b.y + b.d], b: [b.x + b.w, b.y + b.d], text: `${mm(b.w)} × ${mm(b.d)}` },
    ...(erased.length && { erased }),
    ...(r !== 'still' && r.value.doorsMoved && { toast: 'Døren ble flyttet, den kan ikke stå i standveggen' }),
    ...(on.profile && { select: kind.select(on.id) }),
  }
}

/** The hint on a grip, pointed at or held. */
export const gripHint = (on: GripOn, v?: Variant) =>
  on.type === 'door'
    ? DOOR_MOVES[on.door].hint
    : on.type === 'end'
    ? LINE_ENDS[on.what].hint
    : on.type === 'rotate'
    ? v?.objects.find((o) => o.id === on.id)?.sections
      ? 'Dra for å rotere · 90°'
      : 'Dra for å rotere · 90°, Shift eller Fin 15°'
    : on.type === 'move'
    ? on.what === 'room'
      ? 'Dra for å flytte rommet · hele meter, Shift eller Fin 250'
      : on.what === 'textileRoom'
      ? 'Dra for å flytte rommet med tekstilveggene · 250'
      : on.what === 'beam'
      ? 'Dra for å flytte takdrageren · hele meter, Shift eller Fin 50 mm på tvers og halve meter langs'
      : on.what === 'wall' || on.what === 'textile'
      ? 'Dra for å flytte med det den er koblet til · hele meter, Shift eller Fin 250'
      : 'Dra for å flytte'
    : on.type === 'corner'
    ? 'Dra for å flytte hjørnet · begge armene blir lengre eller kortere · hele meter, Shift eller Fin 250'
    : on.type === 'turn'
    ? 'Dra for å rotere med det den er koblet til · 90°'
    : on.type === 'room'
    ? ROOMS[on.profile ?? 'flex'].hint(on.grip)
    : 'Dra for å flytte kanten · 500-steg, Shift 250'
