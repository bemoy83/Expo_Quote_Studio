// Byggeregel X23: the 194 post, a four-way coupling point for textile walls (Bjørn 6.12.2026). Where two textile walls
// meet at a right angle with the corner's outside seen, they share a 92LTX, the textile running seamless round it.
// Where the corner is seen only from inside, in a T or a cross, or where a door's jamb is the corner (a 92LTX has only textile slots, so hinges and header have nothing to hold), a
// 194 stands there instead: 40 × 40 with a Flex channel and a whole flat face on each side, as tall as the textile, no
// foot. Each frame ends against its face and is bolted to it (two through bolts, each in a 505), as the door's header.
import { RECIPES, doorOpening } from '../../foga/recipes';
import { nodeReach } from '../../foga/nodes';
import { dirOf, EPS, EPS_EXACT, leftOf, r3 } from '../geom';
import type { Point, Textile, Variant, Wall } from '../types';
import { hasFabric } from './fill';
import { builtEnds, freeTextiles, mountOf, nodeEnds, outFace } from './mounts';
import { doorShift, wallAcross } from './doorShift';
import type { End, PerEnd } from '../ends';

const keyOf = (p: Point) => `${r3(p[0])},${r3(p[1])}`;

/** The opening between a textile door's jambs, m. */
export const openingWidth = () => doorOpening(RECIPES.textileDoor) / 1000;

/** From a jamb's drawn point to the opening, m: the reach of the upright standing on it, from its node point to its
 *  face (foga/nodes.ts; 43TX, 94 or 194 alike: 20, Bjørn 6.12.2026: the door module is 1000 c/c between drawn points). */
export const cornerJamb = () => nodeReach({ profile: RECIPES.textileFrame.profile, turns: 0 }, [1, 0]) / 1000;

/** The door module between drawn points, m: the opening and half a profile at each jamb (1000 c/c). */
export const doorModule = () => r3(openingWidth() + 2 * cornerJamb());

/** The way out of run t at its end `end`. */
export const endOut = (t: Pick<Textile, 'from' | 'to'>, end: End): Point => {
  const d = dirOf(t);
  return end === 'to' ? d : [-d[0], -d[1]];
};

/** The line a door on run t's end runs along, away from the run: on out of the end, or turned a quarter left (`turn`
 *  1) or right (−1) there, in a corner. */
export const doorOut = (t: Pick<Textile, 'from' | 'to'>, d: { end: End; turn?: 0 | 1 | -1 }): Point => {
  const u = endOut(t, d.end);
  const l = leftOf(u);
  return d.turn === 1 ? l : d.turn === -1 ? [-l[0], -l[1]] : u;
};

/** Where each door's jambs are drawn: its two points. */
const jambPoints = (v: Partial<Pick<Variant, 'textileDoors'>>): Point[] => (v.textileDoors ?? []).flatMap((d) => [d.from, d.to]);

/** Why a corner cannot be a 92LTX and gets a 194 (Byggeregel X7, X23), or null where the seamless 92LTX may stand. */
export type PostReason = 'inside' | 'height' | 'door' | 'tee';

/** Stands run t against a system wall's face (a frame on a wall, X13)? */
const onWall = (walls: readonly Wall[], t: Pick<Textile, 'from' | 'to'>) => !!mountOf(walls, t);

const perpendicular = (a: Pick<Textile, 'from' | 'to'>, b: Pick<Textile, 'from' | 'to'>) => {
  const [p, q] = [dirOf(a), dirOf(b)];
  return Math.abs(p[0] * q[0] + p[1] * q[1]) < EPS;
};

/** The face of run t on the outside of the corner it makes with a run leaving point p toward `far`: the face turned
 *  away from that run. */
const outerFace = (t: Pick<Textile, 'from' | 'to'>, p: Point, far: Point): 'a' | 'b' => {
  const l = leftOf(dirOf(t));
  return (far[0] - p[0]) * l[0] + (far[1] - p[1]) * l[1] > 0 ? 'b' : 'a';
};

/** Is face f of run t seen: textile on it, and not turned to the wall it is mounted on (X13). */
function seen(walls: readonly Wall[], t: Textile, f: 'a' | 'b'): boolean {
  if (!hasFabric(t[f]?.fill ?? 'print')) return false;
  const m = mountOf(walls, t);
  return !m || outFace(t, m.wall, m.side) === f;
}

/**
 * Byggeregel X7, X23 (Bjørn 12.12.2026): two runs ending in a right angle share a seamless 92LTX where the outside of
 * the corner is seen: each run has textile on its face turned away from the other, and that face is not against a
 * wall. A corner seen only from inside (frames in a system walls' inner corner, a frame running out from a frame on a
 * wall, faces without textile outside) gets a 194, and so do unequal heights (as tall as the lower one: it only links
 * the two). Null where the 92LTX may stand. `fa`, `fb`: each run's far end, as drawn.
 */
function cornerReason(walls: readonly Wall[], p: Point, a: Textile, fa: Point, b: Textile, fb: Point): PostReason | null {
  if (!perpendicular(a, b)) return null;
  if (!seen(walls, a, outerFace(a, p, fb)) || !seen(walls, b, outerFace(b, p, fa))) return 'inside';
  if ((a.height ?? null) !== (b.height ?? null)) return 'height';
  return null;
}

export interface TextilePost {
  /** Where it stands: the node of the runs' centre lines (a frame on a wall stands half a post and half a frame out
   *  from the wall's line, so a 194 between it and another run stands there, not on the drawn point). */
  p: Point;
  ends: number;
  /** Why it is a 194 and not a 92LTX: the engine's choice (Bjørn 9.12.2026, no switch); omitted for the two pieces of a
   *  run split by a T whose branch has gone (`Textile.posts`). */
  forced?: PostReason;
}

type V = Pick<Variant, 'textiles' | 'walls' | 'objects'> & Partial<Pick<Variant, 'textileDoors'>>;
const cache = new WeakMap<
  readonly Textile[],
  { walls: readonly Wall[]; objects: Variant['objects']; doors: Variant['textileDoors']; out: Map<string, Post> }
>();

/** Where two lines cross: through a along u, and through b along w; null when parallel. */
function crossing(a: Point, u: Point, b: Point, w: Point): Point | null {
  const det = u[0] * -w[1] + w[0] * u[1];
  if (Math.abs(det) < EPS_EXACT) return null;
  const s = ((b[0] - a[0]) * -w[1] + w[0] * (b[1] - a[1])) / det;
  return [r3(a[0] + u[0] * s), r3(a[1] + u[1] * s)];
}

/**
 * Byggeregel X23: where the 194 posts stand, by the point the runs were drawn to (nodeEnds, Bjørn 8.12.2026: coupled by
 * what is drawn, never by where a profile happens to stand): where two or more textile walls end (a corner), and a run
 * ending there was split by a T (`Textile.posts`), a door's jamb is there, or the corner may not be a 92LTX
 * (`cornerReason`). Frames on counters never meet one (K24).
 */
export function textilePosts(v: V): Map<string, TextilePost> {
  return new Map([...posts(v)].map(([k, { ids: _ids, meets: _m, ...x }]) => [k, x]));
}

/** A post with the runs ending at it, and which end of each. */
type Post = TextilePost & { ids: string[]; meets: { id: string; e: End }[] };

function posts(v: V): Map<string, Post> {
  const hit = cache.get(v.textiles);
  if (hit && hit.walls === v.walls && hit.objects === v.objects && hit.doors === v.textileDoors) return hit.out;
  const drawn = nodeEnds(v);
  // Where the free runs are built (a door drawn to a wall moves one back, doorShift.ts)
  const built = builtEnds(v);
  const runs = v.textiles.filter((t) => !t.counter);
  const end = (t: Textile, e: End) => drawn.get(t.id)?.[e] ?? t[e];
  const at = new Map<string, { t: Textile; e: End }[]>();
  // Byggeregel X24: a loose end couples to nothing, and no post stands for it
  for (const t of runs)
    for (const e of ['from', 'to'] as const) if (!t.loose?.includes(e)) at.set(keyOf(end(t, e)), [...(at.get(keyOf(end(t, e))) ?? []), { t, e }]);
  const want = new Map<string, PostReason | null>();
  for (const t of runs) for (const e of (t.posts ?? []).filter((x) => !t.loose?.includes(x))) want.set(keyOf(end(t, e)), null);
  for (const [k, here] of at) {
    if (here.length < 2) continue;
    const [a, b] = [here[0].t, here[1].t];
    // Three or more ends: a T or a cross, always on a 194 (a 92LTX makes corners only); two in line only where one is set
    if (here.length > 2 || !perpendicular(a, b)) {
      if (here.length > 2 || want.has(k)) want.set(k, 'tee');
      continue;
    }
    // A corner of two: the engine alone chooses (X7). A 194 mark from a T (`Textile.posts`) counts only in line, so one
    // carried along by a frame that has left the T (a room moved out of a corner, Bjørn 13.12.2026) does not stay
    want.delete(k);
    const far = (x: { t: Textile; e: End }) => end(x.t, x.e === 'from' ? 'to' : 'from');
    const why = cornerReason(v.walls, end(a, here[0].e), a, far(here[0]), b, far(here[1]));
    if (why) want.set(k, why);
  }
  for (const p of jambPoints(v)) want.set(keyOf(p), 'door');
  // A door is a coupling like a wall (Bjørn 9.12.2026: the app recognises a coupled corner, whatever meets there): where
  // a frame that cannot be its jamb (one on a system wall) ends at a door's point, the 194 there is shared by both
  const doorNodes = doorPostNodes(v);
  for (const [k] of doorNodes) if ((at.get(k) ?? []).some((x) => onWall(v.walls, x.t))) want.set(k, 'door');
  // Byggeregel M7: a door's point where one free run ends at a right angle to it: the door couples to the side of the run's end
  // profile turned toward it, a channel like any other (X21), unless textile is on that side, its groove kept free
  // for mounting (Bjørn 15.12.2026). Then the door stands its own 194 there, shared with the run, where it is built.
  // In line the door couples to the end channel, which never carries textile: the run's end is the jamb
  const corners = new Set<string>();
  for (const d of v.textileDoors ?? []) {
    for (const [p, far] of [
      [d.from, d.to],
      [d.to, d.from],
    ]) {
      const q = doorNodes.get(keyOf(p));
      const k = q ? keyOf(q) : keyOf(p);
      const here = at.get(k) ?? [];
      const t = here[0]?.t;
      if (here.length !== 1 || onWall(v.walls, t) || !perpendicular(d, t)) continue;
      const toward = outerFace(t, p, far) === 'a' ? 'b' : 'a';
      if (hasFabric(t[toward]?.fill ?? 'print')) {
        corners.add(k);
        want.set(k, 'door');
      }
    }
  }
  const out = new Map<string, Post>();
  for (const [k, forced] of want) {
    const here = at.get(k) ?? [];
    const door = doorNodes.get(k);
    if (here.length < 2 && !corners.has(k) && !(door && here.length && here.every((x) => onWall(v.walls, x.t)))) continue;
    // The node: where the centre lines of a frame on a wall and the run it meets cross; else the drawn point
    const mounted = here.filter((x) => onWall(v.walls, x.t));
    // The run meeting it at an angle (the other piece of a frame split by a T lies in line with it)
    const other = (mounted.length ? here.find((x) => x !== mounted[0] && perpendicular(x.t, mounted[0].t)) : undefined) ?? here.find((x) => x !== mounted[0]);
    const node =
      mounted.length && other ? crossing(mounted[0].t[mounted[0].e], dirOf(mounted[0].t), (built.get(other.t.id) ?? other.t)[other.e], dirOf(other.t)) : null;
    const p = node ?? door ?? (mounted.length ? mounted[0].t[mounted[0].e] : end(here[0].t, here[0].e));
    out.set(k, { p, ends: here.length, ids: here.map((x) => x.t.id), meets: here.map((x) => ({ id: x.t.id, e: x.e })), ...(forced ? { forced } : {}) });
  }
  cache.set(v.textiles, { walls: v.walls, objects: v.objects, doors: v.textileDoors, out });
  return out;
}

/** Where each door's points are built, by key: the drawn point, or the 194 against the wall a point drawn to a system
 *  wall's line stands on (X23, doorShift.ts). */
function doorPostNodes(v: V): Map<string, Point> {
  const out = new Map<string, Point>();
  if (!v.textileDoors?.length) return out;
  const runs = freeTextiles(v);
  for (const d of v.textileDoors) {
    const u = dirOf(d);
    const shift = doorShift(v, runs, d);
    for (const [p, o] of [
      [d.from, [-u[0], -u[1]]],
      [d.to, u],
    ] as [Point, Point][]) {
      // The other point is built moved back with the door, where its 194 then stands
      const q = shift && wallAcross(v, p, o) ? shift.post : p;
      const at: Point = shift && q === p ? [p[0] + shift.s[0], p[1] + shift.s[1]] : q;
      out.set(keyOf(q), [r3(at[0]), r3(at[1])]);
    }
  }
  return out;
}

/** Is a 194 standing at drawn point p? */
export const postAt = (v: V, p: Point) => posts(v).has(keyOf(p));

/** The 194 at drawn point p: where it stands and the runs ending at it (X23). */
export const postOn = (v: V, p: Point): { p: Point; ids: string[] } | undefined => posts(v).get(keyOf(p));

/** A run's ends at a 194 post, with how many runs end there (they share it). */
export function postEnds(v: V, t: Pick<Textile, 'id' | 'from' | 'to'>): PerEnd<number> {
  const all = posts(v);
  const d = nodeEnds(v).get(t.id) ?? t;
  return { from: all.get(keyOf(d.from))?.ends ?? 0, to: all.get(keyOf(d.to))?.ends ?? 0 };
}

/** Where the 194 at run t's end `e` stands, if there is one there (X23). */
export function postNode(v: V, t: Pick<Textile, 'id' | 'from' | 'to'>, e: End): Point | null {
  const d = nodeEnds(v).get(t.id) ?? t;
  return posts(v).get(keyOf(d[e]))?.p ?? null;
}

/** The runs ending at each 194, by id (X23). */
export const postRuns = (v: V): { p: Point; ids: string[] }[] => [...posts(v).values()].map(({ p, ids }) => ({ p, ids }));

/** Every 194 with its drawn point's key and the run ends at it, which end of each (X23). */
export const postMeets = (v: V): { key: string; meets: { id: string; e: End }[] }[] => [...posts(v)].map(([key, x]) => ({ key, meets: x.meets }));
