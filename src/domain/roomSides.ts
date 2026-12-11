// Byggeregler R4, R5, R7, R8, X22 (Bjørn 11.12.2026: one grip engine for rooms of every profile): sides of a room
// moved, and the room moved. A room is only read from where its walls and its door stand (areas.ts), so a side is
// moved by moving what stands on it: every point of a system wall, a textile wall or a door on the side goes across
// with it. A wall along the side and the door in it move whole; a wall that ends on the side (a corner, or a T from
// outside, M3) grows or shrinks; a door on another side keeps its place (R5). A side that is a stand wall, or a wall
// another room has too, stays where it stands: dragged, a wall of the room's door's profile is drawn where it went (a
// system wall for a Flex door, a free-standing textile wall for a textile door), and a side dragged back onto a wall's
// line goes again. The room moved whole (R4) is the same, one axis at a time: its doors go along, a side on a wall
// running on past its corners stays (the room slides along it, splitting it in a T where its walls meet it), and what
// was split where the room stood is whole again. Pure, plan m.
import { outlineSide } from './outline';
import { lengthOf as runLen, onStand, r3, samePoint } from './geom';
import { sideAlongX, insideOf, type SideMove } from './areaGrips';
import type { Rules } from '../rules/rules';
import type { Door, FreeTextile, Point, TextileDoor, Variant, Wall } from './types';
import { freeTextiles, mountedOn, wallTextiles, withOnFeet, withOnWall } from './textile/mounts';
import { blocked, runLength } from './textile/free';
import { cornerJamb } from './textile/posts';
import { builtModules, isStandWall } from './walls';
import { pointAlong } from './grid';
import { splitFramesAtTees } from './textile/tees';
import { replaceWalls } from './replaceWalls';
import { nextId } from './ids';
import { roomById, roomProfile, rooms, type RoomAt } from './areas';

const EPS = 1e-6;
/** How near a point must lie to a side to stand on it, m. */
const ON = 1e-4;
/** The grid system walls stand on (R7), m. */
const GRID = 0.25;

type Seg = [Point, Point];

/** Is p on segment a–b, ends included (axis-aligned)? */
function onSeg([a, b]: Seg, p: Point): boolean {
  const [x0, x1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])];
  const [y0, y1] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])];
  return p[0] >= x0 - ON && p[0] <= x1 + ON && p[1] >= y0 - ON && p[1] <= y1 + ON && (Math.abs(a[0] - b[0]) < EPS ? Math.abs(p[0] - a[0]) < ON : Math.abs(p[1] - a[1]) < ON);
}

/** The stretches of s the segments lying along it cover, as intervals along it, merged. */
function cover(s: Seg, segs: Seg[]): [number, number][] {
  const along = sideAlongX(s) ? 0 : 1;
  const across = 1 - along;
  const iv = segs
    .filter(([a, b]) => Math.abs(a[across] - s[0][across]) < ON && Math.abs(b[across] - s[0][across]) < ON)
    .map(([a, b]) => [Math.min(a[along], b[along]), Math.max(a[along], b[along])] as [number, number])
    .sort((x, y) => x[0] - y[0]);
  const out: [number, number][] = [];
  for (const [a, b] of iv) {
    const last = out[out.length - 1];
    if (last && a <= last[1] + ON) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

/** How much of side s the segments lying along it cover, m. */
function covered(s: Seg, segs: Seg[]): number {
  const along = sideAlongX(s) ? 0 : 1;
  const [lo, hi] = [Math.min(s[0][along], s[1][along]), Math.max(s[0][along], s[1][along])];
  return cover(s, segs).reduce((sum, [a, b]) => sum + Math.max(0, Math.min(b, hi) - Math.max(a, lo)), 0);
}

/** The straight wall a side is part of: the side, and on along its line as far as what stands in line with it reaches
 *  (a wall running on past the room's corner moves whole, and what ends on it goes along). */
function wholeLine(s: Seg, segs: Seg[]): Seg {
  const along = sideAlongX(s) ? 0 : 1;
  let [lo, hi] = [Math.min(s[0][along], s[1][along]), Math.max(s[0][along], s[1][along])];
  for (const [a, b] of cover(s, segs)) {
    if (b < lo - ON || a > hi + ON) continue;
    [lo, hi] = [Math.min(lo, a), Math.max(hi, b)];
  }
  const c = s[0][1 - along];
  const at = (t: number): Point => (along === 0 ? [t, c] : [c, t]);
  return [at(lo), at(hi)];
}

/** Same direction (not turned round by the move) and along an axis. */
const kept = (a: Seg, b: Seg) =>
  (Math.abs(b[0][0] - b[1][0]) < EPS || Math.abs(b[0][1] - b[1][1]) < EPS) && (a[1][0] - a[0][0]) * (b[1][0] - b[0][0]) + (a[1][1] - a[0][1]) * (b[1][1] - b[0][1]) > 0;

/** Do the two segments lie on one line (axis-aligned)? */
const inLine = ([a, b]: Seg, [c, d]: Seg) =>
  Math.abs(a[0] - b[0]) < EPS ? [c, d].every((p) => Math.abs(p[0] - a[0]) < EPS) : [c, d].every((p) => Math.abs(p[1] - a[1]) < EPS);
const lengthOf = ([from, to]: Seg) => runLen({ from, to });
const onGrid = (p: Point) => p.every((x) => Math.abs(x / GRID - Math.round(x / GRID)) < 1e-6);

/** The foot of p on side s when p stands on it or within `reach` across it, inside its ends. */
function near(s: Seg, p: Point, reach: number): Point | null {
  const along = sideAlongX(s) ? 0 : 1;
  const across = 1 - along;
  const [lo, hi] = [Math.min(s[0][along], s[1][along]), Math.max(s[0][along], s[1][along])];
  if (p[along] < lo - ON || p[along] > hi + ON || Math.abs(p[across] - s[0][across]) > reach) return null;
  return along === 0 ? [p[0], s[0][1]] : [s[0][0], p[1]];
}

/** Does another room have a stretch of side s on its rim? */
function sharedWith(others: RoomAt[], s: Seg): boolean {
  return others.some((o) => o.area.outline.some((_, i) => covered(s, [outlineSide(o.area.outline, i) as Seg]) > ON));
}

/** Segment s with the stretches `by` covers along it taken out. */
function minus(s: Seg, by: Seg[]): Seg[] {
  const along = sideAlongX(s) ? 0 : 1;
  const flip = s[0][along] > s[1][along];
  const [lo, hi] = [Math.min(s[0][along], s[1][along]), Math.max(s[0][along], s[1][along])];
  const c = s[0][1 - along];
  const at = (t: number): Point => (along === 0 ? [t, c] : [c, t]);
  const out: Seg[] = [];
  let from = lo;
  for (const [a, b] of cover(s, by)) {
    if (b <= from + ON || a >= hi - ON) continue;
    if (a > from + ON) out.push([at(from), at(a)]);
    from = Math.max(from, b);
  }
  if (hi > from + ON) out.push([at(from), at(hi)]);
  return out.map(([a, b]) => (flip ? [b, a] : [a, b]));
}

/** One side moved: `shift` across it. */
interface Move {
  s: Seg;
  shift: Point;
}

/**
 * Byggeregel R8: the room `id` with its sides moved (by their number in its outline before), what stands on them going
 * along. Null when it cannot be so: a side partly a wall that stays and partly one that moves, a wall turned, shorter
 * than its least or off the 250 grid (a system wall, R7), one that would stand where something is (F1) or off the
 * stand, a door that would change or be left with no wall, or no room after (the area opened or another way round),
 * or another room lost.
 */
export function moveRoomSides(v: Variant, rules: Rules, id: string, moves: readonly SideMove[]): Variant | null {
  const at = roomById(v, id);
  if (!at || !moves.length) return null;
  return shiftSides(
    v,
    rules,
    at,
    moves.map((m) => {
      const s = outlineSide(at.area.outline, m.side) as Seg;
      return { s, shift: (sideAlongX(s) ? [0, m.k] : [m.k, 0]) as Point };
    }),
  );
}

/**
 * Byggeregel R4: the room moved dx, dy m, the furniture standing in it along. Every side goes: a wall along a side moves,
 * a wall ending on one grows or shrinks; a stand wall or a wall another room has stays, and the room draws its own where
 * it went (Bjørn 11.12.2026). Null when it cannot be so (moveRoomSides).
 */
export function moveRoom(v: Variant, rules: Rules, id: string, dx: number, dy: number): Variant | null {
  const at = roomById(v, id);
  if (!at || (!dx && !dy)) return null;
  const sides = (r: RoomAt, x: boolean) => r.area.outline.map((_, i) => outlineSide(r.area.outline, i) as Seg).filter((s) => sideAlongX(s) !== x);
  let next: Variant | null = v;
  if (dx) next = shiftSides(next, rules, at, sides(at, true).map((s) => ({ s, shift: [dx, 0] as Point })), true);
  const mid = next && roomById(next, id);
  if (dy) next = next && mid ? shiftSides(next, rules, mid, sides(mid, false).map((s) => ({ s, shift: [0, dy] as Point })), true) : null;
  if (!next) return null;
  const objects = v.objects.map((o) => (insideOf(at.area.outline, o.x, o.y) ? { ...o, x: r3(o.x + dx), y: r3(o.y + dy) } : o));
  return { ...next, objects };
}

/** `whole`: the room moved whole (moveRoom), in one pass along one axis: its doors on the other sides go along, and a
 *  side on a wall running on past its corners stays, the room drawing its own (Bjørn 11.12.2026: the room slides along a
 *  long wall, splitting it where its walls meet it). */
function shiftSides(v: Variant, rules: Rules, at: RoomAt, moves: Move[], whole = false): Variant | null {
  const id = at.room.id;
  const others = rooms(v).filter((x) => x.room.id !== id);
  const runs = freeTextiles(v);
  const tdoors = v.textileDoors ?? [];
  const inner = v.walls.filter((w) => !isStandWall(w));
  const movable: Seg[] = [...runs.map((t): Seg => [t.from, t.to]), ...tdoors.map((d): Seg => [d.from, d.to]), ...inner.map((w): Seg => [w.from, w.to])];
  const sides: { s: Seg; line: Seg; shift: Point; wall: boolean }[] = [];
  for (const { s, shift } of moves) {
    const len = lengthOf(s);
    const own = covered(s, movable);
    // All its own: it moves with what stands on it. None, or another room's too: it stays, and is drawn anew. Both: null
    const line = wholeLine(s, movable);
    if (own < 1e-3 || sharedWith(others, s) || (whole && lengthOf(line) > len + 1e-3)) sides.push({ s, line: s, shift, wall: true });
    else if (own >= len - 1e-3) sides.push({ s, line, shift, wall: false });
    else return null;
  }
  // Moved whole: the doors on the room's other sides go along, and the walls ending at their jambs with them
  const pass = moves[0].shift;
  const onMoved = (d: { from: Point; to: Point }) => sides.some((x) => onSeg(x.line, d.from) && onSeg(x.line, d.to));
  const carried = new Set(whole ? at.area.doors.map((d) => d.id) : []);
  const carriedDoors = [...tdoors, ...v.doors].filter((d) => carried.has(d.id) && !onMoved(d));
  // A wall in line with such a door, ending at its jamb
  const atJamb = (p: Point, seg: Seg) =>
    carriedDoors.some((d) => (samePoint(d.from, p) || samePoint(d.to, p)) && inLine([d.from, d.to], seg));
  // An end against a side that stays (on its line, or a frame's or a 194's face up to 40 mm off it, X22) goes out to
  // the new side's line; only what is the room's own (along its rim), never the wall that stays nor what ends on it
  // from outside (another room's wall at a shared side)
  const reach = 2 * cornerJamb() + EPS;
  const rim = at.area.outline.map((_, i) => outlineSide(at.area.outline, i) as Seg);
  const to = (p: Point, seg: Seg): Point => {
    let [x, y] = p;
    const own = rim.some((r) => covered(r, [seg]) > ON);
    if (own && atJamb(p, seg) && !sides.some((x) => !x.wall && onSeg(x.line, p))) return [r3(x + pass[0]), r3(y + pass[1])];
    for (const { s, line, shift, wall } of sides) {
      if (!wall && onSeg(line, p)) {
        x += shift[0];
        y += shift[1];
      } else if (wall && own && !(onSeg(s, seg[0]) && onSeg(s, seg[1]))) {
        const f = near(s, p, reach);
        if (f) [x, y] = [f[0] + shift[0] + (x - p[0]), f[1] + shift[1] + (y - p[1])];
      }
    }
    return [r3(x), r3(y)];
  };
  // Textile walls
  const moved: FreeTextile[] = [];
  for (const t of runs) {
    const n: FreeTextile = { ...t, from: to(t.from, [t.from, t.to]), to: to(t.to, [t.from, t.to]) };
    if (samePoint(n.from, t.from) && samePoint(n.to, t.to)) {
      moved.push(t);
      continue;
    }
    if (!kept([t.from, t.to], [n.from, n.to]) || runLength(n) < rules.textile.minLength - EPS || !onStand(v.stand, n.from, n.to)) return null;
    moved.push(n);
  }
  // System walls: on the grid, as long as their least
  const shifted = new Map<string, Point>();
  const changed = new Set<string>();
  let walls: Wall[] = [];
  for (const w of v.walls) {
    if (isStandWall(w)) {
      walls.push(w);
      continue;
    }
    const n: Wall = { ...w, from: to(w.from, [w.from, w.to]), to: to(w.to, [w.from, w.to]) };
    if (samePoint(n.from, w.from) && samePoint(n.to, w.to)) {
      walls.push(w);
      continue;
    }
    if (!kept([w.from, w.to], [n.from, n.to]) || lengthOf([n.from, n.to]) < rules.wall.span.min - EPS || !onGrid(n.from) || !onGrid(n.to) || !onStand(v.stand, n.from, n.to)) return null;
    const d: Point = [n.from[0] - w.from[0], n.from[1] - w.from[1]];
    changed.add(w.id);
    if (Math.abs(n.to[0] - w.to[0] - d[0]) < EPS && Math.abs(n.to[1] - w.to[1] - d[1]) < EPS) shifted.set(w.id, d);
    walls.push(n);
  }
  // A door goes whole with a side it stands along or the system wall it stands in moved whole, else it stays where it is
  // (R5): never wider or narrower
  const along = <D extends { from: Point; to: Point }>(d: D): D => {
    const m = sides.find((x) => !x.wall && onSeg(x.line, d.from) && onSeg(x.line, d.to));
    const w = m ? undefined : v.walls.find((x) => shifted.has(x.id) && onSeg([x.from, x.to], d.from) && onSeg([x.from, x.to], d.to));
    const by = m ? m.shift : w ? shifted.get(w.id) : 'id' in d && carried.has(d.id as string) ? pass : undefined;
    return by ? { ...d, from: [r3(d.from[0] + by[0]), r3(d.from[1] + by[1])], to: [r3(d.to[0] + by[0]), r3(d.to[1] + by[1])] } : d;
  };
  const nextTd = tdoors.map((d): TextileDoor => along(d));
  const nextDoors = v.doors.map((d): Door => along(d));
  // A side that stays drawn anew where it went, as the room's door's profile
  const drawn = drawnSides(v, at, sides.filter((x) => x.wall));
  if (!drawn) return null;
  moved.push(...drawn.textiles);
  walls.push(...drawn.walls);
  // A side dragged onto the line of a wall that stays goes: that wall is the side again (R1)
  const still: Seg[] = builtModules(v)
    .filter((m) => !changed.has(m.wallId))
    .map((m): Seg => [m.a, m.b]);
  const onWall = sides
    .filter((x) => !x.wall)
    .map(({ s, shift }): Seg => [
      [s[0][0] + shift[0], s[0][1] + shift[1]],
      [s[1][0] + shift[0], s[1][1] + shift[1]],
    ])
    .filter((s) => covered(s, still) >= lengthOf(s) - 1e-3);
  if (onWall.some((s) => [...nextTd, ...nextDoors].some((d) => onSeg(s, d.from) && onSeg(s, d.to)))) return null;
  let stays = moved.filter((t) => !onWall.some((s) => onSeg(s, t.from) && onSeg(s, t.to)));
  // Where the room's corner left a wall it was split on in a T, the wall is one again (Bjørn 11.12.2026)
  if (whole) {
    const taken = (p: Point) =>
      [...nextTd, ...nextDoors].some((d) => samePoint(d.from, p) || samePoint(d.to, p)) || walls.some((w) => onSeg([w.from, w.to], p));
    for (const p of at.area.outline) if (!taken(p)) stays = joinInLine(stays, p);
  }
  if (onWall.length) {
    const ids = walls.map((w) => w.id);
    walls = walls.flatMap((w) => {
      if (!changed.has(w.id)) return [w];
      const parts = minus([w.from, w.to], onWall);
      if (parts.length === 1 && samePoint(parts[0][0], w.from) && samePoint(parts[0][1], w.to)) return [w];
      shifted.delete(w.id);
      return parts.map(([from, end], i) => {
        const pid = i ? nextId(ids, 'w') : w.id;
        if (i) ids.push(pid);
        return { ...w, id: pid, from, to: end };
      });
    });
  }
  // A system wall moved whole takes its frames along (X13) and keeps its plates' decor, foils and shelves (as slideWall)
  const pre: Variant = {
    ...v,
    walls: v.walls.map((w) => {
      const d = shifted.get(w.id);
      return d ? { ...w, from: [r3(w.from[0] + d[0]), r3(w.from[1] + d[1])] as Point, to: [r3(w.to[0] + d[0]), r3(w.to[1] + d[1])] as Point } : w;
    }),
    textiles: v.textiles.map((t) => {
      const d = shifted.get(mountedOn(v, t.id)?.wall.id ?? '');
      return d ? { ...t, from: [r3(t.from[0] + d[0]), r3(t.from[1] + d[1])] as Point, to: [r3(t.to[0] + d[0]), r3(t.to[1] + d[1])] as Point } : t;
    }),
    doors: nextDoors,
    ...(v.textileDoors ? { textileDoors: nextTd } : {}),
  };
  let next = replaceWalls(withOnFeet(pre, stays), walls);
  // A frame on a wall split where the room's corner stood is one frame again when nothing meets it there any more
  if (whole) next = joinFramesAt(next, at.area.outline);
  // A frame on a wall that a wall or door of the room now meets in a T is split there, a 194 for the door to hang on
  // (X23), as the settle does after every edit: the door is only built once it is
  next = splitFramesAtTees(next, rules);
  // Every door still stands in a wall
  if (next.doors.length !== v.doors.length) return null;
  // Only what moved or is new is asked whether it can stand there (F1)
  const was = new Map(runs.map((t) => [t.id, t]));
  const fresh = new Set(stays.filter((t) => t !== was.get(t.id)).map((t) => t.id));
  const all = freeTextiles(next);
  if (all.some((t) => fresh.has(t.id) && blocked(next, rules, t, all.filter((o) => o.id !== t.id)))) return null;
  const after = new Set(rooms(next).map((x) => x.room.id));
  return after.has(id) && others.every((o) => after.has(o.room.id)) ? next : null;
}

/** The sides that stay, drawn anew where they went as the room's door's profile: a free-standing textile wall (the room
 *  on face A as the outline runs, face A none) or a system wall on the grid with the plate most of the room's own walls
 *  have. Null when one would leave the stand or the grid. */
function drawnSides(v: Variant, at: RoomAt, sides: readonly Move[]): { textiles: FreeTextile[]; walls: Wall[] } | null {
  const profile = roomProfile(at);
  const plates = new Map<string, number>();
  for (const w of at.area.walls) {
    const p = !w.stand && v.walls.find((x) => x.id === w.wallId)?.plate;
    if (p) plates.set(p, (plates.get(p) ?? 0) + 1);
  }
  const plate = [...plates].sort((a, b) => b[1] - a[1])[0]?.[0];
  const textileIds = v.textiles.map((t) => t.id);
  const wallIds = v.walls.map((w) => w.id);
  const out: { textiles: FreeTextile[]; walls: Wall[] } = { textiles: [], walls: [] };
  for (const { s, shift } of sides) {
    const from: Point = [r3(s[0][0] + shift[0]), r3(s[0][1] + shift[1])];
    const end: Point = [r3(s[1][0] + shift[0]), r3(s[1][1] + shift[1])];
    if (!onStand(v.stand, from, end)) return null;
    if (profile === 'textile') {
      const id = nextId(textileIds, 'ft');
      textileIds.push(id);
      out.textiles.push({ id, from, to: end, a: { fill: 'none' } });
    } else {
      if (!onGrid(from) || !onGrid(end)) return null;
      const id = nextId(wallIds, 'w');
      wallIds.push(id);
      out.walls.push({ id, from, to: end, ...(plate ? { plate } : {}) });
    }
  }
  return out;
}

/** The two free-standing textile walls in line that end at p, and nothing else there, one again: the first keeping its
 *  id, way and faces, reaching the other's far end. The list as it was when they are not so. */
function joinInLine(list: FreeTextile[], p: Point): FreeTextile[] {
  const at = list.filter((t) => onSeg([t.from, t.to], p));
  if (at.length !== 2) return list;
  const [k, g] = at;
  const ke: 'from' | 'to' | null = samePoint(k.from, p) ? 'from' : samePoint(k.to, p) ? 'to' : null;
  const ge = samePoint(g.from, p) ? 'from' : samePoint(g.to, p) ? 'to' : null;
  if (!ke || !ge) return list;
  const far = ge === 'from' ? 'to' : 'from';
  const dir = (t: FreeTextile, e: 'from' | 'to'): Point => {
    const [a, b] = e === 'to' ? [t.from, t.to] : [t.to, t.from];
    return [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])];
  };
  const [dk, dg] = [dir(k, ke), dir(g, ge)];
  if (dk[0] !== -dg[0] || dk[1] !== -dg[1]) return list;
  type End = 'from' | 'to';
  const flags = (mine: End[] | undefined, theirs: End[] | undefined): End[] => [...(mine ?? []).filter((e) => e !== ke), ...(theirs?.includes(far) ? [ke] : [])];
  const posts = flags(k.posts, g.posts);
  const loose = flags(k.loose, g.loose);
  const { posts: _p, loose: _l, ...base } = k;
  const joined: FreeTextile = { ...base, [ke]: g[far], ...(posts.length ? { posts } : {}), ...(loose.length ? { loose } : {}) };
  return list.flatMap((t) => (t === k ? [joined] : t === g ? [] : [t]));
}

/** Two pieces of a frame on the same wall and face that meet at one of the points, nothing else meeting the wall there
 *  (a textile wall's end, a door, a system wall), joined into one frame (as «Koble» undone, X24). */
function joinFramesAt(v: Variant, points: Point[]): Variant {
  let list = wallTextiles(v);
  const free = freeTextiles(v);
  const reach = 2 * cornerJamb() + 1e-3;
  const close = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= reach;
  const busy = (p: Point) =>
    free.some((t) => close(t.from, p) || close(t.to, p)) ||
    (v.textileDoors ?? []).some((d) => close(d.from, p) || close(d.to, p)) ||
    v.doors.some((d) => samePoint(d.from, p) || samePoint(d.to, p)) ||
    v.walls.some((w) => !isStandWall(w) && (close(w.from, p) || close(w.to, p)));
  let changed = false;
  for (const p of points) {
    if (busy(p)) continue;
    for (const lo of list) {
      const w = v.walls.find((x) => x.id === lo.wallId);
      if (!w) continue;
      const end = lo.from + lo.width;
      if (!close(pointAlong(w, end), p)) continue;
      const hi = list.find((x) => x !== lo && x.wallId === lo.wallId && (x.side ?? 0) === (lo.side ?? 0) && Math.abs(x.from - end) < 1e-6);
      if (!hi) continue;
      const whole = { ...lo, width: Math.round((hi.from + hi.width - lo.from) * 1e6) / 1e6 };
      list = list.filter((x) => x !== hi).map((x) => (x === lo ? whole : x));
      changed = true;
      break;
    }
  }
  return changed ? withOnWall(v, list) : v;
}
