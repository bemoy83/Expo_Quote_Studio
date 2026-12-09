// Byggeregel X22: a room of textile walls (Bjørn 6.12.2026). Textile walls you draw round an area with a textile door
// become a room, as system walls do (R3): the area is read from where the walls stand, every time; only that it is a
// room and its name are stored (Variant.textileRooms), found again by its door. A side may also be a system wall (R1),
// a stand wall too. The plan finds the areas as the faces of the walls' lines: textile walls, the door modules between
// their jambs and the system wall modules, split where one ends on another.
import { builtModules } from '../walls';
import { nextId } from '../ids';
import { pointOut, r3 } from '../geom';
import type { FreeTextile, Point, TextileRoom, Variant } from '../types';
import { freeTextiles } from './mounts';
import { cornerJamb, doorBuilt, doorPoints, textileDoors, type DoorAt } from './door';

const EPS = 1e-6;
const key = (p: Point) => `${r3(p[0])},${r3(p[1])}`;

/** The name a textile room has when none is chosen. */
export const TEXTILE_ROOM_LABEL = 'Lager';

/** What a line of the plan is: a textile wall, a door module in one, or a system wall. */
type Source = { kind: 'run'; id: string } | { kind: 'door'; id: string; dir: Point } | { kind: 'wall' };
interface Line {
  a: Point;
  b: Point;
  src: Source;
}

/** A closed area: its outline (corners only, from the back-most then left-most corner, clockwise in the plan), the
 *  textile walls on its sides with the face turned in, and its textile doors with the side the area is on. */
export interface TextileArea {
  outline: Point[];
  runs: { id: string; face: 'a' | 'b' }[];
  doors: { id: string; side: 1 | -1 }[];
  /** A system wall is one of its sides. */
  walls: boolean;
}

/** The ends of a door module: its jambs' drawn points, half a profile out from the opening. */
function doorLine(d: DoorAt): [Point, Point] | null {
  return doorBuilt(d) ? doorPoints(d) : null;
}

function lines(v: Variant): Line[] {
  const out: Line[] = freeTextiles(v).map((t) => ({ a: t.from, b: t.to, src: { kind: 'run', id: t.id } }));
  for (const d of textileDoors(v)) {
    const l = doorLine(d);
    if (l) out.push({ a: l[0], b: l[1], src: { kind: 'door', id: d.id, dir: d.dir } });
  }
  const walls = builtModules(v);
  for (const m of walls) out.push({ a: m.a, b: m.b, src: { kind: 'wall' } });
  // An end standing against a system wall, a frame's or a 194's face to the wall (Bjørn 8.12.2026: a lager in the
  // corner, its door on a 194 against the back wall), closes on the wall line
  const reach = 2 * cornerJamb() + EPS;
  for (const l of out.filter((x) => x.src.kind !== 'wall')) {
    for (const p of [l.a, l.b]) {
      for (const m of walls) {
        const f = foot(m.a, m.b, p);
        const d = f && Math.hypot(p[0] - f[0], p[1] - f[1]);
        if (f && d && d > 1e-4 && d <= reach) out.push({ a: p, b: f, src: { kind: 'wall' } });
      }
    }
  }
  return out;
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

/** Byggeregel X22: every closed area the lines of the plan make that has a textile wall and a textile door on it. */
export function textileAreas(v: Variant): TextileArea[] {
  const ls = lines(v);
  if (!ls.some((l) => l.src.kind === 'door')) return [];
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
  // The graph: each piece once (a textile wall over a system wall line counts as the textile wall)
  const at = new Map<string, Point>();
  const next = new Map<string, Set<string>>();
  const src = new Map<string, Source>();
  const link = (p: Point, q: Point, s: Source) => {
    const [kp, kq] = [key(p), key(q)];
    if (kp === kq) return;
    at.set(kp, p);
    at.set(kq, q);
    const e = kp < kq ? `${kp}|${kq}` : `${kq}|${kp}`;
    if (!src.has(e) || src.get(e)!.kind === 'wall') src.set(e, s);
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
  // Every face: from each half-edge u → v, turn at v to the neighbour just before u in the ring; a bounded face is
  // walked counter-clockwise (by the numbers; its inside on the left)
  const seen = new Set<string>();
  const out: TextileArea[] = [];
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
      const runs: TextileArea['runs'] = [];
      const doors: TextileArea['doors'] = [];
      let walls = false;
      for (const [x, y] of walk) {
        const s = src.get(x < y ? `${x}|${y}` : `${y}|${x}`)!;
        const p = at.get(x)!;
        const q = at.get(y)!;
        const d: Point = [q[0] - p[0], q[1] - p[1]];
        if (s.kind === 'wall') walls = true;
        else if (s.kind === 'run') {
          const t = freeTextiles(v).find((o) => o.id === s.id)!;
          // The inside is left of u → w: face A of the run when it runs the same way
          const same = d[0] * (t.to[0] - t.from[0]) + d[1] * (t.to[1] - t.from[1]) > 0;
          if (!runs.some((o) => o.id === s.id)) runs.push({ id: s.id, face: same ? 'a' : 'b' });
        } else if (!doors.some((o) => o.id === s.id)) doors.push({ id: s.id, side: d[0] * s.dir[0] + d[1] * s.dir[1] > 0 ? 1 : -1 });
      }
      if (!runs.length || !doors.length) continue;
      out.push({ outline: canonical(pts), runs, doors, walls });
    }
  }
  return out;
}

const angle = (p: Point, q: Point) => Math.atan2(q[1] - p[1], q[0] - p[0]);

/** Shoelace area, positive counter-clockwise by the numbers. */
function area(pts: Point[]): number {
  let a = 0;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    a += p[0] * q[1] - q[0] * p[1];
  });
  return a / 2;
}

/** Corners only, from the back-most then left-most corner, clockwise in the plan (y down), as a room's outline. */
function canonical(pts: Point[]): Point[] {
  const corners = pts.filter((p, i) => {
    const a = pts[(i - 1 + pts.length) % pts.length];
    const b = pts[(i + 1) % pts.length];
    return Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) > EPS;
  });
  // Counter-clockwise by the numbers is clockwise in the plan, where y runs down
  const first = corners.reduce((m, p, i) => (p[1] < corners[m][1] - EPS || (Math.abs(p[1] - corners[m][1]) < EPS && p[0] < corners[m][0]) ? i : m), 0);
  return [...corners.slice(first), ...corners.slice(0, first)];
}

/** A stored textile room as it stands: its area, or none when the walls no longer close it. */
export interface TextileRoomAt {
  room: TextileRoom;
  area: TextileArea;
}

/** Byggeregel X22: the textile rooms of the variant, each where its door and walls close it. */
export function textileRooms(v: Variant): TextileRoomAt[] {
  if (!v.textileRooms?.length) return [];
  const areas = textileAreas(v);
  return v.textileRooms.flatMap((room) => {
    const area = areas.find((a) => a.doors.some((d) => d.id === room.door && d.side === room.side));
    return area ? [{ room, area }] : [];
  });
}

/** The name shown: Lager unless another is chosen. */
export const textileRoomName = (r: Pick<TextileRoom, 'label'>) => r.label ?? TEXTILE_ROOM_LABEL;

const areaKey = (a: TextileArea) => a.outline.map(key).join(' ');

/**
 * Byggeregel X22: the areas `after` closes with textile walls and a textile door that `before` did not, made rooms:
 * stored with their door, and the textile turned in set to none (X20), once (Bjørn 6.12.2026: a lager has no textile
 * inside; it can be put back). Null when there are none.
 */
export function closeTextileRooms(before: Variant, after: Variant): { v: Variant; made: TextileRoom[]; areas: TextileArea[] } | null {
  const had = new Set(textileAreas(before).map(areaKey));
  const taken = new Set(textileRooms(after).map((x) => areaKey(x.area)));
  const fresh = textileAreas(after).filter((a) => !had.has(areaKey(a)) && !taken.has(areaKey(a)));
  if (!fresh.length) return null;
  const ids = [...(after.textileRooms ?? []).map((r) => r.id)];
  const made = fresh.map((a): TextileRoom => {
    const id = nextId(ids, 'tr');
    ids.push(id);
    return { id, door: a.doors[0].id, side: a.doors[0].side };
  });
  const none = new Map<string, Set<'a' | 'b'>>();
  for (const a of fresh) for (const r of a.runs) none.set(r.id, (none.get(r.id) ?? new Set()).add(r.face));
  const textiles = after.textiles.map((t) => {
    const faces = none.get(t.id);
    if (!faces) return t;
    const x = { ...(t as FreeTextile) };
    for (const f of faces) x[f] = { ...x[f], fill: 'none' };
    return x;
  });
  // Its doors too, sections of their own: the face toward the room (side A is left of the door's way)
  const inDoor = new Map<string, Set<'a' | 'b'>>();
  for (const a of fresh) for (const d of a.doors) inDoor.set(d.id, (inDoor.get(d.id) ?? new Set()).add(d.side === 1 ? 'a' : 'b'));
  const doors = after.textileDoors?.map((d) => {
    const faces = inDoor.get(d.id);
    if (!faces) return d;
    const x = { ...d };
    for (const f of faces) x[f] = { ...x[f], fill: 'none' };
    return x;
  });
  return { v: { ...after, textiles, ...(doors ? { textileDoors: doors } : {}), textileRooms: [...(after.textileRooms ?? []), ...made] }, made, areas: fresh };
}

/** Byggeregel X22: the room's name. */
export function nameTextileRoom(v: Variant, id: string, label: string): Variant {
  return { ...v, textileRooms: (v.textileRooms ?? []).map((r) => (r.id === id ? { ...r, label: label === TEXTILE_ROOM_LABEL ? undefined : label } : r)) };
}

/** Byggeregel X22: the room taken away with its textile walls and their doors, as a room of system walls goes with its
 *  walls; system walls on its sides stay. */
export function removeTextileRoom(v: Variant, id: string): Variant {
  const at = textileRooms(v).find((x) => x.room.id === id);
  const rest = (v.textileRooms ?? []).filter((r) => r.id !== id);
  if (!at) return { ...v, ...(rest.length ? { textileRooms: rest } : { textileRooms: undefined }) };
  // A wall shared with another textile room stays for it
  const kept = new Set(textileRooms(v).filter((x) => x.room.id !== id).flatMap((x) => x.area.runs.map((r) => r.id)));
  const gone = new Set(at.area.runs.map((r) => r.id).filter((r) => !kept.has(r)));
  const out: Variant = { ...v, textiles: v.textiles.filter((t) => !gone.has(t.id)) };
  // Its doors, sections of their own, go with it, unless another room has them
  const keptDoors = new Set(textileRooms(v).filter((x) => x.room.id !== id).flatMap((x) => x.area.doors.map((d) => d.id)));
  const goneDoors = new Set(at.area.doors.map((d) => d.id).filter((d) => !keptDoors.has(d)));
  const doors = (v.textileDoors ?? []).filter((d) => !goneDoors.has(d.id));
  if (doors.length) out.textileDoors = doors;
  else delete out.textileDoors;
  if (rest.length) out.textileRooms = rest;
  else delete out.textileRooms;
  return out;
}

/** Is (x, y) inside the outline? Even-odd, for points not on it. */
export function inOutline(outline: readonly Point[], x: number, y: number): boolean {
  let hit = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [xi, yi] = outline[i];
    const [xj, yj] = outline[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** Byggeregel X22: the textile room at (x, y), the smallest when one is inside another. */
export function textileRoomAt(v: Variant, x: number, y: number): TextileRoomAt | undefined {
  const at = textileRooms(v).filter((r) => inOutline(r.area.outline, x, y));
  return at.sort((p, q) => Math.abs(area(p.area.outline)) - Math.abs(area(q.area.outline)))[0];
}
