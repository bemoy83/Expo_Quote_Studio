// Linjer (Bjørn 12.12.2026, «messe-LEGO»: Flex og fabric oppfører seg likt, bare med ulike spenn mellom nodene): every
// piece drawn as a stroke, a system wall, a free-standing textile wall or a door of either profile, read as a span on a
// straight line between two points. Nothing here is stored: the lines are read from what is drawn, as the rooms are
// (areas.ts). What a piece is only says how long its spans may be and what stands at its points; how pieces on a line
// meet, cover each other and are taken out of each other is one set of rules for all of them. Pure, plan m,
// axis-aligned.
import { sideAlongX } from './areaGrips';
import { contact } from './textile/corners';
import { freeTextiles } from './textile/mounts';
import type { Point, Variant } from './types';

/** How near a point must lie to a line to stand on it, m. */
export const ON = 1e-4;
const EPS = 1e-6;

/** A straight stretch from its first point to its second. */
export type Seg = [Point, Point];

/** What a span on a line is: a system wall (stand wall or inner), a free-standing textile wall, or a door. */
export type PieceKind = 'wall' | 'textile' | 'door' | 'textileDoor';

/** One piece drawn as a stroke, as a span on its line. */
export interface Piece {
  kind: PieceKind;
  id: string;
  seg: Seg;
}

/** Every piece drawn as a stroke: system walls, free-standing textile walls (not the frames on a wall or a counter,
 *  which follow what they stand on) and both kinds of door. */
export function linePieces(v: Pick<Variant, 'walls' | 'textiles' | 'objects' | 'doors'> & Partial<Pick<Variant, 'textileDoors'>>): Piece[] {
  return [
    ...v.walls.map((w): Piece => ({ kind: 'wall', id: w.id, seg: [w.from, w.to] })),
    ...freeTextiles(v).map((t): Piece => ({ kind: 'textile', id: t.id, seg: [t.from, t.to] })),
    ...v.doors.map((d): Piece => ({ kind: 'door', id: d.id, seg: [d.from, d.to] })),
    ...(v.textileDoors ?? []).map((d): Piece => ({ kind: 'textileDoor', id: d.id, seg: [d.from, d.to] })),
  ];
}

/** Is p on segment a–b, ends included (axis-aligned)? */
export function onSeg([a, b]: Seg, p: Point): boolean {
  const [x0, x1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])];
  const [y0, y1] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])];
  return p[0] >= x0 - ON && p[0] <= x1 + ON && p[1] >= y0 - ON && p[1] <= y1 + ON && (Math.abs(a[0] - b[0]) < EPS ? Math.abs(p[0] - a[0]) < ON : Math.abs(p[1] - a[1]) < ON);
}

/** Do the two segments lie on one line (axis-aligned)? */
export const inLine = ([a, b]: Seg, [c, d]: Seg) =>
  Math.abs(a[0] - b[0]) < EPS ? [c, d].every((p) => Math.abs(p[0] - a[0]) < EPS) : [c, d].every((p) => Math.abs(p[1] - a[1]) < EPS);

/** The stretches of s the segments lying along it cover, as intervals along it, merged. */
export function cover(s: Seg, segs: readonly Seg[]): [number, number][] {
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

/** How much of s the segments lying along it cover, m. */
export function covered(s: Seg, segs: readonly Seg[]): number {
  const along = sideAlongX(s) ? 0 : 1;
  const [lo, hi] = [Math.min(s[0][along], s[1][along]), Math.max(s[0][along], s[1][along])];
  return cover(s, segs).reduce((sum, [a, b]) => sum + Math.max(0, Math.min(b, hi) - Math.max(a, lo)), 0);
}

/** The straight line s is part of: s, and on along its line as far as the segments standing in line with it reach
 *  without a gap. */
export function wholeLine(s: Seg, segs: readonly Seg[]): Seg {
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

/** Does the line s lies on run on past either of its ends: something in line with it, touching or overlapping it,
 *  reaching beyond it? */
export const runsPast = (s: Seg, segs: readonly Seg[]) => {
  const line = wholeLine(s, segs);
  const len = (x: Seg) => Math.hypot(x[1][0] - x[0][0], x[1][1] - x[0][1]);
  return len(line) > len(s) + 1e-3;
};

/** Segment s with the stretches `by` covers along it taken out, in s's direction. */
export function minus(s: Seg, by: readonly Seg[]): Seg[] {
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

/** What meets the span from → to: `clear` when nothing stands in it, only touching it along its line or ending at (or
 *  running through, a T) one of its two points. The one rule for whether a door or a wall can take that span, whatever
 *  profile stands round it. */
export function spanClear(from: Point, to: Point, segs: readonly Seg[], at: { tees?: boolean } = {}): boolean {
  const near = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]) < ON;
  const seg = { from, to };
  return segs.every(([a, b]) => {
    const k = contact({ from: a, to: b }, seg);
    if (k.kind === 'none') return true;
    if (k.kind === 'line') return k.touchOnly;
    if (!near(k.p, from) && !near(k.p, to)) return false;
    // At a point: what ends there, or (a T) runs through it at a right angle
    return at.tees !== false || near(a, k.p) || near(b, k.p);
  });
}
