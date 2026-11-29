// One way of a drawing drag, shared by every pen that draws (Bjørn 14.11.2026: one drawing tool, one thing to learn):
// Disker og podier along both ways (podiums.ts), walls, textile walls and takdragere along one (runDraw.ts). CAD
// principle from K10: what you hold is decided by where you press, never by which way you drag. Without Shift a drag
// grows what the pen showed past its ends in whole coarse steps; with Shift (or «Fin») the pen shows and draws in fine
// steps instead (Bjørn 14.11.2026). Shift pressed during a drag goes on from what is drawn, the end nearest the pointer
// moving with it in fine steps as the corner grip of a chosen counter; let go, it grows again in coarse steps. Grid
// units (250 mm).

/** Which end a drag holds, one way: −1 the low end, 1 the high, 0 none (without Shift it grows past either). */
export type Grab = -1 | 0 | 1;
/** The end a press with Shift takes hold of: the one nearest, as the corner grip nearest on a chosen counter. */
const grabOf = (lo: number, hi: number, v: number): -1 | 1 => (v < (lo + hi) / 2 ? -1 : 1);

/** One way of a drag: the span lo–hi it started from, the pointer at the press `v0`, and the end taken hold of `g`. */
export interface DrawAxis {
  lo: number;
  hi: number;
  v0: number;
  g: Grab;
  /** The end that never moves (påbygg: the one against the counter), −1 low or 1 high. */
  fix?: -1 | 1;
}

/**
 * The span one way of a drag gives with the pointer at `v` (grid units). Without Shift (`fine` false) it grows past an
 * end in steps of `coarse` (2 = 500 for Disker og podier, 4 = 1 m for walls). With Shift, an end taken hold of moves by
 * the pointer's travel in steps of one, out or in down to one, the other end still. `step`: the fine step in grid
 * units when it is coarser than one (the textile pen with Fin draws in 500 from a 10 mm unit): an end taken hold of
 * lands on its grid.
 */
export function axisSpan(a: DrawAxis, v: number, fine: boolean, coarse = 2, step = 1): [number, number] {
  const [x, y] = freeSpan(a, v, fine, coarse, step);
  return a.fix === -1 ? [a.lo, Math.max(a.lo + 1, y)] : a.fix === 1 ? [Math.min(a.hi - 1, x), a.hi] : [x, y];
}

function freeSpan(a: DrawAxis, v: number, fine: boolean, coarse: number, s: number): [number, number] {
  const { lo, hi, v0, g } = a;
  const r = Math.round;
  const grow = (step: number): [number, number] => (v > hi ? [lo, hi + r((v - hi) / step) * step] : v < lo ? [lo - r((lo - v) / step) * step, hi] : [lo, hi]);
  if (!fine) return grow(coarse);
  const d = r(v - v0);
  const on = (x: number) => r(x / s) * s;
  if (g > 0) return [lo, Math.max(lo + s, on(hi + d))];
  if (g < 0) return [Math.min(hi - s, on(lo + d)), hi];
  return grow(s);
}

/** Shift pressed or let go with the pointer at `v`: the span drawn now is where the drag goes on from, measured from v,
 *  with Shift the end nearest the pointer taken hold of (or the free one, when an end is fixed). */
export function rebaseAxis([lo, hi]: [number, number], v: number, a: DrawAxis, fine: boolean): DrawAxis {
  const g: Grab = !fine ? 0 : a.fix ? (-a.fix as Grab) : grabOf(lo, hi, v);
  return { lo, hi, v0: v, g, ...(a.fix && { fix: a.fix }) };
}
