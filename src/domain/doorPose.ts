// The shared door building block (Bjørn 6.12.2026: «felles dør-kloss»). A Flex door in a wall module (domain/doors.ts)
// and a textile door between two textile walls (Byggeregel X21, domain/textile/door.ts, calc/textile/door.ts) are
// stored differently and built of different parts, but they lie in the plan the same way: an opening from one jamb to
// the other, a leaf hung on one of them, swinging to one side. Each makes a DoorPose; aiming, the swing area, the plan
// mark and the preview read only the pose, so the two doors behave and look the same.
import { dirOf, dot, EPS_EXACT, lengthOf } from './geom';
import type { Point } from './types';

/** Pointer at least this far from the wall's centre line, m, before it turns the door (a plain click keeps the default). */
export const DOOR_AIM_MIN = 0.15;

/** A door as it lies in the plan. */
export interface DoorPose {
  /** The opening, from one jamb to the other. */
  ends: [Point, Point];
  /** The jamb the leaf hangs on, and the unit direction the closed leaf runs from it. */
  hinge: { a: Point; dir: Point };
  /** The unit normal the leaf swings to. */
  normal: Point;
  /** From the jamb to the leaf's hinge line, m: the leaf is centred in the opening. */
  inset: number;
  /** The leaf's width, m, the radius of its swing. */
  leaf: number;
}

/** A pose from the opening a–b: hung on a (`hinge` 1) or b (−1), swinging to the left of a → b (`side` 1) or the right. */
export function poseOf(a: Point, b: Point, hinge: 1 | -1, side: 1 | -1, leaf: number): DoorPose {
  const L = lengthOf({ from: a, to: b }) || 1;
  const d = dirOf({ from: a, to: b });
  const [jamb, dir]: [Point, Point] = hinge === -1 ? [b, [-d[0], -d[1]]] : [a, d];
  return { ends: [a, b], hinge: { a: jamb, dir }, normal: [-d[1] * side, d[0] * side], inset: (L - leaf) / 2, leaf };
}

/** What must flip for a door now posed `now` to swing to the same side and hang on the same end in the plan as it did
 *  posed `was` (a door moved keeps them, Bjørn 6.12.2026). */
export function flipsToKeep(was: DoorPose, now: DoorPose): { side: boolean; hinge: boolean } {
  return { side: dot(now.normal, was.normal) < 0, hinge: dot(now.hinge.dir, was.hinge.dir) < 0 };
}

/** Where the leaf turns: the hinge jamb moved in by the inset. */
export function leafPivot(p: DoorPose): Point {
  return [p.hinge.a[0] + p.hinge.dir[0] * p.inset, p.hinge.a[1] + p.hinge.dir[1] * p.inset];
}

/**
 * The side and the jamb a pointer at q gives a door in the opening a–b (docs/forhandsvisning.md, «Dør: sikte og retning
 * før slipp»): the side of the line the pointer is on (1 left of a → b) and the jamb of the half it is in (1 a, −1 b).
 * Null closer to the line than DOOR_AIM_MIN: a plain click keeps the defaults.
 */
export function aimAt(a: Point, b: Point, q: { x: number; y: number }): { side: 1 | -1; hinge: 1 | -1 } | null {
  const L = lengthOf({ from: a, to: b }) || 1;
  const d = dirOf({ from: a, to: b });
  const along = (q.x - a[0]) * d[0] + (q.y - a[1]) * d[1];
  const across = (q.x - a[0]) * -d[1] + (q.y - a[1]) * d[0];
  if (Math.abs(across) < DOOR_AIM_MIN) return null;
  return { side: across > 0 ? 1 : -1, hinge: along < L / 2 ? 1 : -1 };
}

/** Inside the area a leaf can swing in: along the opening a–b and `reach` m to each side of its line. */
export function inSwingArea(a: Point, b: Point, q: { x: number; y: number }, reach: number): boolean {
  const L = lengthOf({ from: a, to: b }) || 1;
  const d = dirOf({ from: a, to: b });
  const along = (q.x - a[0]) * d[0] + (q.y - a[1]) * d[1];
  const across = (q.x - a[0]) * -d[1] + (q.y - a[1]) * d[0];
  return along >= -EPS_EXACT && along <= L + EPS_EXACT && Math.abs(across) <= reach;
}
