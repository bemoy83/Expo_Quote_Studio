// Byggeregel X7: where two textile walls meet in a 92LTX corner. Two free-standing runs with textile on both faces whose
// ends meet at a right angle at the same height share a corner post there (Bjørn 8.12.2026: perfect-corner only where
// the corner is seen from outside too; every other corner is a 194, posts.ts); a 92LTX makes corners, never a T.
// Read from where the runs stand, never stored. Pure, and free of how a run is mounted (mounts.ts uses it).
import type { FreeTextile, Point, Variant } from '../types';
import { postAt } from './posts';
import { nodeEnds } from './mounts';
import { samePoint } from '../geom';

const EPS = 1e-6;
export const same = (p: Point, q: Point) => samePoint(p, q, EPS);

const isHorizontal = (t: Pick<FreeTextile, 'from' | 'to'>) => Math.abs(t.from[1] - t.to[1]) < EPS;

/** Along-axis interval of a run, low to high, and the fixed coordinate. */
export function span(t: Pick<FreeTextile, 'from' | 'to'>): { h: boolean; c: number; lo: number; hi: number } {
  const h = isHorizontal(t);
  const i = h ? 0 : 1;
  return { h, c: t.from[h ? 1 : 0], lo: Math.min(t.from[i], t.to[i]), hi: Math.max(t.from[i], t.to[i]) };
}

/** How two axis-aligned segments touch: not at all, at a single point, or along a stretch (in line). */
export function contact(a: Pick<FreeTextile, 'from' | 'to'>, b: Pick<FreeTextile, 'from' | 'to'>): { kind: 'none' } | { kind: 'point'; p: Point } | { kind: 'line'; touchOnly: boolean } {
  const s = span(a);
  const o = span(b);
  if (s.h === o.h) {
    if (Math.abs(s.c - o.c) > EPS || o.lo > s.hi + EPS || o.hi < s.lo - EPS) return { kind: 'none' };
    return { kind: 'line', touchOnly: Math.abs(o.lo - s.hi) < EPS || Math.abs(o.hi - s.lo) < EPS };
  }
  // Perpendicular: they meet where a's fixed coordinate crosses b's interval and the other way round
  if (o.c < s.lo - EPS || o.c > s.hi + EPS || s.c < o.lo - EPS || s.c > o.hi + EPS) return { kind: 'none' };
  return { kind: 'point', p: s.h ? [o.c, s.c] : [s.c, o.c] };
}

export const isEnd = (t: Pick<FreeTextile, 'from' | 'to'>, p: Point) => same(t.from, p) || same(t.to, p);

/** A run's ends that meet another run's end at a right angle, with the direction the other run leaves the corner. */
export interface CornerEnds {
  from?: Point;
  to?: Point;
}

type V = Pick<Variant, 'textiles' | 'walls' | 'objects'>;
type Cache = WeakMap<readonly FreeTextile[], { walls: Variant['walls']; objects: Variant['objects']; out: Map<string, CornerEnds> }>;
const cache92: Cache = new WeakMap();
const cacheAll: Cache = new WeakMap();

/** Every run's ends that meet another run's end at a right angle, with or (`posts`) without those at a 194. */
function meetings(v: V, posts: boolean): Map<string, CornerEnds> {
  const cache = posts ? cacheAll : cache92;
  const hit = cache.get(v.textiles);
  if (hit && hit.walls === v.walls && hit.objects === v.objects) return hit.out;
  const out = new Map<string, CornerEnds>();
  cache.set(v.textiles, { walls: v.walls, objects: v.objects, out });
  // Read where the runs were drawn (a frame on a wall along the wall's line), so a run drawn to a frame's end meets it
  const drawn = nodeEnds(v);
  // A frame on a counter is never in a corner (Byggeregel K24): it lies on the outside
  const runs = v.textiles.filter((t) => !t.counter).map((t) => ({ ...t, ...drawn.get(t.id) }));
  for (const t of runs) {
    const ends: CornerEnds = {};
    for (const o of runs) {
      if (o.id === t.id) continue;
      const c = contact(t, o);
      if (c.kind !== 'point') continue;
      const away = (p: Point): Point => {
        const far = same(o.from, p) ? o.to : o.from;
        const L = Math.hypot(o.to[0] - o.from[0], o.to[1] - o.from[1]) || 1;
        return [(far[0] - p[0]) / L, (far[1] - p[1]) / L];
      };
      // A 194 stands there instead (Byggeregel X23): chosen, a door's jamb, or a corner that may not be a 92LTX (a frame
      // on a wall, a face without textile, unequal heights)
      if (!posts && postAt(v, c.p)) continue;
      // Byggeregel X24: a loose end is not joined
      const loose = (x: typeof t) => (['from', 'to'] as const).some((e) => same(x[e], c.p) && x.loose?.includes(e));
      if (loose(t) || loose(o)) continue;
      if (same(t.from, c.p) && isEnd(o, c.p)) ends.from = away(c.p);
      if (same(t.to, c.p) && isEnd(o, c.p)) ends.to = away(c.p);
    }
    out.set(t.id, ends);
  }
  return out;
}

/** Every run's ends in a 92LTX corner; the same map as long as the textiles and walls are the same. */
export const cornerEnds = (v: V): Map<string, CornerEnds> => meetings(v, false);

/** Every run's ends joined to another run's end at a right angle, on a 92LTX or a 194 (X7, X23): what a corner group
 *  is made of, whatever profile stands in the corner. */
export const joinedEnds = (v: V): Map<string, CornerEnds> => meetings(v, true);

/** Byggeregel X7: textile wall `id` and every one joined to it through 92LTX corners, one after another (an L, a U). As
 *  only frames of the same height are joined, they change height together (X14). */
export function cornerGroup(v: V, id: string): string[] {
  const ends = cornerEnds(v);
  const out = [id];
  for (let i = 0; i < out.length; i++) {
    const t = v.textiles.find((x) => x.id === out[i]);
    if (!t) continue;
    const at = [ends.get(t.id)?.from && t.from, ends.get(t.id)?.to && t.to].filter((p): p is Point => !!p);
    for (const o of v.textiles) if (!out.includes(o.id) && at.some((p) => isEnd(o, p))) out.push(o.id);
  }
  return out;
}
