// Byggeregel R1 (Bjørn 11.12.2026, «messe-LEGO»): the areas walls close. One recognition for every profile: system
// walls (stand walls and drawn walls), textile walls, Flex doors and curtains, textile doors. The plan finds the areas
// as the faces of their lines, split where one ends on or crosses another. An area with a door or a curtain on its rim
// may be a room (rooms.ts); without one it is only walls.
import { builtModules, isStandWall } from './walls';
import { pointOut, r3 } from './geom';
import type { Point, Room, Variant } from './types';
import { insideOf } from './areaGrips';
import { onSpan } from './grid';
import { area, outlineSide } from './outline';
import { freeTextiles } from './textile/mounts';
import { cornerJamb } from './textile/posts';
import { doorBuilt, doorPoints, textileDoors } from './textile/door';

const EPS = 1e-6;
const key = (p: Point) => `${r3(p[0])},${r3(p[1])}`;

/** What a door is: a Flex door or curtain, standing in a system wall, or a textile door between two points (X21). */
export type DoorProfile = 'flex' | 'textile';

/** What a line of the plan is: a textile wall, a door, or a stretch of system wall (a stand wall's or a drawn one's). */
type Source =
  | { kind: 'run'; id: string }
  | { kind: 'door'; id: string; dir: Point; profile: DoorProfile }
  | { kind: 'wall'; wallId?: string; stand: boolean };
interface Line {
  a: Point;
  b: Point;
  src: Source;
}

/** A closed area: its outline (corners only, from the back-most then left-most corner, clockwise in the plan), what
 *  stands on its sides: textile walls with the face turned in, doors with the side the area is on, and stretches of
 *  system wall. */
export interface Area {
  outline: Point[];
  runs: { id: string; face: 'a' | 'b' }[];
  doors: { id: string; side: 1 | -1; profile: DoorProfile }[];
  /** Stretches of system wall on its sides, `stand` for a stand wall's. */
  walls: { wallId?: string; a: Point; b: Point; stand: boolean }[];
}

/** The lines of the plan: textile walls, doors and system walls, a wall's modules in a row as one line. */
function lines(v: Variant): Line[] {
  const out: Line[] = freeTextiles(v).map((t) => ({ a: t.from, b: t.to, src: { kind: 'run', id: t.id } }));
  for (const d of textileDoors(v)) {
    if (doorBuilt(d)) {
      const [a, b] = doorPoints(d);
      out.push({ a, b, src: { kind: 'door', id: d.id, dir: d.dir, profile: 'textile' } });
    }
  }
  const stand = new Map(v.walls.map((w) => [w.id, isStandWall(w)]));
  const doors = new Map(v.doors.map((d) => [d.id, d]));
  const walls: Line[] = [];
  for (const m of builtModules(v)) {
    const door = m.opening && doors.get(m.opening.id);
    if (door) {
      const l = Math.hypot(door.to[0] - door.from[0], door.to[1] - door.from[1]) || 1;
      const dir: Point = [(door.to[0] - door.from[0]) / l, (door.to[1] - door.from[1]) / l];
      out.push({ a: m.a, b: m.b, src: { kind: 'door', id: door.id, dir, profile: 'flex' } });
      continue;
    }
    // A wall's modules one after another make one line
    const last = walls[walls.length - 1];
    const src = last?.src;
    if (last && src?.kind === 'wall' && src.wallId === m.wallId && last.b[0] === m.a[0] && last.b[1] === m.a[1]) last.b = m.b;
    else walls.push({ a: m.a, b: m.b, src: { kind: 'wall', wallId: m.wallId, stand: !!stand.get(m.wallId) } });
  }
  // An end standing against a system wall, a frame's or a 194's face to the wall (Bjørn 8.12.2026: a lager in the
  // corner, its door on a 194 against the back wall), closes on the wall line
  const reach = 2 * cornerJamb() + EPS;
  const near: Line[] = [];
  for (const l of out.filter((x) => x.src.kind === 'run' || (x.src.kind === 'door' && x.src.profile === 'textile'))) {
    for (const p of [l.a, l.b]) {
      for (const m of walls) {
        const f = foot(m.a, m.b, p);
        const d = f && Math.hypot(p[0] - f[0], p[1] - f[1]);
        if (f && d && d > 1e-4 && d <= reach) near.push({ a: p, b: f, src: { kind: 'wall', stand: false } });
      }
    }
  }
  return [...out, ...walls, ...near];
}

/** The foot of p on segment a–b, where it falls on it. */
function foot(a: Point, b: Point, p: Point): Point | null {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L2 = dx * dx + dy * dy;
  if (L2 < EPS) return null;
  const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2;
  return t < -1e-4 || t > 1 + 1e-4 ? null : [a[0] + t * dx, a[1] + t * dy];
}

/** Is p on segment a–b, strictly between its ends? */
function inside(a: Point, b: Point, p: Point): boolean {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L2 = dx * dx + dy * dy;
  if (L2 < EPS) return false;
  const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2;
  if (t <= 1e-4 || t >= 1 - 1e-4) return false;
  return Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / Math.sqrt(L2) < 1e-4;
}

/** Where two lines cross, both in their middles (a T is found from the ends). */
function cross(l: Line, m: Line): Point | null {
  const d1: Point = [l.b[0] - l.a[0], l.b[1] - l.a[1]];
  const d2: Point = [m.b[0] - m.a[0], m.b[1] - m.a[1]];
  const den = d1[0] * d2[1] - d1[1] * d2[0];
  if (Math.abs(den) < EPS) return null;
  const t = ((m.a[0] - l.a[0]) * d2[1] - (m.a[1] - l.a[1]) * d2[0]) / den;
  const p: Point = pointOut(l.a, d1, t);
  return inside(l.a, l.b, p) && inside(m.a, m.b, p) ? p : null;
}

/** Which line wins a piece both lie on: a door, then a textile wall, then a system wall (a textile wall over a system
 *  wall's line counts as the textile wall). */
const rank = (s: Source) => (s.kind === 'door' ? 2 : s.kind === 'run' ? 1 : 0);

const memo = new WeakMap<Variant, Area[]>();

/** Byggeregel R1: every closed area the lines of the plan make, with what stands on its sides. Not the stand itself
 *  when its edges are all walls. */
export function areas(v: Variant): Area[] {
  const hit = memo.get(v);
  if (hit) return hit;
  const out = findAreas(v);
  memo.set(v, out);
  return out;
}

function findAreas(v: Variant): Area[] {
  const ls = lines(v);
  // Split every line where another ends or crosses it
  const cuts = ls.map((l) => {
    const pts: Point[] = [l.a, l.b];
    for (const m of ls) {
      if (m === l) continue;
      for (const p of [m.a, m.b]) if (inside(l.a, l.b, p)) pts.push(p);
      const c = cross(l, m);
      if (c) pts.push(c);
    }
    const d: Point = [l.b[0] - l.a[0], l.b[1] - l.a[1]];
    const along = (p: Point) => (p[0] - l.a[0]) * d[0] + (p[1] - l.a[1]) * d[1];
    return [...new Map(pts.map((p) => [key(p), p])).values()].sort((p, q) => along(p) - along(q));
  });
  // The graph: each piece once
  const at = new Map<string, Point>();
  const next = new Map<string, Set<string>>();
  const src = new Map<string, Source>();
  const link = (p: Point, q: Point, s: Source) => {
    const [kp, kq] = [key(p), key(q)];
    if (kp === kq) return;
    at.set(kp, p);
    at.set(kq, q);
    const e = kp < kq ? `${kp}|${kq}` : `${kq}|${kp}`;
    if (!src.has(e) || rank(src.get(e)!) < rank(s)) src.set(e, s);
    if (!next.has(kp)) next.set(kp, new Set());
    if (!next.has(kq)) next.set(kq, new Set());
    next.get(kp)!.add(kq);
    next.get(kq)!.add(kp);
  };
  ls.forEach((l, i) => cuts[i].slice(1).forEach((q, j) => link(cuts[i][j], q, l.src)));
  // Neighbours by angle, counter-clockwise
  const ring = new Map<string, string[]>();
  for (const [k, ns] of next) {
    const p = at.get(k)!;
    ring.set(k, [...ns].sort((x, y) => angle(p, at.get(x)!) - angle(p, at.get(y)!)));
  }
  const runs = new Map(freeTextiles(v).map((t) => [t.id, t]));
  const { width: W, depth: D } = v.stand;
  // Every face: from each half-edge u → v, turn at v to the neighbour just before u in the ring; a bounded face is
  // walked counter-clockwise (by the numbers; its inside on the left)
  const seen = new Set<string>();
  const out: Area[] = [];
  for (const [u0, ns] of next) {
    for (const v0 of ns) {
      if (seen.has(`${u0}>${v0}`)) continue;
      const walk: [string, string][] = [];
      let [u, w] = [u0, v0];
      while (!seen.has(`${u}>${w}`)) {
        seen.add(`${u}>${w}`);
        walk.push([u, w]);
        const r = ring.get(w)!;
        const i = r.indexOf(u);
        const n = r[(i - 1 + r.length) % r.length];
        [u, w] = [w, n];
      }
      const pts = walk.map(([x]) => at.get(x)!);
      if (area(pts) < 0.05) continue;
      // The stand closed all round is not an area in it
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      if (Math.min(...xs) < EPS && Math.min(...ys) < EPS && Math.max(...xs) > W - EPS && Math.max(...ys) > D - EPS) continue;
      const a: Area = { outline: canonical(pts), runs: [], doors: [], walls: [] };
      for (const [x, y] of walk) {
        const s = src.get(x < y ? `${x}|${y}` : `${y}|${x}`)!;
        const p = at.get(x)!;
        const q = at.get(y)!;
        const d: Point = [q[0] - p[0], q[1] - p[1]];
        if (s.kind === 'wall') a.walls.push({ ...(s.wallId ? { wallId: s.wallId } : {}), a: p, b: q, stand: s.stand });
        else if (s.kind === 'run') {
          const t = runs.get(s.id)!;
          // The inside is left of u → w: face A of the run when it runs the same way
          const same = d[0] * (t.to[0] - t.from[0]) + d[1] * (t.to[1] - t.from[1]) > 0;
          if (!a.runs.some((o) => o.id === s.id)) a.runs.push({ id: s.id, face: same ? 'a' : 'b' });
        } else if (!a.doors.some((o) => o.id === s.id)) a.doors.push({ id: s.id, side: d[0] * s.dir[0] + d[1] * s.dir[1] > 0 ? 1 : -1, profile: s.profile });
      }
      out.push(a);
    }
  }
  return out;
}

const angle = (p: Point, q: Point) => Math.atan2(q[1] - p[1], q[0] - p[0]);

/** Corners only, from the back-most then left-most corner, clockwise in the plan (y down). */
function canonical(pts: Point[]): Point[] {
  const corners = pts.filter((p, i) => {
    const a = pts[(i - 1 + pts.length) % pts.length];
    const b = pts[(i + 1) % pts.length];
    return Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) > EPS;
  });
  const first = corners.reduce((m, p, i) => (p[1] < corners[m][1] - EPS || (Math.abs(p[1] - corners[m][1]) < EPS && p[0] < corners[m][0]) ? i : m), 0);
  return [...corners.slice(first), ...corners.slice(0, first)];
}

/** The same area, as two outlines read again compare. */
export const areaKey = (a: Pick<Area, 'outline'>) => a.outline.map(key).join(' ');

/** A stored room as it stands: the area its door and walls close. */
export interface RoomAt {
  room: Room;
  area: Area;
}

/** The areas that may be rooms: closed with a door or a curtain on the rim (R1). */
export const roomAreas = (v: Variant): Area[] => areas(v).filter((a) => a.doors.length > 0);

/** Byggeregel R1: the rooms of the variant, each where its door and walls close it. One whose walls no longer close it
 *  is not there (it comes back when they do). */
export function rooms(v: Variant): RoomAt[] {
  if (!v.rooms.length) return [];
  const all = roomAreas(v);
  return v.rooms.flatMap((room) => {
    const a = all.find((x) => x.doors.some((d) => d.id === room.door && d.side === room.side));
    return a ? [{ room, area: a }] : [];
  });
}

export const roomById = (v: Variant, id: string | undefined): RoomAt | undefined => (id ? rooms(v).find((x) => x.room.id === id) : undefined);

/** The profile a room draws a missing side in: its door's (Bjørn 11.12.2026: a Flex door draws a system wall, a
 *  textile door a textile wall). */
export const roomProfile = (at: RoomAt): DoorProfile => at.area.doors.find((d) => d.id === at.room.door)?.profile ?? 'flex';

/** The room at (x, y), the smallest when one is inside another. */
export function roomAt(v: Variant, x: number, y: number): RoomAt | undefined {
  const at = rooms(v).filter((r) => insideOf(r.area.outline, x, y));
  return at.sort((p, q) => Math.abs(area(p.area.outline)) - Math.abs(area(q.area.outline)))[0];
}

/** True when the stretch a–b lies on the room's rim. */
export const onRim = (at: RoomAt, a: Point, b: Point) =>
  at.area.outline.some((_, i) => {
    const [p, q] = outlineSide(at.area.outline, i);
    return onSpan(p, q, a) && onSpan(p, q, b);
  });



/** The side of the line a → b the room is on: 1 left of it (the left normal, as a door's swing), −1 the other. */
export function roomSideOf(at: RoomAt, a: Point, b: Point): 1 | -1 {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const n: Point = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  const m: Point = [(a[0] + b[0]) / 2 + n[0] * 0.05, (a[1] + b[1]) / 2 + n[1] * 0.05];
  return insideOf(at.area.outline, m[0], m[1]) ? 1 : -1;
}
