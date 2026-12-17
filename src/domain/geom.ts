// Plane geometry every part of the plan uses: points in metres, rounded to the millimetre where they are stored. One
// place, so a door, a textile wall and a system wall measure the same way («LEGO», Bjørn 6.12.2026). Pure.
import type { Point } from './types';
import type { Segment } from './ends';

/** Tolerances, m. Positions are stored to the millimetre, so anything far below 1 mm only absorbs floating-point noise.
 *  `EPS` (1 µm): two lengths or points are the same, a value is inside a range, a length is zero. The tolerance in nearly
 *  every comparison of the stand. */
export const EPS = 1e-6;
/** 1 nm: a sum or product that should come out exact (a count of whole modules, a point on a line by cross product),
 *  where 1 µm would already let a real step of a fraction of a millimetre through. */
export const EPS_EXACT = 1e-9;
/** 0.1 mm: two values each rounded to the millimetre (`r3`) on their own path, which can land a step apart. */
export const EPS_ROUNDED = 1e-4;

/** Rounded to the millimetre, m. */
export const r3 = (x: number) => Math.round(x * 1000) / 1000;

export const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1];

/** The same point, within `tol` m on each axis. */
export const samePoint = (p: Point, q: Point, tol = EPS) => Math.abs(p[0] - q[0]) < tol && Math.abs(p[1] - q[1]) < tol;

/** The unit direction a quarter turn to the left of u (anticlockwise in the plan). */
export const leftOf = (u: Point): Point => [-u[1], u[0]];

/** The length of a segment from → to, m. */
export const lengthOf = (s: Segment) => Math.hypot(s.to[0] - s.from[0], s.to[1] - s.from[1]);

/** The unit direction of a segment from → to (a zero length counts as 1, so the direction is zero). */
export function dirOf(s: Segment): Point {
  const L = lengthOf(s) || 1;
  return [(s.to[0] - s.from[0]) / L, (s.to[1] - s.from[1]) / L];
}

/** The middle of a–b. */
export const midOf = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** The point `d` m from p along the unit direction u, rounded to the millimetre. */
export const pointOut = (p: Point, u: Point, d: number): Point => [r3(p[0] + u[0] * d), r3(p[1] + u[1] * d)];

/** Distance from p to the segment a–b, m. */
export function distToSegment(p: { x: number; y: number }, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.y - a[1]) * dy) / L)) : 0;
  return Math.hypot(p.x - (a[0] + t * dx), p.y - (a[1] + t * dy));
}

/** Whether every point stands on the stand (its edge counts), plan m: what a line may stand on, whatever it is. */
export const onStand = (stand: { width: number; depth: number }, ...ps: readonly (readonly [number, number])[]): boolean =>
  ps.every((p) => p[0] >= -1e-6 && p[1] >= -1e-6 && p[0] <= stand.width + 1e-6 && p[1] <= stand.depth + 1e-6);
