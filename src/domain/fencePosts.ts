// Byggeregel V26 (Bjørn 8.12.2026): a fence never moves a takdrager's post. Where one stands in a fence's line (the beam
// frame along an open side runs over the fence on its own posts, 4 m apart), the fence's spans meet it: whole 2000
// spans up to it with the rest last beside it, then whole spans on again from it. The beams are laid without the fence
// (it carries none, domain/wallNeeds.ts), so the posts are known before the fence is laid.
import { onSpan, pointKey } from './grid';
import { samePoint } from './geom';
import { replaceWalls } from './replaceWalls';
import type { Point, Variant, Wall } from './types';
import { isFence } from './wallProducts';

/** The posts of `beamPosts` standing in `w`'s line between its ends. */
const postsIn = (w: Wall, beamPosts: readonly Point[]) =>
  beamPosts.filter((p) => onSpan(w.from, w.to, p) && !samePoint(p, w.from) && !samePoint(p, w.to)).sort((a, b) => a[0] - b[0] || a[1] - b[1]);

const same = (a: readonly Point[] = [], b: readonly Point[] = []) => a.length === b.length && a.every((p, i) => pointKey(p) === pointKey(b[i]));

/** The variant with every fence laid round the takdrager posts `beamPosts` standing in it (`Wall.posts`). */
export function fitFencePosts(v: Variant, beamPosts: Iterable<Point>): Variant {
  const all = [...beamPosts];
  const next = v.walls.map((w) => {
    if (!isFence(w)) return w;
    const posts = postsIn(w, all);
    if (same(posts, w.posts)) return w;
    const { posts: _drop, ...rest } = w;
    return posts.length ? { ...rest, posts } : rest;
  });
  return next.every((w, i) => w === v.walls[i]) ? v : replaceWalls(v, next);
}
