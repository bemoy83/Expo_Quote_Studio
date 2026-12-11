// Byggeregel X22, R8: sides of a room of textile walls moved by its grips (areaGrips.ts; Bjørn 11.12.2026: the same
// grips as a Flex room). A room of textile walls is only read from where its walls stand, so a side is moved by moving
// what stands on it: every point of a textile wall or a textile door on the side goes across with it. A wall along the
// side and the door in it move whole; a wall that ends on the side (a corner, or a T from outside, M3) grows or shrinks;
// a door on another side keeps its place (R5). A side that is a system wall, or a frame on one, stands where its wall
// stands: it does not move. Pure, plan m.
import { outlineSide } from '../outline';
import { onStand, r3 } from '../geom';
import { sideAlongX, type SideMove } from '../areaGrips';
import type { Rules } from '../../rules/rules';
import type { FreeTextile, Point, Variant } from '../types';
import { freeTextiles, withOnFeet } from './mounts';
import { blocked, runLength } from './free';
import { textileRooms } from './rooms';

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
 * stands on them going along. Null when it cannot be so: a side that is a system wall, a wall turned or shorter than
 * its least, one that would stand where something is (F1) or off the stand, a door that would change, or no room
 * after (the area opened or another way round).
 */
export function moveTextileRoomSides(v: Variant, rules: Rules, id: string, moves: readonly SideMove[]): Variant | null {
  const at = textileRooms(v).find((x) => x.room.id === id);
  if (!at || !moves.length) return null;
  const runs = freeTextiles(v);
  const doors = v.textileDoors ?? [];
  const stretches: Seg[] = [...runs.map((t): Seg => [t.from, t.to]), ...doors.map((d): Seg => [d.from, d.to])];
  const sides = moves.map((m) => {
    const s = outlineSide(at.area.outline, m.side) as Seg;
    return { s, line: wholeLine(s, stretches), shift: (sideAlongX(s) ? [0, m.k] : [m.k, 0]) as Point };
  });
  // A side that only textile walls and doors make moves; one with a system wall on it stands
  for (const { s } of sides) {
    const len = Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]);
    if (covered(s, stretches) < len - 1e-3) return null;
  }
  const to = (p: Point): Point => {
    let [x, y] = p;
    for (const { line, shift } of sides)
      if (onSeg(line, p)) {
        x += shift[0];
        y += shift[1];
      }
    return [r3(x), r3(y)];
  };
  const moved: FreeTextile[] = [];
  for (const t of runs) {
    const n: FreeTextile = { ...t, from: to(t.from), to: to(t.to) };
    if (n.from[0] === t.from[0] && n.from[1] === t.from[1] && n.to[0] === t.to[0] && n.to[1] === t.to[1]) {
      moved.push(t);
      continue;
    }
    if (!kept([t.from, t.to], [n.from, n.to]) || runLength(n) < rules.textile.minLength - EPS || !onStand(v.stand, n.from, n.to)) return null;
    moved.push(n);
  }
  const nextDoors = doors.map((d) => {
    const n = { ...d, from: to(d.from), to: to(d.to) };
    return n.from[0] === d.from[0] && n.from[1] === d.from[1] && n.to[0] === d.to[0] && n.to[1] === d.to[1] ? d : n;
  });
  // A door goes whole or stays: never wider or narrower
  if (nextDoors.some((n, i) => Math.abs(runLength(n) - runLength(doors[i])) > EPS)) return null;
  const next: Variant = { ...withOnFeet(v, moved), ...(v.textileDoors ? { textileDoors: nextDoors } : {}) };
  // Only what moved is asked whether it can stand there (F1)
  const changed = new Set(moved.filter((t, i) => t !== runs[i]).map((t) => t.id));
  const all = freeTextiles(next);
  if (all.some((t) => changed.has(t.id) && blocked(next, rules, t, all.filter((o) => o.id !== t.id)))) return null;
  return textileRooms(next).some((x) => x.room.id === id) ? next : null;
}
