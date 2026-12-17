// Byggeregler R4, R5, R7, R8, X22 (Bjørn 11.12.2026: one grip engine for rooms of every profile): sides of a room
// moved, and the room moved. A room is only read from where its walls and its door stand (areas.ts), so a side is
// moved by moving what stands on it: every point of a system wall, a textile wall or a door on the side goes across
// with it. A wall along the side and the door in it move whole; a wall that ends on the side (a corner, or a T from
// outside, M3) grows or shrinks; a door on another side keeps its place (R5). A side that is a stand wall, or a wall
// another room has too, stays where it stands: dragged, a wall of the room's door's profile is drawn where it went (a
// system wall for a Flex door, a free-standing textile wall for a textile door), and a side dragged back onto a wall's
// line goes again. The room moved whole (R4) is the same, one axis at a time: its doors go along, a side on a wall
// running on past its corners stays (the room slides along it, splitting it in a T where its walls meet it), and what
// was split where the room stood is whole again. Bjørn 12.12.2026 (Flex og fabric likt): a side on such a long wall,
// gripped in, comes off it and the wall stays whole; gripped out, the room's own walls on it go along and the wall past
// the corner stays. A long wall never gets shorter, it only grows into open floor. A door that keeps its place on a side
// that went gets a wall beside it (a textile wall from a textile door to the moved corner), and a side that lands on
// the line of any wall that stays, system or textile, is that wall: a textile wall takes it in, keeping its textile.
// Pure, plan m.
import { outlineSide } from './outline';
import { dirOf, dot, EPS, lengthOf as runLen, onStand, r3, samePoint } from './geom';
import { sideAlongX, insideOf, type SideMove } from './areaGrips';
import { cover, covered, inLine, minus, ON, onSeg, wholeLine, type Seg } from './lines';
import type { Rules } from '../rules/rules';
import type { Door, FreeTextile, Point, TextileDoor, Variant, Wall } from './types';
import { freeTextiles, mountedOn, wallTextiles, withOnFeet, withOnWall } from './textile/mounts';
import { blocked, runLength } from './textile/free';
import { cornerJamb } from './textile/posts';
import { builtModules, isStandWall } from './walls';
import { pointAlong } from './grid';
import { splitFramesAtTees, teeOrPost } from './textile/tees';
import { replaceWalls } from './replaceWalls';
import { nextId } from './ids';
import { roomById, roomProfile, rooms, type RoomAt } from './areas';
import type { End, Segment } from './ends';
/** The grid system walls stand on (R7), m. */
const GRID = 0.25;

/** Same direction (not turned round by the move) and along an axis. */
const kept = (a: Seg, b: Seg) =>
  (Math.abs(b[0][0] - b[1][0]) < EPS || Math.abs(b[0][1] - b[1][1]) < EPS) &&
  (a[1][0] - a[0][0]) * (b[1][0] - b[0][0]) + (a[1][1] - a[0][1]) * (b[1][1] - b[0][1]) > 0;

const lengthOf = ([from, to]: Seg) => runLen({ from, to });
const onGrid = (p: Point) => p.every((x) => Math.abs(x / GRID - Math.round(x / GRID)) < EPS);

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
  if (dx)
    next = shiftSides(
      next,
      rules,
      at,
      sides(at, true).map((s) => ({ s, shift: [dx, 0] as Point })),
      true,
    );
  const mid = next && roomById(next, id);
  if (dy)
    next =
      next && mid
        ? shiftSides(
            next,
            rules,
            mid,
            sides(mid, false).map((s) => ({ s, shift: [0, dy] as Point })),
            true,
          )
        : null;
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
  /** Does side s moved by `shift` go out of the room (the room grows)? */
  const outward = (q: Seg, shift: Point) => {
    const m: Point = [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2];
    const l = Math.hypot(shift[0], shift[1]) || 1;
    return !insideOf(at.area.outline, m[0] + (shift[0] / l) * 1e-3, m[1] + (shift[1] / l) * 1e-3);
  };
  for (const { s, shift } of moves) {
    const len = lengthOf(s);
    const own = covered(s, movable);
    // All its own: it moves with what stands on it. None, or another room's too: it stays, and is drawn anew. Both: null
    const line = wholeLine(s, movable);
    // A side on a wall running on past the room's corner (Bjørn 12.12.2026): moved in, it comes off the wall, which stays
    // whole, and the room draws its own; moved out, the room's own frames on it go along and the wall past the corner
    // stays, so nothing is left standing inside the room
    const past = lengthOf(line) > len + 1e-3;
    if (own < 1e-3 || sharedWith(others, s) || (past && !outward(s, shift))) sides.push({ s, line: s, shift, wall: true });
    else if (own >= len - 1e-3) sides.push({ s, line: past ? s : line, shift, wall: false });
    else return null;
  }
  // Moved whole: the doors on the room's other sides go along, and the walls ending at their jambs with them
  const pass = moves[0].shift;
  const onMoved = (d: Segment) => sides.some((x) => onSeg(x.line, d.from) && onSeg(x.line, d.to));
  const carried = new Set(whole ? at.area.doors.map((d) => d.id) : []);
  const carriedDoors = [...tdoors, ...v.doors].filter((d) => carried.has(d.id) && !onMoved(d));
  // A wall in line with such a door, ending at its jamb
  const atJamb = (p: Point, seg: Seg) => carriedDoors.some((d) => (samePoint(d.from, p) || samePoint(d.to, p)) && inLine([d.from, d.to], seg));
  // An end against a side that stays (on its line, or a frame's or a 194's face up to 40 mm off it, X22) goes out to
  // the new side's line; only what is the room's own (along its rim), never the wall that stays nor what ends on it
  // from outside (another room's wall at a shared side)
  const reach = 2 * cornerJamb() + EPS;
  const rim = at.area.outline.map((_, i) => outlineSide(at.area.outline, i) as Seg);
  // What lies along a side that stays, or along a rim side whose wall runs on past the room's corner, is not the room's:
  // it stays where it stands, and only the room's own walls meet it anew (Bjørn 12.12.2026: the long wall stays whole)
  // Such a wall only grows at an end the room's moved corner draws out along it, never shorter: what it leaves outside
  // the room stays standing. The room's own frames on a side moved out go along with it.
  const longRim = rim.filter((r) => lengthOf(wholeLine(r, movable)) > lengthOf(r) + 1e-3);
  const fixed = [...longRim, ...sides.filter((x) => x.wall).map((x) => x.s)].map((f) => wholeLine(f, movable));
  const goesOut = sides.filter((x) => !x.wall).map((x) => x.s);
  const frozen = (seg: Seg) => fixed.some((f) => inLine(f, seg) && covered(f, [seg]) > ON) && !goesOut.some((s) => onSeg(s, seg[0]) && onSeg(s, seg[1]));
  const to = (p: Point, seg: Seg): Point => {
    const q = mapped(p, seg);
    if (!frozen(seg)) return q;
    // Grows: q out along the wall's own line, beyond p
    const [o, e] = samePoint(seg[0], p) ? [seg[1], seg[0]] : [seg[0], seg[1]];
    const grows =
      inLine([o, e], [o, q]) &&
      runLen({ from: o, to: q }) > runLen({ from: o, to: e }) + EPS &&
      dot(dirOf({ from: o, to: e }), dirOf({ from: o, to: q })) > 0 &&
      // into open floor only, not over what stands on in line
      covered(
        [e, q],
        movable.filter((m) => !(samePoint(m[0], seg[0]) && samePoint(m[1], seg[1]))),
      ) < ON;
    return grows ? q : p;
  };
  const mapped = (p: Point, seg: Seg): Point => {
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
    // Shortened to nothing by a side moved up to its far end (the wall beside a door, Bjørn 12.12.2026): it goes
    if (samePoint(n.from, n.to)) continue;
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
    if (samePoint(n.from, n.to)) {
      changed.add(w.id);
      continue;
    }
    if (
      !kept([w.from, w.to], [n.from, n.to]) ||
      lengthOf([n.from, n.to]) < rules.wall.span.min - EPS ||
      !onGrid(n.from) ||
      !onGrid(n.to) ||
      !onStand(v.stand, n.from, n.to)
    )
      return null;
    const d: Point = [n.from[0] - w.from[0], n.from[1] - w.from[1]];
    changed.add(w.id);
    if (Math.abs(n.to[0] - w.to[0] - d[0]) < EPS && Math.abs(n.to[1] - w.to[1] - d[1]) < EPS) shifted.set(w.id, d);
    walls.push(n);
  }
  // A door goes whole with a side it stands along or the system wall it stands in moved whole, else it stays where it is
  // (R5): never wider or narrower
  const along = <D extends Segment>(d: D): D => {
    const m = sides.find((x) => !x.wall && onSeg(x.line, d.from) && onSeg(x.line, d.to));
    const w = m ? undefined : v.walls.find((x) => shifted.has(x.id) && onSeg([x.from, x.to], d.from) && onSeg([x.from, x.to], d.to));
    const by = m ? m.shift : w ? shifted.get(w.id) : 'id' in d && carried.has(d.id as string) ? pass : undefined;
    return by ? { ...d, from: [r3(d.from[0] + by[0]), r3(d.from[1] + by[1])], to: [r3(d.to[0] + by[0]), r3(d.to[1] + by[1])] } : d;
  };
  const nextTd = tdoors.map((d): TextileDoor => along(d));
  const nextDoors = v.doors.map((d): Door => along(d));
  // A side that stays drawn anew where it went, as the room's door's profile
  const drawn = drawnSides(
    v,
    at,
    sides.filter((x) => x.wall),
  );
  if (!drawn) return null;
  moved.push(...drawn.textiles);
  walls.push(...drawn.walls);
  // A textile door that stays where it is (R5) on a side that went: the side reaches past it, a free-standing textile
  // wall filling from the door to the moved corner, in line with it (Bjørn 12.12.2026, as a Flex wall grows round its
  // door)
  for (const d of nextTd) {
    if (tdoors.some((o) => o.id === d.id && (!samePoint(o.from, d.from) || !samePoint(o.to, d.to)))) continue;
    for (const { s, shift } of sides) {
      for (const p of [d.from, d.to]) {
        if (!onSeg(s, p) || inLine(s, [d.from, d.to])) continue;
        const q: Point = [r3(p[0] + shift[0]), r3(p[1] + shift[1])];
        const out = dirOf({ from: p, to: q });
        // Only out from the door: in through it the side would cut the door
        if (dot(out, dirOf({ from: p === d.from ? d.to : d.from, to: p })) <= 0) continue;
        moved.push(fillerRun(v, at, [...v.textiles.map((t) => t.id), ...moved.map((t) => t.id)], p, q));
      }
    }
  }
  // A side dragged onto the line of a wall that stays goes: that wall is the side again (R1), a system wall or a textile
  // wall alike (Bjørn 12.12.2026)
  const stillRuns = moved.filter((t) => runs.includes(t));
  const still: Seg[] = [
    ...builtModules(v)
      .filter((m) => !changed.has(m.wallId))
      .map((m): Seg => [m.a, m.b]),
    ...stillRuns.map((t): Seg => [t.from, t.to]),
  ];
  const onWall = sides
    .filter((x) => !x.wall)
    .map(({ s, shift }): Seg => [
      [s[0][0] + shift[0], s[0][1] + shift[1]],
      [s[1][0] + shift[0], s[1][1] + shift[1]],
    ])
    .filter((s) => covered(s, still) >= lengthOf(s) - 1e-3);
  if (onWall.some((s) => [...nextTd, ...nextDoors].some((d) => onSeg(s, d.from) && onSeg(s, d.to)))) return null;
  let stays = mergeInLine(
    moved.filter((t) => !onWall.some((s) => onSeg(s, t.from) && onSeg(s, t.to))),
    new Set(stillRuns.map((t) => t.id)),
  );
  // Where the room's corner or door left a wall it was split on in a T, the wall is one again (Bjørn 11.12.2026,
  // 12.12.2026: also when only a side is moved, and where a door stood)
  const taken = (p: Point) => [...nextTd, ...nextDoors].some((d) => samePoint(d.from, p) || samePoint(d.to, p)) || walls.some((w) => onSeg([w.from, w.to], p));
  for (const p of [...at.area.outline, ...tdoors.flatMap((d) => [d.from, d.to])]) if (!taken(p)) stays = joinInLine(stays, p);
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
  // Where a moved or new wall, or a door, now meets the middle of a free-standing textile wall, that wall is split in a
  // T, as when it is drawn there (X23)
  const freshRuns = stays.filter((t) => fresh.has(t.id));
  const ends = (t: FreeTextile) => (['from', 'to'] as const).filter((e) => !t.loose?.includes(e)).map((e) => t[e]);
  const meets = [
    ...freshRuns.flatMap(ends),
    ...(next.textileDoors ?? []).flatMap((d) => [d.from, d.to]),
    // and the ends of what stood that a moved wall now runs past
    ...freeTextiles(next)
      .flatMap(ends)
      .filter((p) => freshRuns.some((t) => onSeg([t.from, t.to], p))),
  ];
  for (const p of meets) next = teeOrPost(next, p);
  const all = freeTextiles(next);
  if (
    all.some(
      (t) =>
        fresh.has(t.id) &&
        blocked(
          next,
          rules,
          t,
          all.filter((o) => o.id !== t.id),
        ),
    )
  )
    return null;
  const after = new Set(rooms(next).map((x) => x.room.id));
  return after.has(id) && others.every((o) => after.has(o.room.id)) ? next : null;
}

/** A free-standing textile wall the room draws from p to q, its face toward the room without textile, as a side drawn
 *  anew (drawnSides): the room on face A as its outline runs along that line. */
function fillerRun(v: Variant, at: RoomAt, ids: string[], p: Point, q: Point): FreeTextile {
  const o = at.area.outline;
  const along = o.map((_, i) => outlineSide(o, i) as Seg).find((s) => inLine(s, [p, q]));
  const u = along ? dirOf({ from: along[0], to: along[1] }) : dirOf({ from: p, to: q });
  const forward = dot(u, dirOf({ from: p, to: q })) > 0;
  return { id: nextId([...v.textiles.map((t) => t.id), ...ids], 'ft'), from: forward ? p : q, to: forward ? q : p, a: { fill: 'none' } };
}

/** The room's moved and new free-standing textile walls (not in `still`) that lie in line with a wall that stays,
 *  touching or over it, taken into it: the wall that stays keeps its id, way and faces and reaches over both (Bjørn
 *  12.12.2026: a room's side set against a wall takes the wall, which keeps its textile and colour at its new size); one
 *  it covers whole only goes. */
function mergeInLine(list: FreeTextile[], still: ReadonlySet<string>): FreeTextile[] {
  let out = list;
  for (const m of list.filter((t) => !still.has(t.id))) {
    const ms: Seg = [m.from, m.to];
    const ax = sideAlongX(ms) ? 0 : 1;
    const [lo, hi] = [Math.min(m.from[ax], m.to[ax]), Math.max(m.from[ax], m.to[ax])];
    // In line, touching it or over it
    const touches = (r: FreeTextile) => inLine(ms, [r.from, r.to]) && Math.max(r.from[ax], r.to[ax]) >= lo - ON && Math.min(r.from[ax], r.to[ax]) <= hi + ON;
    const hit = out.filter((r) => still.has(r.id) && touches(r));
    if (!hit.length) continue;
    const [a, b] = cover(ms, [ms, ...hit.map((r): Seg => [r.from, r.to])])[0];
    const keep = hit[0];
    const c = keep.from[1 - ax];
    const at = (t: number): Point => (ax === 0 ? [t, c] : [c, t]);
    const forward = keep.to[ax] >= keep.from[ax];
    const whole: FreeTextile = { ...keep, from: forward ? at(a) : at(b), to: forward ? at(b) : at(a) };
    out = out.flatMap((t) => (t === keep ? [whole] : t === m || hit.includes(t) ? [] : [t]));
  }
  return out;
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
  const ke: End | null = samePoint(k.from, p) ? 'from' : samePoint(k.to, p) ? 'to' : null;
  const ge = samePoint(g.from, p) ? 'from' : samePoint(g.to, p) ? 'to' : null;
  if (!ke || !ge) return list;
  const far = ge === 'from' ? 'to' : 'from';
  const dir = (t: FreeTextile, e: End): Point => {
    const [a, b] = e === 'to' ? [t.from, t.to] : [t.to, t.from];
    return [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])];
  };
  const [dk, dg] = [dir(k, ke), dir(g, ge)];
  if (dk[0] !== -dg[0] || dk[1] !== -dg[1]) return list;
  const flags = (mine: End[] | undefined, theirs: End[] | undefined): End[] => [
    ...(mine ?? []).filter((e) => e !== ke),
    ...(theirs?.includes(far) ? [ke] : []),
  ];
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
      const hi = list.find((x) => x !== lo && x.wallId === lo.wallId && (x.side ?? 0) === (lo.side ?? 0) && Math.abs(x.from - end) < EPS);
      if (!hi) continue;
      const whole = { ...lo, width: Math.round((hi.from + hi.width - lo.from) * 1e6) / 1e6 };
      list = list.filter((x) => x !== hi).map((x) => (x === lo ? whole : x));
      changed = true;
      break;
    }
  }
  return changed ? withOnWall(v, list) : v;
}
