// Room outlines: a closed, right-angled outline without holes. A rectangle has four corners, an L six,
// a U or T eight. The outline is always kept canonical: it starts at the back-most, then left-most corner, runs
// clockwise as seen in the plan (back side first, left → right), and has no straight corners. Side i runs from
// corner i to corner i + 1, so the room is on the left (side 1) of every side and its outside on the right (−1).
// The outline is read from where the walls stand (areas.ts, R1).
// Byggeregler R2, R5 (docs/byggeregler.md).
import type { Point } from './types';
import { EPS_EXACT } from './geom';

export interface Rect {
  x: number;
  y: number;
  w: number;
  d: number;
}

/** Side of a cell, m: rooms stand on the 250 grid (Byggeregel R5). */
export const CELL = 0.25;

export const rectOutline = (r: Rect): Point[] => [
  [r.x, r.y],
  [r.x + r.w, r.y],
  [r.x + r.w, r.y + r.d],
  [r.x, r.y + r.d],
];

/** Start and end of side i. */
export const outlineSide = (o: Point[], i: number): [Point, Point] => [o[i], o[(i + 1) % o.length]];

export const outlineSides = (o: Point[]): [Point, Point][] => o.map((_, i) => outlineSide(o, i));

/** Unit direction of a side, from its start to its end. */
const direction = ([a, b]: [Point, Point]): Point => [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])];

/** The bounding rectangle. */
export function bounds(o: Point[]): Rect {
  const xs = o.map((p) => p[0]);
  const ys = o.map((p) => p[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, d: Math.max(...ys) - y };
}

/** Floor area in m² (shoelace; positive for a clockwise outline). */
export function area(o: Point[]): number {
  let s = 0;
  for (const [a, b] of outlineSides(o)) s += a[0] * b[1] - b[0] * a[1];
  return s / 2;
}

/** Even-odd test against the vertical sides. Points on the outline give either answer. */
function inside(o: Point[], x: number, y: number): boolean {
  let c = false;
  for (const [a, b] of outlineSides(o)) if (a[1] > y !== b[1] > y && a[0] > x) c = !c;
  return c;
}

/** The side the point lies on (within `tol` of the side line, and of its ends). */
export function nearestSide(o: Point[], x: number, y: number, tol: number): number | undefined {
  const i = outlineSides(o).findIndex(([a, b]) => {
    const hz = a[1] === b[1];
    const across = hz ? Math.abs(y - a[1]) : Math.abs(x - a[0]);
    const t = hz ? x : y;
    const lo = hz ? Math.min(a[0], b[0]) : Math.min(a[1], b[1]);
    const hi = hz ? Math.max(a[0], b[0]) : Math.max(a[1], b[1]);
    return across <= tol && t >= lo - tol && t <= hi + tol;
  });
  return i < 0 ? undefined : i;
}

/** The outline moved in by `e` on every side (for a selection mark inside the walls). */
export function insetOutline(o: Point[], e: number): Point[] {
  const n = o.length;
  // The left normal of a side looks into the room
  const inward = (s: [Point, Point]): Point => {
    const [dx, dy] = direction(s);
    return [-dy, dx];
  };
  return o.map((p, i) => {
    const m = inward(outlineSide(o, (i + n - 1) % n));
    const k = inward(outlineSide(o, i));
    return [p[0] + e * (m[0] + k[0]), p[1] + e * (m[1] + k[1])];
  });
}

/**
 * The space for a label: the largest rectangle inside the outline (on a tie, the squarer one). A room label is
 * fitted inside it so it never runs over the room's walls. Rectangles run between the outline's own corner lines.
 */
export function labelRect(o: Point[]): Rect {
  const xs = [...new Set(o.map((p) => p[0]))].sort((a, b) => a - b);
  const ys = [...new Set(o.map((p) => p[1]))].sort((a, b) => a - b);
  // Each band between neighbouring corner lines is inside or outside as a whole
  const full = xs.slice(1).map((x, i) => ys.slice(1).map((y, j) => inside(o, (xs[i] + x) / 2, (ys[j] + y) / 2)));
  let best = { n: 0, m: 0, r: bounds(o) };
  for (let a = 0; a < xs.length - 1; a++)
    for (let c = 0; c < ys.length - 1; c++)
      for (let b = a + 1; b < xs.length; b++)
        for (let e = c + 1; e < ys.length; e++) {
          const [w, d] = [xs[b] - xs[a], ys[e] - ys[c]];
          const n = w * d;
          const m = Math.min(w, d);
          if (n < best.n - EPS_EXACT || (Math.abs(n - best.n) < EPS_EXACT && m <= best.m)) continue;
          let ok = true;
          for (let i = a; i < b && ok; i++) for (let j = c; j < e && ok; j++) ok = full[i][j];
          if (ok) best = { n, m, r: { x: xs[a], y: ys[c], w, d } };
        }
  return best.r;
}
