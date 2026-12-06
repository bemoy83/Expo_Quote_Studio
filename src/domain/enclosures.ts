// Frihåndsrom: walls drawn around an area with a door or curtain become a room.
// The stand is split into 250 × 250 cells (R7), so walls off the metre lines close areas too. Two neighbouring cells
// are connected unless a wall module (a door or curtain included) stands between them. Everything reachable from an open edge of the stand is the stand; the rest falls
// apart into closed areas. Detection does not care about shape: any area bounded by one loop (a rectangle, an L,
// a U …) becomes a room with that outline; an area with a hole does not.
// Byggeregler R3, R7 (docs/byggeregler.md).
import { openingsOf, withOpenings } from './doorList';
import { wallDirection, wallModules } from './grid';
import { canMoveWall, splitWall } from './edit';
import { ownPlate } from './plateDecor';
import { replaceWalls } from './replaceWalls';
import { CELL, cellId, cellRim, cellSides, edgesOf, onOutline, outlineOf, outlineSides, type Cell } from './outline';
import { overlapsRoom, roomWalls, syncRooms } from './rooms';
import type { Point, Room, Variant } from './types';
import { type BuiltModule, builtModules, defaultSwing } from './walls';
import { nextId } from './ids';
import { wallTextiles, withOnWall } from './textile/mounts';

export interface Enclosure {
  /** Cells `i,j` (back-left corner, counted in cells), sorted: the same area always has the same key. */
  key: string;
  cells: Cell[];
  /** The outline round the cells (see outline.ts), or null when the area has a hole. */
  outline: Point[] | null;
}

/** Closed areas of the variant: cells that cannot be reached from an open stand edge. */
export function enclosures(v: Variant, mods: BuiltModule[] = builtModules(v)): Enclosure[] {
  const W = Math.round(v.stand.width / CELL);
  const D = Math.round(v.stand.depth / CELL);
  const walled = new Set(mods.flatMap((m) => edgesOf(m.a, m.b)));
  const onStand = ([i, j]: Cell) => i >= 0 && j >= 0 && i < W && j < D;
  const seen = new Set<string>();
  const flood = (start: Cell[]): Cell[] => {
    const area: Cell[] = [];
    const stack = start.filter(([i, j]) => !seen.has(cellId(i, j)));
    for (const [i, j] of stack) seen.add(cellId(i, j));
    while (stack.length) {
      const [i, j] = stack.pop()!;
      area.push([i, j]);
      for (const e of cellSides(i, j)) {
        if (!onStand(e.to) || walled.has(e.key) || seen.has(cellId(...e.to))) continue;
        seen.add(cellId(...e.to));
        stack.push(e.to);
      }
    }
    return area;
  };
  // The stand: every cell behind an open perimeter edge, and what it reaches
  const open: Cell[] = [];
  for (let i = 0; i < W; i++)
    for (let j = 0; j < D; j++) if (cellSides(i, j).some((e) => !onStand(e.to) && !walled.has(e.key))) open.push([i, j]);
  const areas: Cell[][] = [];
  if (open.length) flood(open);
  for (let i = 0; i < W; i++) for (let j = 0; j < D; j++) if (!seen.has(cellId(i, j))) areas.push(flood([[i, j]]));
  // A stand closed all round: its largest area is the stand itself
  if (!open.length && areas.length) {
    const big = areas.reduce((a, b) => (b.length > a.length ? b : a));
    areas.splice(areas.indexOf(big), 1);
  }
  return areas.map((cells) => {
    const sorted = [...cells].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    return { key: sorted.map(([i, j]) => cellId(i, j)).join(' '), cells: sorted, outline: outlineOf(sorted) };
  });
}

/** A drawn wall: an inner wall, not a room side or a stand wall. These are the walls a frihåndsrom takes over. */
const drawn = (v: Variant, wallId: string) => {
  const w = v.walls.find((x) => x.id === wallId);
  return !!w && canMoveWall(w);
};

/** A closed area that may become a room: not in a room, has a door or curtain, and at least one drawn side. */
function qualifies(v: Variant, outline: Point[], mods: BuiltModule[]): boolean {
  if (overlapsRoom(v, outline)) return false;
  const around = mods.filter((m) => onOutline(outline, m.a, m.b));
  return around.some((m) => m.opening) && around.some((m) => drawn(v, m.wallId));
}

/**
 * The outlines an edit just made into a closed area with a way in: the last wall closed it, or the door came last.
 * An area that already was closed and had a door before (a room just turned into plain walls, say) is left alone.
 */
export function newlyClosedRooms(before: Variant, after: Variant): Point[][] {
  const was = builtModules(before);
  const wasOpening = new Set(was.filter((m) => m.opening).flatMap((m) => edgesOf(m.a, m.b)));
  const old = new Set(enclosures(before, was).filter((e) => cellRim(e.cells).some((k) => wasOpening.has(k))).map((e) => e.key));
  const mods = builtModules(after);
  return enclosures(after, mods).flatMap((e) => (e.outline && !old.has(e.key) && qualifies(after, e.outline, mods) ? [e.outline] : []));
}

/**
 * Turn the drawn walls around a closed area into a room. The modules of drawn walls on its rim go to the room;
 * the parts of those walls past the rim stay ordinary walls. Stand walls and other rooms are shared, as for bakrom.
 * Doors keep their place and swing, textiles and foils their place and face. Null when the area no longer qualifies.
 */
export function wallsToRoom(v: Variant, outline: Point[], label = 'Rom'): Variant | null {
  const mods = builtModules(v);
  if (!qualifies(v, outline, mods)) return null;
  // The room's colour: what most of its drawn modules have
  const plates = new Map<string, number>();
  for (const m of mods) if (onOutline(outline, m.a, m.b) && drawn(v, m.wallId)) plates.set(m.plate, (plates.get(m.plate) ?? 0) + 1);
  const plate = [...plates].sort((a, b) => b[1] - a[1])[0]?.[0];
  const room: Room = { id: nextId(v.rooms.map((r) => r.id), 'rom'), outline, label, ...ownPlate(v, plate) };

  // Make door swing explicit first, so doors keep their world side on the room's walls (replaceWalls does the
  // same for textile and foil faces)
  const fixed: Variant = {
    ...v,
  };
  Object.assign(fixed, withOpenings(fixed, openingsOf(v).map((o) => {
    const w = v.walls.find((x) => x.id === o.wallId);
    return o.swing || !w ? o : { ...o, swing: defaultSwing(v.stand, w) };
  })));
  // Cut the rim out of the drawn walls
  const ids = v.walls.map((w) => w.id);
  const pieces = v.walls.flatMap((w) => {
    if (!drawn(v, w.id)) return [w];
    const mods = wallModules(w);
    const parts = splitWall(w, (t) => !onOutline(outline, mods[t].a, mods[t].b), ids);
    ids.push(...parts.map((x) => x.id));
    return parts;
  });
  const stored = pieces.filter((w) => !w.room);
  const rooms = [...v.rooms, room];
  const next = replaceWalls({ ...clipTextiles(fixed, outline), rooms }, [...stored, ...rooms.flatMap(roomWalls)]);
  return syncRooms(next);
}

/** A textile running past one of the room's corners is cut to the longer of its parts, so it lands on one wall. The
 *  free-standing ones stand on their own foot plates and stay as they are. */
function clipTextiles(v: Variant, outline: Point[]): Variant {
  const textiles = wallTextiles(v).map((t) => {
    const w = v.walls.find((x) => x.id === t.wallId);
    if (!w) return t;
    const [dx, dy] = wallDirection(w);
    const horizontal = dy === 0;
    const line = horizontal ? w.from[1] : w.from[0];
    const o = horizontal ? w.from[0] : w.from[1];
    const s = horizontal ? dx : dy;
    const [t0, t1] = [t.from, t.from + t.width];
    // The room sides on the wall's line, as spans of offsets from `from`; the one holding most of the frame
    const spans = outlineSides(outline)
      .filter(([a, b]) => (a[1] === b[1]) === horizontal && (horizontal ? a[1] : a[0]) === line)
      .map(([a, b]): [number, number] => {
        const [p, q] = horizontal ? [a[0], b[0]] : [a[1], b[1]];
        return [Math.min((p - o) * s, (q - o) * s), Math.max((p - o) * s, (q - o) * s)];
      });
    const lap = ([a, b]: [number, number]) => Math.min(t1, b) - Math.max(t0, a);
    const span = spans.sort((x, y) => lap(y) - lap(x))[0];
    if (!span) return t;
    const [a, b] = span;
    const inside = lap(span);
    if (inside <= 0 || (t0 >= a && t1 <= b)) return t;
    const before = Math.max(0, Math.min(t1, a) - t0);
    const after = Math.max(0, t1 - Math.max(t0, b));
    if (inside >= before && inside >= after) return { ...t, from: Math.max(t0, a), width: inside };
    return before >= after ? { ...t, width: before } : { ...t, from: b, width: after };
  });
  return withOnWall(v, textiles);
}
