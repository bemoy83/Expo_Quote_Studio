// Byggeregel X23: the 194 post, a four-way coupling point for textile walls (Bjørn 6.12.2026). Where two textile walls
// meet at a right angle they share a 92LTX, the textile running seamless round the outside. Where that is not wanted,
// or where a door's jamb is the corner (a 92LTX has only textile slots, so hinges and header have nothing to hold), a
// 194 stands there instead: 40 × 40 with a Flex channel and a whole flat face on each side, as tall as the textile, no
// foot. Each frame ends against its face and is bolted to it (two through bolts, each in a 505), as the door's header.
import { RECIPES, doorOpening } from '../../foga/recipes';
import { nodeReach } from '../../foga/nodes';
import { dirOf, leftOf, pointOut, r3 } from '../geom';
import type { Point, Textile, Variant } from '../types';

const keyOf = (p: Point) => `${r3(p[0])},${r3(p[1])}`;

/** The opening between a textile door's jambs, m. */
export const openingWidth = () => doorOpening(RECIPES.textileDoor) / 1000;

/** From a jamb's drawn point to the opening, m: the reach of the upright standing on it, from its node point to its
 *  face (foga/nodes.ts; 43TX, 94 or 194 alike: 20, Bjørn 6.12.2026: the door module is 1000 c/c between drawn points). */
export const cornerJamb = () => nodeReach({ profile: RECIPES.textileFrame.profile, turns: 0 }, [1, 0]) / 1000;

/** The door module between drawn points, m: the opening and half a profile at each jamb (1000 c/c). */
export const doorModule = () => r3(openingWidth() + 2 * cornerJamb());

/** The way out of run t at its end `end`. */
export const endOut = (t: Pick<Textile, 'from' | 'to'>, end: 'from' | 'to'): Point => {
  const d = dirOf(t);
  return end === 'to' ? d : [-d[0], -d[1]];
};

/** The line a door on run t's end runs along, away from the run: on out of the end, or turned a quarter left (`turn`
 *  1) or right (−1) there, in a corner. */
export const doorOut = (t: Pick<Textile, 'from' | 'to'>, d: { end: 'from' | 'to'; turn?: 0 | 1 | -1 }): Point => {
  const u = endOut(t, d.end);
  const l = leftOf(u);
  return d.turn === 1 ? l : d.turn === -1 ? [-l[0], -l[1]] : u;
};

/** Where each door's jambs are drawn: the run's end, and one module out along the door's line. */
function jambPoints(runs: readonly Textile[]): Point[] {
  const M = doorModule();
  return runs.flatMap((t) =>
    (t.doors ?? []).flatMap((d) => {
      const p = t[d.end];
      return [p, pointOut(p, doorOut(t, d), M)];
    }),
  );
}

const cache = new WeakMap<readonly Textile[], Map<string, { p: Point; ends: number }>>();

/**
 * Byggeregel X23: where the 194 posts stand, by point: where two or more textile walls end (a corner), and a run ending
 * there has chosen one (`Textile.posts`) or a door's jamb is there. Frames on counters never meet one (K24).
 */
export function textilePosts(v: Pick<Variant, 'textiles'>): Map<string, { p: Point; ends: number }> {
  const hit = cache.get(v.textiles);
  if (hit) return hit;
  const runs = v.textiles.filter((t) => !t.counter);
  const ends = new Map<string, number>();
  for (const t of runs) for (const p of [t.from, t.to]) ends.set(keyOf(p), (ends.get(keyOf(p)) ?? 0) + 1);
  const want = new Map<string, Point>();
  for (const t of runs) for (const e of t.posts ?? []) want.set(keyOf(t[e]), t[e]);
  for (const p of jambPoints(runs)) want.set(keyOf(p), p);
  const out = new Map<string, { p: Point; ends: number }>();
  for (const [k, p] of want) {
    const n = ends.get(k) ?? 0;
    if (n >= 2) out.set(k, { p, ends: n });
  }
  cache.set(v.textiles, out);
  return out;
}

/** Is a 194 standing at p? */
export const postAt = (v: Pick<Variant, 'textiles'>, p: Point) => textilePosts(v).has(keyOf(p));

/** A run's ends at a 194 post, with how many runs end there (they share it). */
export function postEnds(v: Pick<Variant, 'textiles'>, t: Pick<Textile, 'from' | 'to'>): { from: number; to: number } {
  const posts = textilePosts(v);
  return { from: posts.get(keyOf(t.from))?.ends ?? 0, to: posts.get(keyOf(t.to))?.ends ?? 0 };
}

/** Is the 194 at p forced by a door's jamb (it cannot be a 92LTX there)? */
export const doorPostAt = (v: Pick<Variant, 'textiles'>, p: Point) => jambPoints(v.textiles.filter((t) => !t.counter)).some((q) => keyOf(q) === keyOf(p));

/** Byggeregel X23: a 194 at the corner p (`on`), or the seamless 92LTX again: set on every run ending there. */
export function setTextilePost(v: Variant, p: Point, on: boolean): Variant {
  const k = keyOf(p);
  return {
    ...v,
    textiles: v.textiles.map((t) => {
      const here = (['from', 'to'] as const).filter((e) => keyOf(t[e]) === k);
      if (!here.length) return t;
      const rest = (t.posts ?? []).filter((e) => !here.includes(e));
      const posts = on ? [...rest, ...here] : rest;
      const { posts: _p, ...base } = t;
      return posts.length ? { ...base, posts } : base;
    }),
  };
}
