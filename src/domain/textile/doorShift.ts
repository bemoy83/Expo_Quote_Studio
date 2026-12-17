// Byggeregel X23, «194 mot veggen» (Bjørn 8.12.2026, lager i hjørnet; plan «Tekstilmotoren fra grunnen», step 2): a
// textile door drawn to a system wall's line stands its own 194 with its face against the wall, half a post and half a
// 194 (40 mm) out from the line, and the door module is still 1000 c/c from it. The drawing stays where it was drawn, on
// the grid; the build layer moves what is built: the door module, and the textile wall that is its other jamb, 40 mm
// back from the wall. A wall in line with the door is built that much longer; a wall at a right angle (a lager's arm)
// is built moved across, with what ends at its other end. Read only from what is drawn and the walls, so the nodes
// (mounts.ts) can read it. Pure.
import { dirOf, distToSegment, dot, EPS, samePoint } from '../geom';
import { wallModules } from '../grid';
import type { FreeTextile, Point, TextileDoor, Variant } from '../types';
import type { End } from '../ends';
const near = (a: Point, b: Point) => samePoint(a, b, 1e-4);

/** From a wall line to the centre of a 194 with its face against the wall, m: half a post and half a 194. */
export const WALL_FACE = 0.04;

/** How a door drawn to a wall line is built: moved by `s` back from the wall, its own 194 at `post`, and the textile
 *  wall that is its other jamb moved along: both ends in a corner, only the end at the door in line. */
export interface DoorShift {
  s: Point;
  post: Point;
  run?: { id: string; ends: End[] };
}

/** Is there a Flex post at p a door coming along `out` can end on: an end of a wall module there (every module ends
 *  on a post), and no wall going from it back into the opening. */
function flexPostAt(v: Pick<Variant, 'walls'>, p: Point, out: Point): boolean {
  let post = false;
  for (const w of v.walls) {
    for (const m of wallModules(w)) {
      for (const [a, b] of [
        [m.a, m.b],
        [m.b, m.a],
      ] as const) {
        if (!near(a, p)) continue;
        post = true;
        const u: Point = [b[0] - a[0], b[1] - a[1]];
        if (Math.abs(u[0] * out[1] - u[1] * out[0]) < EPS && dot(u, out) < 0) return false;
      }
    }
  }
  return post;
}

/** Is the face of the wall at p toward a door coming along `out` taken by a frame on the wall (X13): where a 194 would
 *  stand against the wall, a frame stands, so the post's channel there is behind it. */
function faceTaken(v: Partial<Pick<Variant, 'textiles'>>, p: Point, out: Point): boolean {
  const q = { x: p[0] - out[0] * WALL_FACE, y: p[1] - out[1] * WALL_FACE };
  return (v.textiles ?? []).some((t) => Math.abs(dot(dirOf(t), out)) < EPS && distToSegment(q, t.from, t.to) < 0.03);
}

/** Is there a Flex post at p a door coming along `out` hangs on (Bjørn 6.12.2026: any Flex post): one whose face toward
 *  the door is free. */
export const flexJambAt = (v: Pick<Variant, 'walls'> & Partial<Pick<Variant, 'textiles'>>, p: Point, out: Point) =>
  flexPostAt(v, p, out) && !faceTaken(v, p, out);

/** Does p lie on a system wall's line, across a door coming along `out`: between its posts, or on a post whose face
 *  toward the door a frame on the wall takes (Bjørn 8.12.2026, lager in the corner)? */
export function wallAcross(v: Pick<Variant, 'walls'> & Partial<Pick<Variant, 'textiles'>>, p: Point, out: Point): boolean {
  if (flexJambAt(v, p, out)) return false;
  return v.walls.some((w) =>
    wallModules(w).some((m) => Math.abs(dot(dirOf({ from: m.a, to: m.b }), out)) < EPS && distToSegment({ x: p[0], y: p[1] }, m.a, m.b) < 1e-4),
  );
}

const ENDS = ['from', 'to'] as const;
const endOut = (t: FreeTextile, e: End): Point => {
  const d = dirOf(t);
  return e === 'to' ? d : [-d[0], -d[1]];
};

/**
 * Byggeregel X23: how door d is built when one of its points is drawn on a system wall's line across it; undefined
 * when neither is; null when it cannot be (both are, or what stands at the other point cannot move back: a Flex post,
 * a meeting of several walls, or a wall at the other end of the jamb that is not at a right angle to the move).
 * `runs`: the free-standing textile walls as drawn.
 */
export function doorShift(
  v: Pick<Variant, 'walls'> & Partial<Pick<Variant, 'textiles'>>,
  runs: readonly FreeTextile[],
  d: Pick<TextileDoor, 'from' | 'to'>,
): DoorShift | null | undefined {
  const u = dirOf(d);
  const at = (p: Point) => runs.flatMap((t) => ENDS.filter((e) => near(t[e], p)).map((e) => ({ t, e })));
  const points: [Point, Point, Point][] = [
    [d.to, u, d.from],
    [d.from, [-u[0], -u[1]], d.to],
  ];
  const against = points.filter(([q, o]) => !at(q).length && wallAcross(v, q, o));
  if (!against.length) return undefined;
  if (against.length > 1) return null;
  const [q, o, p] = against[0];
  const s: Point = [-o[0] * WALL_FACE, -o[1] * WALL_FACE];
  const post: Point = [q[0] + s[0], q[1] + s[1]];
  const here = at(p);
  // At the other point: nothing (its own 194 moves along), or one textile wall
  if (!here.length) return flexJambAt(v, p, [-o[0], -o[1]]) ? null : { s, post };
  if (here.length > 1) return null;
  const { t, e } = here[0];
  const out = endOut(t, e);
  // In line: only its end at the door moves, the wall is built longer
  if (Math.abs(Math.abs(dot(out, o)) - 1) < EPS) return { s, post, run: { id: t.id, ends: [e] } };
  // At a right angle: the whole wall moves across, and what ends at its other end must slide along the move
  const far = t[e === 'from' ? 'to' : 'from'];
  for (const x of at(far)) if (x.t.id !== t.id && Math.abs(dot(dirOf(x.t), o)) < 1 - EPS) return null;
  return { s, post, run: { id: t.id, ends: ['from', 'to'] } };
}

/** Every door's shift, by door id: the doors drawn to a wall line that can be built so. */
export function doorShifts(
  v: Pick<Variant, 'walls'> & Partial<Pick<Variant, 'textiles' | 'textileDoors'>>,
  runs: readonly FreeTextile[],
): Map<string, DoorShift> {
  const out = new Map<string, DoorShift>();
  for (const d of v.textileDoors ?? []) {
    const x = doorShift(v, runs, d);
    if (x) out.set(d.id, x);
  }
  return out;
}
