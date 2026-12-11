// Grips on a room, whatever it is built of (Byggeregel R8; Bjørn 11.12.2026: one grip engine for every profile): one in
// the middle of each side of its outline and one in each corner of the box round it. A side grip moves its side across,
// a corner grip the two sides of the box that meet there, with every side of the outline on them. The grips act on the
// outline only; what moving a side means for what stands on it is the room's own (a Flex room's outline,
// rooms.ts `moveRoomSides`; a room of textile walls, its walls, textile/roomSides.ts). The furthest step toward the
// pointer that gives a room is taken, each way on its own. Pure, plan m.
import { furthest, stepsOf } from './grips';
import { bounds, outlineSide, outlineSides } from './outline';
import type { Point } from './types';

const EPS = 1e-6;

/** A grip of a room: a side (its number in the outline), or a corner of the box round it (−1 the low x or y, 1 the
 *  high). */
export type AreaGrip = { kind: 'side'; side: number } | { kind: 'corner'; x: -1 | 1; y: -1 | 1 };

/** A side of the outline moved k m across: along +y for a horizontal side, along +x for a vertical one. */
export interface SideMove {
  side: number;
  k: number;
}

/** Does the side run along x (back or front)? */
export const sideAlongX = ([a, b]: [Point, Point]) => Math.abs(a[1] - b[1]) < EPS;

/** Each grip of the outline and where it stands: a side's in its middle, a corner's on the corner of the box. */
export function areaGrips(outline: readonly Point[]): { grip: AreaGrip; at: Point }[] {
  const o = outline as Point[];
  const sides = outlineSides(o).map(([a, b], side) => ({ grip: { kind: 'side', side } as AreaGrip, at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as Point }));
  const b = bounds(o);
  const corners = ([-1, 1] as const).flatMap((x) =>
    ([-1, 1] as const).map((y) => ({ grip: { kind: 'corner', x, y } as AreaGrip, at: [x < 0 ? b.x : b.x + b.w, y < 0 ? b.y : b.y + b.d] as Point })),
  );
  return [...sides, ...corners];
}

/** The sides a corner grip moves: those of the outline on the box side across `axis` at its low (−1) or high (1) end. */
function boxSides(outline: readonly Point[], axis: 'x' | 'y', end: -1 | 1): number[] {
  const o = outline as Point[];
  const b = bounds(o);
  const at = axis === 'x' ? (end < 0 ? b.x : b.x + b.w) : end < 0 ? b.y : b.y + b.d;
  return o.flatMap((_, i) => {
    const s = outlineSide(o, i);
    // A side across x runs back–front (not along x)
    const across = axis === 'x' ? !sideAlongX(s) : sideAlongX(s);
    return across && Math.abs(s[0][axis === 'x' ? 0 : 1] - at) < EPS ? [i] : [];
  });
}

/**
 * The outline's `grip` dragged from p0 to q in steps of `step` m: the furthest steps toward the pointer that `apply`
 * accepts for the sides it moves (null when not), each way on its own; a side grip goes across its side only. `still`
 * when it is not moved at all, null when not even a step back toward it works.
 */
export function gripArea<T>(
  outline: readonly Point[],
  grip: AreaGrip,
  p0: Point,
  q: Point,
  step: number,
  apply: (moves: SideMove[]) => T | null,
): { value: T } | 'still' | null {
  const nx = stepsOf(q[0] - p0[0], step);
  const ny = stepsOf(q[1] - p0[1], step);
  const o = outline as Point[];
  const moves = (a: number, b: number): SideMove[] => {
    if (grip.kind === 'side') return [{ side: grip.side, k: (sideAlongX(outlineSide(o, grip.side)) ? b : a) * step }];
    return [...(a ? boxSides(o, 'x', grip.x).map((side) => ({ side, k: a * step })) : []), ...(b ? boxSides(o, 'y', grip.y).map((side) => ({ side, k: b * step })) : [])];
  };
  const along = grip.kind === 'side' && sideAlongX(outlineSide(o, grip.side));
  const [na, nb] = grip.kind === 'corner' ? [nx, ny] : along ? [0, ny] : [nx, 0];
  if (!na && !nb) return 'still';
  const found = furthest(na, nb, (a, b) => (a || b ? apply(moves(a, b)) : null));
  return found && { value: found.value };
}

/** The boxes of the floor `before` covers and `after` does not, to hatch what a room gives up. Cut on the outlines'
 *  own corner lines, so it holds for an outline off the 250 grid too. */
export function areaGone(before: readonly Point[], after: readonly Point[]): { x0: number; y0: number; x1: number; y1: number }[] {
  const xs = [...new Set([...before, ...after].map((p) => p[0]))].sort((a, b) => a - b);
  const ys = [...new Set([...before, ...after].map((p) => p[1]))].sort((a, b) => a - b);
  const out: { x0: number; y0: number; x1: number; y1: number }[] = [];
  for (let i = 0; i + 1 < xs.length; i++)
    for (let j = 0; j + 1 < ys.length; j++) {
      const cx = (xs[i] + xs[i + 1]) / 2;
      const cy = (ys[j] + ys[j + 1]) / 2;
      if (insideOf(before, cx, cy) && !insideOf(after, cx, cy)) out.push({ x0: xs[i], y0: ys[j], x1: xs[i + 1], y1: ys[j + 1] });
    }
  return out;
}

/** Is (x, y) inside the outline? Even-odd, for points not on it. */
export function insideOf(outline: readonly Point[], x: number, y: number): boolean {
  let hit = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [xi, yi] = outline[i];
    const [xj, yj] = outline[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
