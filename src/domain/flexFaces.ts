// A Flex face: a straight stretch of the outside of something built in Flex, that a 43TX frame can be mounted on
// (Byggeregler X1, X13, X19; Bjørn 5.12.2026: a wall and a counter are the same building system, so the rules for a
// frame on them are the same, apart from where they really differ). A system wall gives one on each side; what is
// mounted on a wall's face is read from where the frame's run stands, never stored; on a counter's, the frame also
// holds the counter (K24, Textile.counter). A counter of Disker og podier gives one
// on each straight side of its outline (K24). What differs between wall and counter is held in the face's values (how
// far out the face stands from the host's line), not in code paths of their own. Pure.
import { RECIPES } from '../foga/recipes';
import { RULES } from '../rules/rules';
import { toPlan, turn } from './counterShape';
import { wallDirection, wallLength } from './grid';
import { covered, edgeRuns, type EdgeRun } from './podiumSections';
import type { PlacedObject, Point, Textile, TextileFace, Wall } from './types';

const EPS = 1e-6;

/** A straight side of a counter's outline (K10): across `axis` at the node line `at`, facing `out`, nodes `a` to `b`
 *  along, mm in the counter's own coordinates. */
export type CounterSide = EdgeRun & { out: -1 | 1 };

/** What a face belongs to: a system wall and its side (1 = the wall's left normal, as door swing), or a counter of
 *  Disker og podier and a straight side of its outline. */
export type FaceHost = { kind: 'wall'; wall: Wall; side: 1 | -1 } | { kind: 'counter'; counter: PlacedObject; side: CounterSide };

export interface FlexFace {
  host: FaceHost;
  /** The host's line, plan m: the wall's centre line (its posts' centres), or the counter's node line. The face runs
   *  along it from `from`. */
  from: Point;
  to: Point;
  /** Unit normal out of the face. */
  normal: Point;
  /** From the host's line out to the face itself, m: half a post on a wall, the plate's place on a counter (K7). */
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

/** The straight sides of a counter's outline (K10): joined where the outline runs on along the same line. */
export const counterSides = (c: Pick<PlacedObject, 'sections'>): CounterSide[] => {
  const sections = c.sections ?? [];
  return edgeRuns(sections, [-1, 1], ([x, z]) => !covered(sections, x, z));
};

/** The point `along` mm along a counter side, `across` mm out from its node line, in the counter's own coordinates. */
export const sidePoint = (side: CounterSide, along: number, across = 0): Point =>
  side.axis === 'x' ? [side.at + side.out * across, along] : [along, side.at + side.out * across];

/** A face on each straight side of counter c's outline (Byggeregel K24), the outer face 10 mm out from the node line
 *  (K7), its line running from the side's node `a` to `b`. A counter without sections (the one in stock) has none. */
export function counterFaces(c: PlacedObject): FlexFace[] {
  if (!c.sections?.length) return [];
  return counterSides(c).map((side) => ({
    host: { kind: 'counter', counter: c, side },
    from: toPlan(c, sidePoint(side, side.a)),
    to: toPlan(c, sidePoint(side, side.b)),
    normal: turn(side.axis === 'x' ? [side.out, 0] : [0, side.out], c.rot),
    out: RECIPES.counter.face / 1000,
  }));
}

/** Where a run stands on face f: m along the host's line from its `from`, its ends low to high. */
export interface OnFace {
  face: FlexFace;
  t0: number;
  t1: number;
}

/** Where a run lies by face f: `off`, how far its centre line is out from the line a frame on f stands on (m, along the
 *  face's normal; 0 on it), and its ends along the host's line from `from`, low to high (not held to the face). */
export interface ByFace extends OnFace {
  off: number;
}

/** Run t by face f (`ByFace`), or null when it is not parallel to the face. The one measure every mount reads: on the
 *  face (X13), the magnet (M4) and a frame carried with its host (K24). */
export function byFace(f: FlexFace, t: Pick<Textile, 'from' | 'to'>): ByFace | null {
  const [dx, dy] = [f.to[0] - f.from[0], f.to[1] - f.from[1]];
  const L = Math.hypot(dx, dy);
  if (L < EPS) return null;
  const out = (p: Point) => (p[0] - f.from[0]) * f.normal[0] + (p[1] - f.from[1]) * f.normal[1] - mountOffset(f);
  const off = out(t.from);
  if (Math.abs(off - out(t.to)) > EPS) return null;
  const along = (p: Point) => ((p[0] - f.from[0]) * dx + (p[1] - f.from[1]) * dy) / L;
  const [a, b] = [along(t.from), along(t.to)];
  return { face: f, off, t0: Math.min(a, b), t1: Math.max(a, b) };
}

/** Whether a stretch t0–t1 along face f overlaps its host's line. */
const overlapsFace = (f: FlexFace, t0: number, t1: number) => t1 > EPS && t0 < faceLength(f) - EPS && t1 - t0 > EPS;

/**
 * Byggeregel X13: whether run t stands against face f, and where along it. It does when it is parallel to the face
 * with its centre line half a frame out from the face, and overlaps the host along it (a frame may reach past a free
 * end, X19; how far is the room rule's to say). Null otherwise.
 */
export function onFace(f: FlexFace, t: Pick<Textile, 'from' | 'to'>): OnFace | null {
  const b = byFace(f, t);
  if (!b || Math.abs(b.off) > EPS || !overlapsFace(f, b.t0, b.t1)) return null;
  return { face: f, t0: b.t0, t1: b.t1 };
}

/**
 * Byggeregel M4, X13: the face among `faces` run t lies parallel to within `reach` (m) of, overlapping its host along
 * (the stretch held to the host): the nearest, then the one it overlaps most. Measured from the line a frame on the face
 * stands on, or with `host` from the host's own line (a wall's centre line). Null when none.
 */
export function nearestFace(faces: readonly FlexFace[], t: Pick<Textile, 'from' | 'to'>, reach: number, host = false): ByFace | null {
  let best: ByFace | null = null;
  for (const f of faces) {
    const b = byFace(f, t);
    if (!b) continue;
    const off = host ? b.off + mountOffset(f) : b.off;
    const [t0, t1] = [Math.max(0, b.t0), Math.min(faceLength(f), b.t1)];
    if (Math.abs(off) > reach + EPS || t1 - t0 <= EPS) continue;
    const better = !best || Math.abs(off) < Math.abs(best.off) - EPS || (Math.abs(Math.abs(off) - Math.abs(best.off)) <= EPS && t1 - t0 > best.t1 - best.t0);
    if (better) best = { face: f, off, t0, t1 };
  }
  return best;
}

/** Byggeregel X1: the face of run t (A: its left normal) that looks the way `normal` does: out from what it is mounted
 *  on. */
export function faceToward(t: Pick<Textile, 'from' | 'to'>, normal: Point): 'a' | 'b' {
  const [dx, dy] = [t.to[0] - t.from[0], t.to[1] - t.from[1]];
  return -dy * normal[0] + dx * normal[1] >= 0 ? 'a' : 'b';
}

/** Whether a textile face holds anything (fill or motif). */
export const hasFace = (f?: TextileFace): f is TextileFace => !!f && Object.keys(f).length > 0;

/** The faces of every system wall. */
export const wallFacesOf = (walls: readonly Wall[]): FlexFace[] => walls.flatMap(wallFaces);

/** The length of face f's host line, m. */
export const faceLength = (f: FlexFace) => (f.host.kind === 'wall' ? wallLength(f.host.wall) : (f.host.side.b - f.host.side.a) / 1000);
