// A Flex face: a straight stretch of the outside of something built in Flex, that a 43TX frame can be mounted on
// (Byggeregler X1, X13, X19; Bjørn 5.12.2026: a wall and a counter are the same building system, so the rules for a
// frame on them are the same, apart from where they really differ). A system wall gives one on each side; what is
// mounted on a face is read from where the frame's run stands, never stored. What differs between wall and counter is
// held in the face's values (how far out the face stands from the host's line), not in code paths of their own. Pure.
import { RULES } from '../rules/rules';
import { wallDirection, wallLength } from './grid';
import type { Point, Textile, Wall } from './types';

const EPS = 1e-6;

/** What a face belongs to: a system wall and its side (1 = the wall's left normal, as door swing). */
export type FaceHost = { kind: 'wall'; wall: Wall; side: 1 | -1 };

export interface FlexFace {
  host: FaceHost;
  /** The host's line, plan m: the wall's centre line (its posts' centres). The face runs along it from `from`. */
  from: Point;
  to: Point;
  /** Unit normal out of the face. */
  normal: Point;
  /** From the host's line out to the face itself, m: half a post on a wall. */
  out: number;
}

/** Byggeregel X13: from the host's line to the centre line of a frame on face f, m: out to the face, and half a frame
 *  (the frame stands right against the face, X2). Read from the profiles, never a fixed number. */
export const mountOffset = (f: Pick<FlexFace, 'out'>) => f.out + RULES.textile.depth / 2;

/** The two faces of system wall w (Byggeregel X2): each half a post out from its centre line. */
export function wallFaces(w: Wall): FlexFace[] {
  const [dx, dy] = wallDirection(w);
  return ([1, -1] as const).map((side) => ({
    host: { kind: 'wall', wall: w, side },
    from: w.from,
    to: w.to,
    normal: [-dy * side, dx * side],
    out: RULES.wall.post / 2,
  }));
}

/** Where a run stands on face f: m along the host's line from its `from`, its ends low to high. */
export interface OnFace {
  face: FlexFace;
  t0: number;
  t1: number;
}

/**
 * Byggeregel X13: whether run t stands against face f, and where along it. It does when it is parallel to the face
 * with its centre line half a frame out from the face, and overlaps the host along it (a frame may reach past a free
 * end, X19; how far is the room rule's to say). Null otherwise.
 */
export function onFace(f: FlexFace, t: Pick<Textile, 'from' | 'to'>): OnFace | null {
  const [dx, dy] = [f.to[0] - f.from[0], f.to[1] - f.from[1]];
  const L = Math.hypot(dx, dy);
  if (L < EPS) return null;
  const [ux, uy] = [dx / L, dy / L];
  const out = (p: Point) => (p[0] - f.from[0]) * f.normal[0] + (p[1] - f.from[1]) * f.normal[1];
  const off = mountOffset(f);
  if (Math.abs(out(t.from) - off) > EPS || Math.abs(out(t.to) - off) > EPS) return null;
  const along = (p: Point) => (p[0] - f.from[0]) * ux + (p[1] - f.from[1]) * uy;
  const [a, b] = [along(t.from), along(t.to)];
  const t0 = Math.min(a, b);
  const t1 = Math.max(a, b);
  if (t1 <= EPS || t0 >= L - EPS || t1 - t0 <= EPS) return null;
  return { face: f, t0, t1 };
}

/** The faces of every system wall. */
export const wallFacesOf = (walls: readonly Wall[]): FlexFace[] => walls.flatMap(wallFaces);

/** The length of face f's host line, m. */
export const faceLength = (f: FlexFace) => (f.host.kind === 'wall' ? wallLength(f.host.wall) : Math.hypot(f.to[0] - f.from[0], f.to[1] - f.from[1]));
