// Editing operations on a variant. All pure: they return a new variant and never mutate.
// Byggeregel V7 (docs/byggeregler.md).
import { openingsOf, withOpenings } from './doorList';
import { clipTiles } from './floor/edit';
import { onSpan, pointAlong, runs, moduleCount, moduleEnd, moduleStart, uncoveredRuns, wallModules } from './grid';
import { nextId } from './ids';
import type { Point, Stand, Variant, Wall } from './types';
import { addRoomGaps, clampRooms, roomOf, syncRooms } from './rooms';
import { builtModules, closedSideAt, isStandWall, moduleKeys, standardWalls, standWallKeys, standWallSide } from './walls';
import { ownPlate, uncolourPlates, uncolourUpper } from './plateDecor';
import { replaceWalls } from './replaceWalls';
import { alone, groupOf, moveGroupNear } from './joints';
import { blocked, runLength } from './textile/free';
import { isLow, RULES, type Rules } from '../rules/rules';
import { freeTextiles, mountedOn, standsFree } from './textile/mounts';

/**
 * Draw wall modules from a to b. Edges that already have a wall are left as they are. Drawn on a closed side of the
 * stand type (a gap someone erased), the wall is a stand wall again; anywhere else it is an inner wall.
 */
export function paintWalls(v: Variant, a: Point, b: Point, plate?: string, top?: number, product?: Wall['product']): Variant {
  const ids = v.walls.map((w) => w.id);
  const added: Wall[] = [];
  for (const [from, to] of uncoveredRuns(builtModules(v), a, b)) {
    // A straight stroke lies on one stand side or none
    const first = wallModules({ id: '', from, to })[0];
    const side = closedSideAt(v.stand, first.a, first.b);
    const id = nextId([...ids, ...added.map((w) => w.id)], side ? `side-${side}-` : 'w');
    // Lav vegg and gjerde from their pens (V23, V26): never on a stand side, which is a stand wall
    const fence = product === 'fence' && !side;
    added.push({ id, from, to, ...ownPlate(v, plate), ...(fence ? { product } : top !== undefined && !side && isLow({ top }) ? { top } : {}) });
  }
  return added.length ? { ...v, walls: [...v.walls, ...added] } : v;
}

/**
 * The parts of a wall whose modules pass `keep`. The first part keeps the wall's id, the others get new ids not in `taken`
 * (`side-back-1` for pieces of a stand wall, so they stay stand walls).
 */
export function splitWall(w: Wall, keep: (module: number) => boolean, taken: string[]): Wall[] {
  const ids = [...taken];
  // A piece of a stand wall stays a stand wall
  const prefix = isStandWall(w) ? `side-${standWallSide(w)}-` : 'w';
  return runs(moduleCount(w), keep).map(([i, e], n) => {
    const id = n ? nextId(ids, prefix) : w.id;
    ids.push(id);
    return { ...w, id, from: pointAlong(w, moduleStart(w, i)), to: pointAlong(w, moduleEnd(w, e - 1)) };
  });
}

/**
 * Remove wall modules (by key). Walls are split where a module is taken out. Stand walls are locked: they separate
 * exhibitors sharing the hall and change only with the stand type, so their modules are skipped (also a room side
 * lying on one). An exception agreed with the neighbour stand is not modelled.
 */
export function eraseWalls(v: Variant, keys: Iterable<string>): Variant {
  const locked = standWallKeys(v);
  const gone = new Set([...keys].filter((k) => !locked.has(k)));
  if (!gone.size) return v;
  const ids = v.walls.map((w) => w.id);
  const out: Wall[] = [];
  let changed = false;
  // A module a room side owns becomes an open gap in the room
  const owner = new Map(builtModules(v).map((m) => [m.key, m.wallId]));
  const roomGaps: [string, number[]][] = [];
  for (const w of v.walls) {
    const mods = wallModules(w);
    if (!mods.some((m) => gone.has(m.key))) {
      out.push(w);
      continue;
    }
    if (w.room) {
      roomGaps.push([w.id, mods.flatMap((m, i) => (gone.has(m.key) && owner.get(m.key) === w.id ? [i] : []))]);
      out.push(w);
      continue;
    }
    changed = true;
    out.push(...splitWall(w, (i) => !gone.has(mods[i].key), [...ids, ...out.map((x) => x.id)]));
  }
  let next = changed ? replaceWalls(v, out) : v;
  for (const [id, mods] of roomGaps) next = addRoomGaps(next, id, mods);
  return next;
}

/** Set the plate colour of one wall (a room's wall: the whole room). The default plate clears the override. */
export function setWallPlate(v: Variant, wallId: string, ral: string): Variant {
  const w = v.walls.find((x) => x.id === wallId);
  const room = roomOf(v, w);
  // The whole wall gets one colour: its plates coloured one by one take it too (not a plate another wall owns)
  const walls = new Set((room ? v.walls.filter((x) => x.room?.id === room.id) : w ? [w] : []).map((x) => x.id));
  const keys = builtModules(v).filter((m) => walls.has(m.wallId)).map((m) => m.key);
  // The upper felts of a raised wall too (V20)
  const plain = uncolourUpper(uncolourPlates(v, keys), keys);
  if (room) {
    const rooms = plain.rooms.map((r) => {
      if (r.id !== room.id) return r;
      const { plate: _drop, ...rest } = r;
      return { ...rest, ...ownPlate(v, ral) };
    });
    return syncRooms({ ...plain, rooms });
  }
  return {
    ...plain,
    walls: plain.walls.map((x) => {
      if (x.id !== wallId) return x;
      const { plate: _drop, ...rest } = x;
      return { ...rest, ...ownPlate(v, ral) };
    }),
  };
}

/** Change size or type. Stand walls follow the new type; inner walls that still fit are kept. */
export function setStand(v: Variant, stand: Stand): Variant {
  const fits = (w: Wall) =>
    [w.from, w.to].every(([x, y]) => x >= 0 && y >= 0 && x <= stand.width && y <= stand.depth);
  const perimeter = standardWalls(stand);
  const standKeys = moduleKeys(perimeter);
  const stored = v.walls.filter((w) => !w.room);
  // Inner walls that still fit are kept, also on the edge, minus any part that now lies on a stand wall.
  const taken = [...v.walls.map((w) => w.id), ...perimeter.map((w) => w.id)];
  const inner = stored
    .filter((w) => !isStandWall(w) && fits(w))
    .flatMap((w) => {
      const mods = wallModules(w);
      return splitWall(w, (i) => !standKeys.has(mods[i].key), taken);
    });
  // Rooms are kept inside the new size and regenerate their sides against the new stand walls.
  const resized = clampRooms({ ...v, stand, walls: stored });
  const next = replaceWalls({ ...v, stand }, [...perimeter, ...inner, ...resized.walls.filter((w) => w.room)]);
  const objects = v.objects.map((o) => ({ ...o, x: Math.min(o.x, stand.width), y: Math.min(o.y, stand.depth) }));
  // Drawn takdrager that still fit are kept
  const innerBeams = v.innerBeams?.filter((b) => fits({ id: b.id, from: b.from, to: b.to }));
  return { ...next, rooms: resized.rooms, floor: { ...v.floor, tiles: clipTiles(v.floor.tiles, stand) }, objects, ...(innerBeams ? { innerBeams } : {}) };
}

/** Set the count of a counted item. Zero removes it. */
export function setCounted(v: Variant, product: string, qty: number): Variant {
  const rest = v.counted.filter((c) => c.product !== product);
  return { ...v, counted: qty > 0 ? [...rest, { product, qty }] : rest };
}

/** True when an end of one wall lies on the other (corner, T or end to end). */
function touches(a: Wall, b: Wall): boolean {
  const on = (p: Point, w: Wall) =>
    p[0] >= Math.min(w.from[0], w.to[0]) && p[0] <= Math.max(w.from[0], w.to[0]) && p[1] >= Math.min(w.from[1], w.to[1]) && p[1] <= Math.max(w.from[1], w.to[1]);
  return on(a.from, b) || on(a.to, b) || on(b.from, a) || on(b.to, a);
}

/**
 * Door sections standing in line with wall w, end to end from either of its ends (Bjørn 6.12.2026: what hangs together
 * moves together): walls whose every module holds a door or curtain, as the Dør pen draws one on an empty line.
 */
function doorSections(v: Variant, w: Wall): Wall[] {
  const held = new Map<string, number>();
  for (const o of openingsOf(v)) held.set(o.wallId, (held.get(o.wallId) ?? 0) + 1);
  const isSection = (x: Wall) => !x.room && !isStandWall(x) && held.get(x.id) === moduleCount(x);
  const inLine = (x: Wall) => (x.from[1] === x.to[1]) === (w.from[1] === w.to[1]) && (w.from[1] === w.to[1] ? x.from[1] === w.from[1] : x.from[0] === w.from[0]);
  const ends = (x: Wall) => [x.from, x.to];
  const meet = (a: Wall, b: Wall) => ends(a).some((p) => ends(b).some((q) => p[0] === q[0] && p[1] === q[1]));
  const out: Wall[] = [];
  const reached = [w];
  for (let grew = true; grew; ) {
    grew = false;
    for (const x of v.walls) {
      if (x.id === w.id || out.includes(x) || !isSection(x) || !inLine(x) || !reached.some((r) => meet(r, x))) continue;
      out.push(x);
      reached.push(x);
      grew = true;
    }
  }
  return out;
}

/** Walls the user can drag sideways: inner walls, also on the stand's edge. Not stand walls, not room sides. */
export const canMoveWall = (w: Wall) => !w.room && !isStandWall(w);

/**
 * Move an inner wall sideways by `delta` m (along its normal axis: y for horizontal walls, x for vertical), and `along`
 * m in its own direction: whole metres, or 250 with Shift or «Fin» (Byggeregel V7, V9). Joined to other inner walls
 * that stand free of stand walls and rooms, the whole group moves as one (Byggeregel M2, Bjørn 20.11.2026),
 * snapping onto a part near it (M4); `loose` («Løsne», M5) moves it alone.
 * Joined to a wall that stands still (M3), perpendicular inner walls ending on it (a corner or a T)
 * stretch or shrink with it sideways, so walls drawn around an area resize like a room. It moves along its length only
 * while no other inner wall touches it, so a joint is never pulled apart (Bjørn 1.11.2026: a free-standing wall moves both ways).
 * Its openings, textiles and foils move with it. It may go all the way out to the stand's edge and stays an inner
 * wall there. Refused (returns v) for stand walls, room walls (see rooms.ts), moves outside the stand and moves onto a
 * stand wall.
 */
export function moveWall(v: Variant, wallId: string, delta: number, along = 0, rules: Rules = RULES, loose = false): Variant {
  const w = v.walls.find((x) => x.id === wallId);
  if (!w || (!delta && !along) || !canMoveWall(w)) return v;
  const horizontal = w.from[1] === w.to[1];
  // «Løsne» (M5): alone, as if nothing were joined to it. A group standing free moves as one and snaps onto a part near it (M4).
  const g = loose ? alone({ kind: 'wall', id: wallId }) : groupOf(v, { kind: 'wall', id: wallId });
  if (!g.anchored) return moveGroupNear(v, rules, g, horizontal ? along : delta, horizontal ? delta : along) ?? v;
  return slideWall(v, wallId, delta, along, rules);
}

/**
 * Byggeregel M3: an inner wall moved by itself, `delta` m sideways and `along` m in its own direction, while what is
 * joined to it stays: perpendicular inner walls ending on it (a corner or a T) stretch or shrink with it sideways.
 * Textile walls are never joined to it (M1). Along its length only while no other inner wall touches it. A forankret group moves this way, and so
 * does an arm dragged by a corner grip (M6). Returns v when it cannot.
 */
export function slideWall(v: Variant, wallId: string, delta: number, along = 0, rules: Rules = RULES): Variant {
  const w = v.walls.find((x) => x.id === wallId);
  if (!w || (!delta && !along) || !canMoveWall(w)) return v;
  const horizontal = w.from[1] === w.to[1];
  // Door sections in line with it go with it: they hang together (Bjørn 6.12.2026)
  const unit = [w, ...doorSections(v, w)];
  const ids = new Set(unit.map((x) => x.id));
  if (along && v.walls.some((o) => !ids.has(o.id) && canMoveWall(o) && unit.some((x) => touches(x, o)))) return v;
  const shift = (p: Point): Point => (horizontal ? [p[0], p[1] + delta] : [p[0] + delta, p[1]]);
  const slide = (p: Point): Point => (horizontal ? [p[0] + along, p[1]] : [p[0], p[1] + along]);
  const movedAll: Wall[] = unit.map((x) => ({ ...x, from: slide(shift(x.from)), to: slide(shift(x.to)) }));
  const inside = (p: Point) => p[0] >= 0 && p[1] >= 0 && p[0] <= v.stand.width && p[1] <= v.stand.depth;
  if (!movedAll.every((x) => inside(x.from) && inside(x.to))) return v;
  const locked = standWallKeys(v);
  if (movedAll.some((x) => wallModules(x).some((m) => locked.has(m.key)))) return v;
  const same = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1];
  // A corner or a T: the end stands on the wall
  const onIt = (p: Point) => unit.some((x) => onSpan(x.from, x.to, p));
  const others: Wall[] = [];
  for (const o of v.walls) {
    if (ids.has(o.id)) continue;
    const perpendicular = (o.from[1] === o.to[1]) !== horizontal;
    if (!perpendicular || !canMoveWall(o)) {
      others.push(o);
      continue;
    }
    let from = o.from;
    let to = o.to;
    if (onIt(o.from)) from = shift(o.from);
    if (onIt(o.to)) to = shift(o.to);
    if (same(from, to)) continue;
    others.push({ ...o, from, to });
  }
  // Textile walls up against it only stand there (M1): they stay, and one it would run into stops it (F1)
  const runs = freeTextiles(v);
  const keep = (id: string) => ids.has(id);
  const carried = {
    openings: openingsOf(v).filter((o) => keep(o.wallId)),
    // Frames mounted on it move with it (X13)
    textiles: v.textiles.flatMap((t) => (keep(mountedOn(v, t.id)?.wall.id ?? '') ? [{ ...t, from: slide(shift(t.from)), to: slide(shift(t.to)) }] : [])),
    foils: v.foils.filter((f) => keep(f.wallId)),
    shelves: v.shelves?.filter((f) => keep(f.wallId)),
  };
  const rest = replaceWalls(
    {
      ...v,
      doors: v.doors.filter((d) => !carried.openings.some((o) => o.id === d.id)),
      // Mounted frames not on it stay (X13, K24); the free-standing ones are put back below
      textiles: v.textiles.filter((t) => !standsFree(v, t.id) && !keep(mountedOn(v, t.id)?.wall.id ?? '')),
      foils: v.foils.filter((f) => !keep(f.wallId)),
      ...(v.shelves ? { shelves: v.shelves.filter((f) => !keep(f.wallId)) } : {}),
    },
    [...others, ...movedAll],
  );
  const laid: Variant = {
    ...rest,
    // Moved as a whole, it keeps where its doors split it (Byggeregel D8)
    walls: rest.walls.map((x) => {
      const was = unit.find((u) => u.id === x.id);
      return was?.breaks ? { ...x, breaks: was.breaks } : x;
    }),
    textiles: [...rest.textiles, ...carried.textiles, ...runs],
    foils: [...rest.foils, ...carried.foils],
    ...(v.shelves ? { shelves: [...(rest.shelves ?? []), ...(carried.shelves ?? [])] } : {}),
  };
  const next = withOpenings(laid, [...openingsOf(rest), ...carried.openings]);
  // Plates coloured one by one go with it (plateDecor.ts carryDecor, after the edit). A textile wall it would cross,
  // or one that would get too short, stops it.
  const stands = freeTextiles(next).every(
    (t) => runLength(t) >= rules.textile.minLength - 1e-6 && !blocked(next, rules, t, freeTextiles(next).filter((o) => o.id !== t.id)),
  );
  return stands ? next : v;
}
