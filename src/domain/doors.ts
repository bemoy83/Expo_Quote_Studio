// A door or curtain as a thing of its own: chosen in the plan or 3D, edited and moved in the wall drawer (the mini
// plan in its middle). Every move goes through moveOpening, so a door never lands in a stand wall or on another opening.
// Byggeregler D3, D4, D7 (docs/byggeregler.md).
import { openingsOf, spanOn, withOpenings } from './doorList';
import { leafRal, setLeafRal } from './plateDecor';
import { paintWalls, splitWall } from './edit';
import { moduleKey, onSpan, pointAlong, wallDirection, wallLength, wallModules, moduleEnd, moduleStart, moduleEnds } from './grid';
import { replaceWalls } from './replaceWalls';
import { nextId } from './ids';
import { onRim, rooms, roomSideOf, type RoomAt } from './areas';
import type { Opening, Point, Stand, Variant, Wall } from './types';
import { builtModules, defaultSwing, doorAllowed, isPerimeterWall, isStandWall, type BuiltModule } from './walls';
import { RECIPES } from '../foga/recipes';
import { aimAt, poseOf, type DoorPose } from './doorPose';
import { railHeight } from '../foga/profiles';
import { standardPost, type Rules } from '../rules/rules';
import { openingSection, wallSpan } from '../foga/section';
import { freeTextiles, wallTextiles } from './textile/mounts';
import { doorSide, flipTextileDoor, textileDoors } from './textile/door';
import { dirOf, dot, EPS, leftOf, samePoint } from './geom';
import { feil, type Feil } from './result';

export const openingById = (v: Variant, id: string | undefined): Opening | undefined => (id ? openingsOf(v).find((o) => o.id === id) : undefined);

/** The end of the module the leaf hangs on (`a`), the other end (`b`) and the direction from hinge to free edge. */
export function doorHinge(w: Wall, o: Opening): { a: Point; b: Point; dir: Point } {
  const [dx, dy] = wallDirection(w);
  const [s, e] = moduleEnds(w, o.module);
  return o.hinge === -1 ? { a: e, b: s, dir: [-dx, -dy] } : { a: s, b: e, dir: [dx, dy] };
}

/** A module the opening may move to: built, not in a stand wall, and not holding another opening. */
function canTake(v: Variant, o: Opening, m: BuiltModule): boolean {
  return (!m.opening || m.opening.id === o.id) && doorAllowed(v, m.a, m.b);
}

/**
 * Move the opening to the wall module with this key. The door keeps its world swing and hinge where the new wall runs
 * the same line; on another side of the same room it keeps them relative to the room (out of the room); anywhere else
 * it gets the default. Returns v when the module is not free.
 */
export function moveOpening(v: Variant, id: string, key: string): Variant {
  const o = openingById(v, id);
  const from = o && v.walls.find((w) => w.id === o.wallId);
  const m = builtModules(v).find((x) => x.key === key);
  if (!o || !from || !m || !canTake(v, o, m)) return v;
  if (m.opening?.id === id) return v;
  const to = v.walls.find((w) => w.id === m.wallId)!;
  const { swing: _s, hinge: _h, ...rest } = o;
  let swing: 1 | -1 | undefined = o.swing;
  let hinge: 1 | -1 | undefined = o.hinge;
  const along = dot(wallDirection(from), wallDirection(to));
  const room = openingRoom(v, o);
  if (room && onRim(room, m.a, m.b)) {
    // Round the same room: out of it as it was, or into it
    const [a0, b0] = moduleEnds(from, o.module);
    const out = (o.swing ?? defaultSwing(v.stand, from)) !== roomSideOf(room, a0, b0);
    const inSide = roomSideOf(room, ...moduleEnds(to, m.index));
    swing = out ? (inSide === 1 ? -1 : 1) : inSide;
  } else {
    if (along !== 0) {
      swing = o.swing === undefined ? undefined : ((o.swing * along) as 1 | -1);
      hinge = ((o.hinge ?? 1) * along) as 1 | -1;
    } else {
      swing = defaultSwing(v.stand, to);
      hinge = undefined;
    }
  }
  const next: Opening = {
    ...rest,
    wallId: m.wallId,
    module: m.index,
    ...(swing === undefined || swing === 1 ? {} : { swing }),
    ...(hinge === -1 ? { hinge } : {}),
  };
  return withOpenings(
    v,
    openingsOf(v).map((x) => (x.id === id ? next : x)),
  );
}

const update = (v: Variant, id: string, fn: (o: Opening) => Opening): Variant =>
  withOpenings(
    v,
    openingsOf(v).map((o) => (o.id === id ? fn(o) : o)),
  );

/** Door ↔ curtain on the same module. The colour stays, so a door turned back keeps it. */
export const setOpeningProduct = (v: Variant, id: string, product: string): Variant =>
  openingById(v, id)?.product === product ? v : update(v, id, (o) => ({ ...o, product }));

/** Hang the leaf on the other end of the module. */
export const flipHinge = (v: Variant, id: string): Variant =>
  update(v, id, (o) => {
    const { hinge: _h, ...rest } = o;
    return o.hinge === -1 ? rest : { ...rest, hinge: -1 };
  });

/** Colour of the door leaf (its address in Variant.decor). The stand's own colour (or null) is stored as nothing, so
 *  the door keeps following it. */
export const setDoorRal = (v: Variant, id: string, ral: string | null): Variant => (openingsOf(v).some((o) => o.id === id) ? setLeafRal(v, id, ral) : v);

/** A curtain's colour (one of its fabrics' keys). */
export const setCurtainFabric = (v: Variant, id: string, fabric: string): Variant => ({
  ...v,
  doors: v.doors.map((d) => (d.id === id ? { ...d, fabric } : d)),
});

/** The wall tool's bucket with a curtain in hand: every curtain in this colour. */
export function paintAllCurtains(v: Variant, fabric: string, isCurtain: (product: string) => boolean): Variant {
  return openingsOf(v)
    .filter((o) => isCurtain(o.product))
    .reduce((x, o) => setCurtainFabric(x, o.id, fabric), v);
}

/** The face of its wall a door is first seen from: a room's outside, otherwise the side the leaf swings to. */
export function doorFace(v: Variant, w: Wall, o: Opening): 1 | -1 {
  const room = openingRoom(v, o);
  return room ? (roomSideOf(room, ...moduleEnds(w, o.module)) === 1 ? -1 : 1) : doorSwing(v.stand, w, o);
}

/** RAL of the door leaf: its own, else the stand's. */
export const doorRal = (v: Variant, o: Opening): string => leafRal(v, o.id) ?? v.defaultPlate;

/**
 * Take the door or curtain away (Bjørn 6.12.2026, as the textile door): standing between two things (wall on both
 * sides, in line, a corner or a T, or a textile wall's end), its module turns into wall, so the wall closes. At a free
 * end of its wall, or standing on its own, it leaves nothing: its module goes with it. A room's door always closes it.
 */
export function removeOpening(v: Variant, id: string): Variant {
  const o = openingById(v, id);
  if (!o) return v;
  const rest: Variant = { ...v, doors: v.doors.filter((x) => x.id !== id) };
  const w = v.walls.find((x) => x.id === o.wallId);
  if (!w || isStandWall(w) || openingRoom(v, o)) return rest;
  const [a, b] = moduleEnds(w, o.module);
  if (held(v, w, a) && held(v, w, b)) return rest;
  const parts = splitWall(
    w,
    (i) => i !== o.module,
    v.walls.map((x) => x.id),
  );
  return replaceWalls(
    rest,
    v.walls.flatMap((x) => (x.id === w.id ? parts : [x])),
  );
}

/** Something stands on point p of a door in wall w: w goes on past it, or another wall or a textile wall reaches it. */
function held(v: Variant, w: Wall, p: Point): boolean {
  if (!samePoint(w.from, p) && !samePoint(w.to, p)) return true;
  return v.walls.some((x) => x.id !== w.id && onSpan(x.from, x.to, p)) || freeTextiles(v).some((t) => onSpan(t.from, t.to, p));
}

/** The room a textile door (Byggeregel X21, X22) stands on the rim of, its own room first, and the side of the door
 *  it is on (1: left of from → to, the side of face A). */
export function textileDoorRoom(v: Variant, id: string): { at: RoomAt; side: 1 | -1 } | undefined {
  const on = rooms(v).filter((r) => r.area.doors.some((d) => d.id === id));
  const at = on.find((r) => r.room.door === id) ?? on[0];
  const d = at?.area.doors.find((x) => x.id === id);
  return at && d ? { at, side: d.side } : undefined;
}

/** The room the door stands on the rim of, if any: its own door's room first. */
export function openingRoom(v: Variant, o: Opening): RoomAt | undefined {
  const w = v.walls.find((x) => x.id === o.wallId);
  if (!w) return undefined;
  const [a, b] = moduleEnds(w, o.module);
  const on = rooms(v).filter((r) => onRim(r, a, b));
  return on.find((r) => r.room.door === o.id) ?? on[0];
}

/** A module the door can be put in from the mini plan in the wall drawer, and the way out of the wall its target cell lies. */
export interface DoorSpot {
  key: string;
  a: Point;
  b: Point;
  /** Unit normal pointing to the cell that is clicked: out of the room, or to the side the door opens to. */
  out: Point;
  /** Index of the module on its wall, counted from the wall's start. */
  module: number;
  /** Number of the module as people count it: from the left on a side running across, from the back on one running
   *  back to front (1 = first). */
  nth: number;
  wallId: string;
  /** The door stands here now. */
  current: boolean;
}

/**
 * Where the door can go from the mini plan: every module of the drawn walls round the room for a door in a room (the
 * handoff's rule), else every module of its wall. Modules in a stand wall, erased ones and those holding another opening are
 * left out. The module it stands in is included, marked current.
 */
export function doorSpots(v: Variant, id: string): DoorSpot[] {
  const o = openingById(v, id);
  const w = o && v.walls.find((x) => x.id === o.wallId);
  if (!o || !w) return [];
  const built = new Map(builtModules(v).map((m) => [m.key, m]));
  const room = openingRoom(v, o);
  const walls = room ? v.walls.filter((x) => !isStandWall(x) && wallModules(x).some((m) => onRim(room, m.a, m.b))) : [w];
  const out: DoorSpot[] = [];
  for (const x of walls) {
    const [dx, dy] = wallDirection(x);
    const mods = wallModules(x);
    const reversed = dx < 0 || dy < 0;
    mods.forEach((m, module) => {
      const b = built.get(m.key);
      if (!b || !canTake(v, o, b) || (room && !onRim(room, m.a, m.b))) return;
      const s = room ? (roomSideOf(room, m.a, m.b) === 1 ? -1 : 1) : doorSwing(v.stand, w, o);
      const n: Point = [-dy * s, dx * s];
      out.push({ key: m.key, a: m.a, b: m.b, out: n, module, nth: reversed ? mods.length - module : module + 1, wallId: x.id, current: b.opening?.id === id });
    });
  }
  return out;
}

/** The side of a room a direction out of it names. */
export function sideName([x, y]: Point): string {
  if (y < -0.5) return 'Bak';
  if (y > 0.5) return 'Front';
  return x < 0 ? 'Venstre' : 'Høyre';
}

/**
 * Put a door or curtain in the wall module with this key, replace what is there, or (product null) turn it back into wall.
 * Returns the variant unchanged when no wall covers the module.
 */
export function setOpening(v: Variant, key: string, product: string | null): Variant {
  const mod = builtModules(v).find((m) => m.key === key);
  if (!mod) return v;
  const others = openingsOf(v).filter((o) => o.id !== mod.opening?.id);
  if (!product) return mod.opening ? withOpenings(v, others) : v;
  if (!doorAllowed(v, mod.a, mod.b)) return v;
  if (mod.opening?.product === product) return v;
  const id =
    mod.opening?.id ??
    nextId(
      openingsOf(v).map((o) => o.id),
      'o',
    );
  const swing =
    mod.opening?.swing ??
    defaultSwing(
      v.stand,
      v.walls.find((w) => w.id === mod.wallId)!,
    );
  return withOpenings(v, [...others, { id, wallId: mod.wallId, module: mod.index, product, ...(swing === 1 ? {} : { swing }) }]);
}

/**
 * The door or curtain moved along its own wall to start `at` metres from the wall's start, off the whole metres too
 * (Byggeregel D8): the wall is laid out round it again, the rest nearest the door. Unchanged when it would not fit
 * (past an end, over another opening) or may not stand there (D3).
 */
export function moveOpeningAlong(v: Variant, id: string, at: number): Variant {
  const o = openingById(v, id);
  const w = o && v.walls.find((x) => x.id === o.wallId);
  if (!o || !w) return v;
  const t = Math.round(at * 1000) / 1000;
  if (Math.abs(t - moduleStart(w, o.module)) < EPS) return v;
  if (alongBlocked(v, w, t, o)) return v;
  const next = replaceWalls({ ...v, doors: v.doors.filter((x) => x.id !== id) }, v.walls, [{ opening: o, wallId: w.id, at: t }]);
  // Keep the door where it was in the list
  const moved = next.doors.find((x) => x.id === id);
  return moved ? { ...next, doors: v.doors.flatMap((x) => (x.id === id ? [moved] : next.doors.filter((y) => y.id === x.id))) } : v;
}

/**
 * Why a door or curtain cannot start `t` m along wall w (Byggeregel D8), or null: past an end, where D3 forbids it, over
 * another opening, or over a shelf, print or textile wall (they keep their place). `self`: the opening being moved.
 */
function alongBlocked(v: Variant, w: Wall, t: number, self?: Opening): boolean {
  if (t < -EPS || t + 1 > wallLength(w) + EPS) return true;
  if (!doorAllowed(v, pointAlong(w, t), pointAlong(w, t + 1))) return true;
  const laps = (a: number, b: number) => a < t + 1 - EPS && b > t + EPS;
  const span = (m: number) => [moduleStart(w, m), moduleEnd(w, m)] as const;
  const here = (x: { wallId: string; module: number }) => x.wallId === w.id && !(self && x.module === self.module) && laps(...span(x.module));
  if (openingsOf(v).some((x) => x !== self && x.wallId === w.id && laps(moduleStart(w, x.module), moduleStart(w, x.module) + 1))) return true;
  if ((v.shelves ?? []).some(here) || v.foils.some(here)) return true;
  return wallTextiles(v).some((x) => x.wallId === w.id && laps(x.from, x.from + x.width));
}

/** The wall a–b lies on, and how far along it a–b starts (its lower end), m; null when no wall covers it. */
function wallUnder(v: Variant, a: Point, b: Point): { w: Wall; t: number } | null {
  for (const w of v.walls) {
    const on = spanOn(w, a, b);
    if (on) return { w, t: on.t };
  }
  return null;
}

/**
 * A new door or curtain on a wall where a–b is not one of its modules: off the whole metres (Byggeregel D8, the pen
 * with Fin or Shift). The wall is laid out round it. Unchanged when it cannot stand there.
 */
function insertOpening(v: Variant, a: Point, b: Point, product: string): Variant {
  const on = wallUnder(v, a, b);
  if (!on || alongBlocked(v, on.w, on.t)) return v;
  const id = nextId(
    openingsOf(v).map((o) => o.id),
    'o',
  );
  const swing = defaultSwing(v.stand, on.w);
  const opening: Opening = { id, wallId: on.w.id, module: 0, product, ...(swing === 1 ? {} : { swing }) };
  return replaceWalls(v, v.walls, [{ opening, wallId: on.w.id, at: on.t }]);
}

/** Put a door or curtain on the module a–b, drawing the wall module first when there is none. */
export function drawOpening(v: Variant, a: Point, b: Point, product: string): Variant {
  if (!doorAllowed(v, a, b)) return v;
  return setOpening(paintWalls(v, a, b), moduleKey(a, b), product);
}

/** The side a door swings to. On the stand's edge (toward the aisle) it always swings into the stand. */
export function doorSwing(stand: Stand, w: Wall, o: Opening): 1 | -1 {
  return isPerimeterWall(stand, w) ? defaultSwing(stand, w) : (o.swing ?? defaultSwing(stand, w));
}

/**
 * Where a door or curtain lies in the world, as the plan draws it: the shared door pose (domain/doorPose.ts) of its
 * module, hung on its hinge end, swinging to its side. The stored opening can say the same with other words (another
 * wall id, module number, explicit swing or hinge on a wall running the other way), so compare this, not the opening.
 */
export function openingPose(stand: Stand, w: Wall, o: Opening, r: Rules): DoorPose {
  const [a, b] = moduleEnds(w, o.module);
  return poseOf(a, b, o.hinge ?? 1, doorSwing(stand, w, o), r.door.swing);
}

/** How deep the floor in front of a door must be free on the side it swings to, m: with the module's 1 m, 1 m²
 *  (Byggeregel D7, Bjørn 15.11.2026). */
export const SWING_CLEAR = 1;

/** A box on the floor, m. `door`: the module key of the door whose free floor it is, so that door skips its own. */
export interface FloorBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  door?: string;
}

/** What stands on the floor, as boxes: furniture and counters, and the free floor of the other doors, none of which
 *  may stand in a door's free floor (D7). Passed in, since the boxes need the catalog's footprints and door products. */
export type FloorBoxes = (v: Variant) => readonly FloorBox[];

/** Unit normal of a–b toward side s (1 = left of a → b, as a door's swing). */
const normalOf = (a: Point, b: Point, s: 1 | -1): Point => {
  const l = leftOf(dirOf({ from: a, to: b }));
  return [l[0] * s, l[1] * s];
};

/** The free floor in front of module a–b on side s: the module's width, SWING_CLEAR deep (D7). */
function swingRect(a: Point, b: Point, s: 1 | -1): FloorBox {
  const n = normalOf(a, b, s);
  const xs = [a[0], b[0], a[0] + n[0] * SWING_CLEAR, b[0] + n[0] * SWING_CLEAR];
  const ys = [a[1], b[1], a[1] + n[1] * SWING_CLEAR, b[1] + n[1] * SWING_CLEAR];
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

/**
 * Every door and curtain, Flex and textile, as one list (Bjørn 7.12.2026: read as one list, each stored where it moves
 * for free: a Flex door where it stands, a textile door on its textile wall). What D7 needs of each, the same for all.
 */
export interface AnyDoor {
  kind: 'flex' | 'textile';
  id: string;
  /** Its module, hinge end or not: the line the leaf stands in. */
  a: Point;
  b: Point;
  /** The side it swings to: 1 left of a → b. */
  side: 1 | -1;
  /** A door with a leaf, not a curtain. */
  swings: boolean;
}

/** All doors of the stand (AnyDoor). `swings`: the product is a door, not a curtain. */
export function allDoors(v: Variant, swings: (product: string) => boolean): AnyDoor[] {
  const flex = openingsOf(v).flatMap((o): AnyDoor[] => {
    const w = v.walls.find((x) => x.id === o.wallId);
    if (!w) return [];
    const [a, b] = moduleEnds(w, o.module);
    return [{ kind: 'flex', id: o.id, a, b, side: doorSwing(v.stand, w, o), swings: swings(o.product) }];
  });
  const textile = textileDoors(v).map((x): AnyDoor => ({ kind: 'textile', id: x.id, a: x.a, b: x.b, side: doorSide(x), swings: true }));
  return [...flex, ...textile];
}

/** Byggeregel D7: the door may swing the other way (Flex: not on the stand's edge; both: the other side is free). */
export function canFlipAny(v: Variant, d: AnyDoor, floor?: FloorBoxes): boolean {
  if (d.kind === 'textile') return canFlipTextileDoor(v, d.id, floor);
  const o = openingById(v, d.id);
  const w = o && v.walls.find((x) => x.id === o.wallId);
  return !!o && !!w && canFlipDoor(v, w, o, floor);
}

/** The door swinging the other way, when it may (canFlipAny). */
export const flipAny = (v: Variant, d: AnyDoor, floor?: FloorBoxes): Variant =>
  !canFlipAny(v, d, floor) ? v : d.kind === 'textile' ? flipTextileDoor(v, d.id) : flipSwing(v, d.id, floor);

/** The free floor of every door, tagged with its module, so two doors' free floors never overlap (D7, Bjørn 15.11.2026:
 *  safety). `swings`: the product is a door. */
export function doorFloors(v: Variant, swings: (product: string) => boolean): FloorBox[] {
  return allDoors(v, swings).flatMap((d) => (d.swings ? [{ ...swingRect(d.a, d.b, d.side), door: moduleKey(d.a, d.b) }] : []));
}

/**
 * True when the floor in front of module a–b on side s (1 = left of a → b) is free for a door leaf (Byggeregel D7): the
 * module's width SWING_CLEAR deep, inside the stand, with no wall or free-standing textile running into it, and with
 * `floor`, no furniture, counter or other door's free floor in it. Walls along its edges do not count (the door's own
 * wall, a wall meeting it at the hinge).
 */
export function swingFree(v: Variant, a: Point, b: Point, s: 1 | -1, floor?: FloorBoxes): boolean {
  const { x0, y0, x1, y1 } = swingRect(a, b, s);
  const self = moduleKey(a, b);
  const e = EPS;
  if (x0 < -e || y0 < -e || x1 > v.stand.width + e || y1 > v.stand.depth + e) return false;
  const into = (p: Point, q: Point) =>
    p[1] === q[1]
      ? p[1] > y0 + e && p[1] < y1 - e && Math.max(p[0], q[0]) > x0 + e && Math.min(p[0], q[0]) < x1 - e
      : p[0] > x0 + e && p[0] < x1 - e && Math.max(p[1], q[1]) > y0 + e && Math.min(p[1], q[1]) < y1 - e;
  const over = (r: FloorBox) => r.door !== self && r.x0 < x1 - e && r.x1 > x0 + e && r.y0 < y1 - e && r.y1 > y0 + e;
  return !builtModules(v).some((m) => into(m.a, m.b)) && !freeTextiles(v).some((t) => into(t.from, t.to)) && !(floor?.(v) ?? []).some(over);
}

/** A door on the stand's edge can not be turned: it swings into the stand. */
export const canFlipSwing = (stand: Stand, w: Wall) => !isPerimeterWall(stand, w);

/** The door can be turned to swing the other way: not on the stand's edge, and the other side is free (D7). */
export function canFlipDoor(v: Variant, w: Wall, o: Opening, floor?: FloorBoxes): boolean {
  if (!canFlipSwing(v.stand, w)) return false;
  const cur = doorSwing(v.stand, w, o);
  const other = cur === 1 ? -1 : 1;
  return swingFree(v, ...moduleEnds(w, o.module), other, floor);
}

/** Why a door can not stand in module a–b, or null: neither side has 1 m² free floor (D7). On the stand's edge the
 *  outer side is off the stand, so only the side into the stand counts, as D3 says. */
export function swingBlocked(v: Variant, a: Point, b: Point, floor?: FloorBoxes): Feil | null {
  return swingFree(v, a, b, 1, floor) || swingFree(v, a, b, -1, floor) ? null : feil('dør-slagrom');
}

/** Doors whose side lost its free floor swing the other way where that is free (D7). `swings`: the product is a door. */
export function settleSwings(v: Variant, swings: (product: string) => boolean, floor?: FloorBoxes): Variant {
  let out = v;
  for (const { kind, id } of allDoors(v, swings)) {
    // Read again: a door turned before may have freed or closed this one's floor
    const d = allDoors(out, swings).find((x) => x.kind === kind && x.id === id);
    if (!d?.swings || swingFree(out, d.a, d.b, d.side, floor)) continue;
    out = flipAny(out, d, floor);
  }
  return out;
}

/** Byggeregel D7 for a textile door (X21): the other side has free floor, so it may swing that way. */
export function canFlipTextileDoor(v: Variant, id: string, floor?: FloorBoxes): boolean {
  const x = textileDoors(v).find((d) => d.id === id);
  return !!x && swingFree(v, x.a, x.b, -doorSide(x) as 1 | -1, floor);
}

/** Byggeregel D7 for a textile door just put: as it is, turned to the free side, or null when neither side is free. */
export function clearTextileSwing(v: Variant, id: string, floor?: FloorBoxes): Variant | null {
  const x = textileDoors(v).find((d) => d.id === id);
  return x ? clearAny(v, { kind: 'textile', id, a: x.a, b: x.b, side: doorSide(x), swings: true }, floor) : v;
}

/** Byggeregel D7 for any door just put or moved: as it is when its side is free, else turned to the other side when
 *  that may be (canFlipAny), else null. */
function clearAny(v: Variant, d: AnyDoor, floor?: FloorBoxes): Variant | null {
  if (swingFree(v, d.a, d.b, d.side, floor)) return v;
  return canFlipAny(v, d, floor) ? flipAny(v, d, floor) : null;
}

/** True when `after` has a door with no free floor on either side that `before` did not have (D7): such an edit is refused. */
export function shutsDoor(before: Variant, after: Variant, swings: (product: string) => boolean, floor?: FloorBoxes): boolean {
  const shut = (v: Variant) => new Set(allDoors(v, swings).flatMap((d) => (d.swings && swingBlocked(v, d.a, d.b, floor) ? [`${d.kind}:${d.id}`] : [])));
  const was = shut(before);
  return [...shut(after)].some((id) => !was.has(id));
}

/** Flip the swing side of a door, when the other side is free (D7). */
export function flipSwing(v: Variant, openingId: string, floor?: FloorBoxes): Variant {
  return withOpenings(
    v,
    openingsOf(v).map((o) => {
      const w = v.walls.find((x) => x.id === o.wallId);
      if (o.id !== openingId || !w || !canFlipDoor(v, w, o, floor)) return o;
      const cur = doorSwing(v.stand, w, o);
      return { ...o, swing: cur === 1 ? -1 : 1 };
    }),
  );
}

/**
 * The swing side and hinge end a pointer at q gives the door in module `module` of wall w: the shared aim of a door
 * (domain/doorPose.ts aimAt) along the module. Null close to the wall: a plain click keeps the defaults. On the stand's
 * edge the door always swings into the stand, so only the hinge follows the pointer there.
 */
export function doorAim(stand: Stand, w: Wall, module: number, q: { x: number; y: number }): { swing: 1 | -1; hinge: 1 | -1 } | null {
  const [a, b] = moduleEnds(w, module);
  const aim = aimAt(a, b, q);
  if (!aim) return null;
  return { swing: isPerimeterWall(stand, w) ? defaultSwing(stand, w) : aim.side, hinge: aim.hinge };
}

/**
 * Put a door or curtain on module a–b (setOpening on a wall, drawOpening on an empty edge) and, for a door, turn it
 * the way the pointer at q says (doorAim). Defaults are not stored: hinge only when −1, swing only when it is −1 or
 * differs from the side an omitted swing reads as. On the stand's edge the swing is left as setOpening stored it.
 * `ral`: the door pen's leaf colour (the wall tool's Farge, Bjørn 14.11.2026), also over a door already there;
 * omitted, a new door follows the stand's colour. `fabric`: the curtain pen's colour, the same way. `floor`: what
 * else may close a side (D7).
 */
export function placeOpening(
  v: Variant,
  a: Point,
  b: Point,
  product: string,
  door: boolean,
  q: { x: number; y: number } | null,
  look: { ral?: string; fabric?: string; floor?: FloorBoxes } = {},
): Variant {
  const aimed = aimOpening(v, a, b, product, door, q);
  // A door whose side has no free floor swings the other way, or is not put there (D7)
  const placed = door ? clearSwing(aimed, moduleKey(a, b), look.floor) : aimed;
  if (!placed) return v;
  const o = builtModules(placed).find((m) => m.key === moduleKey(a, b))?.opening;
  if (!o) return placed;
  if (door) return look.ral ? setDoorRal(placed, o.id, look.ral) : placed;
  return look.fabric ? setCurtainFabric(placed, o.id, look.fabric) : placed;
}

/** The door in module `key` turned to a side with free floor (D7): as it is, flipped, or null when neither side is. */
export function clearSwing(v: Variant, key: string, floor?: FloorBoxes): Variant | null {
  const o = builtModules(v).find((m) => m.key === key)?.opening;
  const w = o && v.walls.find((x) => x.id === o.wallId);
  if (!o || !w) return v;
  const [a, b] = moduleEnds(w, o.module);
  return clearAny(v, { kind: 'flex', id: o.id, a, b, side: doorSwing(v.stand, w, o), swings: true }, floor);
}

function aimOpening(v: Variant, a: Point, b: Point, product: string, door: boolean, q: { x: number; y: number } | null): Variant {
  const key = moduleKey(a, b);
  const onWall = builtModules(v).some((m) => m.key === key);
  // On a wall but off its modules (D8): the opening goes in there, the wall laid out round it
  const next = onWall ? setOpening(v, key, product) : wallUnder(v, a, b) ? insertOpening(v, a, b, product) : drawOpening(v, a, b, product);
  if (!door || !q) return next;
  const mod = builtModules(next).find((m) => m.key === key && m.opening);
  const w = mod && next.walls.find((x) => x.id === mod.wallId);
  const aim = mod && w ? doorAim(next.stand, w, mod.index, q) : null;
  if (!mod || !w || !aim) return next;
  const o = mod.opening!;
  const { swing: _s, hinge: _h, ...rest } = o;
  const keepSwing = isPerimeterWall(next.stand, w) ? o.swing : aim.swing === -1 || aim.swing !== defaultSwing(next.stand, w) ? aim.swing : undefined;
  const turned: Opening = { ...rest, ...(keepSwing === undefined ? {} : { swing: keepSwing }), ...(aim.hinge === -1 ? { hinge: -1 as const } : {}) };
  return withOpenings(
    next,
    openingsOf(next).map((x) => (x.id === o.id ? turned : x)),
  );
}

/**
 * Heights in an opening module, m from the floor (Byggeregel D2): the leaf stands 20 mm over the end of the post (on its
 * foot), and the header starts 10 mm over the leaf. The plan's wall drawing and the 3D view both draw from these.
 */
export function doorLevels(r: Rules) {
  const d = RECIPES.door;
  const leaf = r.wall.feet + d.floorGap / 1000;
  return { leaf, top: leaf + d.leaf / 1000, header: r.wall.feet + openingSection(standardPost(), false).rails[0].y0 / 1000 };
}

/** A window in an opening module, m: `w` wide centred on the module, from `y0` to `y1` above the floor. */
export interface DoorWindow {
  w: number;
  y0: number;
  y1: number;
}

/**
 * Where the plates of a door show (lysåpning), Byggeregler D2, D5: the header plate between its top rail 92 and
 * bottom rail 91, and the leaf plate inside its 292 frame (80 seen from the front). A print over the door shows only
 * there; the frame and rails hide their strip of the picture, as the posts do between wall plates.
 */
export function doorWindows(r: Rules): { header: DoorWindow; leaf: DoorWindow; frame: number } {
  const lv = doorLevels(r);
  const frame = railHeight(RECIPES.door.frame) / 1000;
  // The header's plate shows between its rails: the section's felt (foga/section.ts), a whole module wide
  const felt = openingSection(standardPost(), false).felts[0];
  return {
    header: { w: wallSpan(Math.round(r.wall.span.max * 1000)) / 1000, y0: r.wall.feet + felt.y0 / 1000, y1: r.wall.feet + felt.y1 / 1000 },
    leaf: { w: r.door.swing - 2 * frame, y0: lv.leaf + frame, y1: lv.top - frame },
    frame,
  };
}
