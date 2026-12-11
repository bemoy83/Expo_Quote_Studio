// Byggeregel X22, R8: sides of a room of textile walls moved by its grips (areaGrips.ts; Bjørn 11.12.2026: the same
// grips as a Flex room). A room of textile walls is only read from where its walls stand, so a side is moved by moving
// what stands on it: every point of a textile wall or a textile door on the side goes across with it. A wall along the
// side and the door in it move whole; a wall that ends on the side (a corner, or a T from outside, M3) grows or shrinks;
// a door on another side keeps its place (R5). A side that is a system wall stands where its wall stands; dragged, a
// free-standing textile wall is drawn where it went, and back on the wall's line it goes again. Pure, plan m.
import { outlineSide } from '../outline';
import { onStand, r3 } from '../geom';
import { sideAlongX, type SideMove } from '../areaGrips';
import type { Rules } from '../../rules/rules';
import type { FreeTextile, Point, Variant } from '../types';
import { freeTextiles, withOnFeet } from './mounts';
import { blocked, runLength } from './free';
import { textileRooms } from './rooms';
import { cornerJamb } from './posts';
import { builtModules } from '../walls';
import { nextId } from '../ids';

const EPS = 1e-6;
/** How near a point must lie to a side to stand on it, m. */
const ON = 1e-4;

type Seg = [Point, Point];

/** Is p on segment a–b, ends included (axis-aligned)? */
function onSeg([a, b]: Seg, p: Point): boolean {
  const [x0, x1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])];
  const [y0, y1] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])];
  return p[0] >= x0 - ON && p[0] <= x1 + ON && p[1] >= y0 - ON && p[1] <= y1 + ON && (Math.abs(a[0] - b[0]) < EPS ? Math.abs(p[0] - a[0]) < ON : Math.abs(p[1] - a[1]) < ON);
}

/** How much of side s the stretches a–b lying along it cover, m. */
function covered(s: Seg, stretches: Seg[]): number {
  const along = sideAlongX(s) ? 0 : 1;
  const iv = stretches
    .filter(([a, b]) => onSeg(s, a) && onSeg(s, b))
    .map(([a, b]) => [Math.min(a[along], b[along]), Math.max(a[along], b[along])] as const)
    .sort((x, y) => x[0] - y[0]);
  let sum = 0;
  let end = -Infinity;
  for (const [a, b] of iv) {
    const from = Math.max(a, end);
    if (b > from) sum += b - from;
    end = Math.max(end, b);
  }
  return sum;
}

/** The straight wall a side is part of: the side, and on along its line as far as textile walls and doors in line with
 *  it reach (a wall running on past the room's corner in a T moves whole, and what ends on it goes along). */
function wholeLine(s: Seg, stretches: Seg[]): Seg {
  const along = sideAlongX(s) ? 0 : 1;
  const across = 1 - along;
  let [lo, hi] = [Math.min(s[0][along], s[1][along]), Math.max(s[0][along], s[1][along])];
  const c = s[0][across];
  const inLine = stretches.filter(([a, b]) => Math.abs(a[across] - c) < ON && Math.abs(b[across] - c) < ON);
  for (let grew = true; grew; ) {
    grew = false;
    for (const [a, b] of inLine) {
      const [x, y] = [Math.min(a[along], b[along]), Math.max(a[along], b[along])];
      if (y < lo - ON || x > hi + ON) continue;
      if (x < lo - ON || y > hi + ON) grew = true;
      [lo, hi] = [Math.min(lo, x), Math.max(hi, y)];
    }
  }
  const at = (t: number): Point => (along === 0 ? [t, c] : [c, t]);
  return [at(lo), at(hi)];
}

/** Same direction (not turned round by the move) and along an axis. */
const kept = (a: Seg, b: Seg) =>
  (Math.abs(b[0][0] - b[1][0]) < EPS || Math.abs(b[0][1] - b[1][1]) < EPS) && (a[1][0] - a[0][0]) * (b[1][0] - b[0][0]) + (a[1][1] - a[0][1]) * (b[1][1] - b[0][1]) > 0;

/**
 * Byggeregel X22, R8: the textile room `id` with its sides moved (sides by their number in its outline before), what
 * stands on them going along. A side that is a system wall stays where its wall stands and is drawn anew where it is
 * dragged to, a free-standing textile wall corner to corner (its face toward the room without textile, as the room's
 * own), the walls that ended against the system wall growing out to it (Bjørn 11.12.2026: as a Flex room builds its
 * own side away from a stand wall). A textile side dragged onto a system wall's line goes, and the room closes against
 * the wall again (R1). Null when it cannot be so: a side partly textile and partly system wall, a wall turned or
 * shorter than its least, one that would stand where something is (F1) or off the stand, a door that would change, or
 * no room after (the area opened or another way round).
 */
export function moveTextileRoomSides(v: Variant, rules: Rules, id: string, moves: readonly SideMove[]): Variant | null {
  const at = textileRooms(v).find((x) => x.room.id === id);
  if (!at || !moves.length) return null;
  const runs = freeTextiles(v);
  const doors = v.textileDoors ?? [];
  const stretches: Seg[] = [...runs.map((t): Seg => [t.from, t.to]), ...doors.map((d): Seg => [d.from, d.to])];
  const walls = builtModules(v).map((m): Seg => [m.a, m.b]);
  const sides: { s: Seg; line: Seg; shift: Point; wall: boolean }[] = [];
  for (const m of moves) {
    const s = outlineSide(at.area.outline, m.side) as Seg;
    const shift = (sideAlongX(s) ? [0, m.k] : [m.k, 0]) as Point;
    const len = lengthOf(s);
    const textile = covered(s, stretches);
    // All textile: it moves with what stands on it. None: a system wall, drawn anew. Both: it stands
    if (textile >= len - 1e-3) sides.push({ s, line: wholeLine(s, stretches), shift, wall: false });
    else if (textile < 1e-3) sides.push({ s, line: s, shift, wall: true });
    else return null;
  }
  // An end against a system wall side (on its line, or a frame's or a 194's face up to 40 mm off it, X22) goes out to
  // the new side's line
  const reach = 2 * cornerJamb() + EPS;
  const to = (p: Point): Point => {
    let [x, y] = p;
    for (const { s, line, shift, wall } of sides) {
      if (!wall && onSeg(line, p)) {
        x += shift[0];
        y += shift[1];
      } else if (wall) {
        const f = near(s, p, reach);
        if (f) [x, y] = [f[0] + shift[0] + (x - p[0]), f[1] + shift[1] + (y - p[1])];
      }
    }
    return [r3(x), r3(y)];
  };
  const moved: FreeTextile[] = [];
  for (const t of runs) {
    const n: FreeTextile = { ...t, from: to(t.from), to: to(t.to) };
    if (samePoint(n.from, t.from) && samePoint(n.to, t.to)) {
      moved.push(t);
      continue;
    }
    if (!kept([t.from, t.to], [n.from, n.to]) || runLength(n) < rules.textile.minLength - EPS || !onStand(v.stand, n.from, n.to)) return null;
    moved.push(n);
  }
  const nextDoors = doors.map((d) => {
    const n = { ...d, from: to(d.from), to: to(d.to) };
    return samePoint(n.from, d.from) && samePoint(n.to, d.to) ? d : n;
  });
  // A door goes whole or stays: never wider or narrower
  if (nextDoors.some((n, i) => Math.abs(runLength(n) - runLength(doors[i])) > EPS)) return null;
  // A system wall side drawn anew where it went, the room on face A as the outline runs (textileAreas)
  const ids = v.textiles.map((t) => t.id);
  for (const { s, shift } of sides.filter((x) => x.wall)) {
    const id = nextId(ids, 'ft');
    ids.push(id);
    const from: Point = [r3(s[0][0] + shift[0]), r3(s[0][1] + shift[1])];
    const to: Point = [r3(s[1][0] + shift[0]), r3(s[1][1] + shift[1])];
    moved.push({ id, from, to, a: { fill: 'none' } });
  }
  // A textile side dragged onto a system wall's line goes: the wall is the side again
  const onWall = sides
    .filter((x) => !x.wall)
    .map(({ s, shift }): Seg => [
      [s[0][0] + shift[0], s[0][1] + shift[1]],
      [s[1][0] + shift[0], s[1][1] + shift[1]],
    ])
    .filter((s) => covered(s, walls) >= lengthOf(s) - 1e-3);
  if (onWall.some((s) => nextDoors.some((d) => onSeg(s, d.from) && onSeg(s, d.to)))) return null;
  const stays = moved.filter((t) => !onWall.some((s) => onSeg(s, t.from) && onSeg(s, t.to)));
  const next: Variant = { ...withOnFeet(v, stays), ...(v.textileDoors ? { textileDoors: nextDoors } : {}) };
  // Only what moved or is new is asked whether it can stand there (F1)
  const was = new Map(runs.map((t) => [t.id, t]));
  const changed = new Set(stays.filter((t) => t !== was.get(t.id)).map((t) => t.id));
  const all = freeTextiles(next);
  if (all.some((t) => changed.has(t.id) && blocked(next, rules, t, all.filter((o) => o.id !== t.id)))) return null;
  return textileRooms(next).some((x) => x.room.id === id) ? next : null;
}

const lengthOf = ([a, b]: Seg) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const samePoint = (p: Point, q: Point) => p[0] === q[0] && p[1] === q[1];

/** The foot of p on side s when p stands on it or within `reach` across it, inside its ends. */
function near(s: Seg, p: Point, reach: number): Point | null {
  const along = sideAlongX(s) ? 0 : 1;
  const across = 1 - along;
  const [lo, hi] = [Math.min(s[0][along], s[1][along]), Math.max(s[0][along], s[1][along])];
  if (p[along] < lo - ON || p[along] > hi + ON || Math.abs(p[across] - s[0][across]) > reach) return null;
  return along === 0 ? [p[0], s[0][1]] : [s[0][0], p[1]];
}
