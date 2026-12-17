// Byggeregel X2, X19: where a frame on a wall really ends, from the project's rules. A frame end that stops against a
// post, or at a point of the stand's 500 grid where Fin ends it (X9), stands half the side deduction and the air in
// from there (X2); an end that does not (gross past a free wall end, a cut end, Fri) stands where it is drawn. The sketch stores the frame with the app's default inset
// (`MOUNT_INSET`, the span it fills is the stored frame and that much), so a changed side or air on Kostgrunnlag ›
// Regler moves every end at a post and nothing else (Bjørn 29.11.2026: the rules never say two things). The calc
// reads the stand through this, so the plan, 3D, the picking list and the quote see the same frame. Pure.
import { frameInset } from '../../foga/recipes';
import type { Rules } from '../../rules/rules';
import { wallDirection } from '../grid';
import type { Point, Textile, Variant, Wall } from '../types';
import { joinedEnds } from './corners';
import { onGrid, wallPosts } from './fixings';
import { MOUNT_INSET, mountOf } from './mounts';
import { postEnds } from './posts';
import { EPS } from '../geom';
const r6 = (x: number) => Math.round(x * 1e6) / 1e6 + 0;

/** The variant with every frame on a wall ending where the rules put it; the same variant when they agree with the
 *  sketch's default (nothing moves). Running it twice changes nothing more. */
export function asBuilt<V extends Pick<Variant, 'textiles' | 'walls' | 'stand' | 'objects'>>(v: V, rules: Rules): V {
  const d = frameInset(rules.textile.inFrame) / 1000 - MOUNT_INSET;
  if (Math.abs(d) < EPS) return v;
  // An end joined to another run (a 194 or 92LTX) stands where the node puts it, not at a post
  const corners = joinedEnds(v);
  const posts = new Map<string, number[]>();
  const postsOf = (w: Wall) => posts.get(w.id) ?? posts.set(w.id, wallPosts(v as unknown as Variant, w)).get(w.id)!;
  let moved = false;
  const textiles = v.textiles.map((t): Textile => {
    const m = mountOf(v.walls, t);
    if (!m) return t;
    const w = m.wall;
    const [dx, dy] = wallDirection(w);
    const along = (p: Point) => (p[0] - w.from[0]) * dx + (p[1] - w.from[1]) * dy;
    const sign = along(t.to) >= along(t.from) ? 1 : -1;
    // At a post, or on the stand's 500 grid inside the wall where Fin ends a span (X9: a standard length there too)
    const atPost = (u: number) => postsOf(w).some((p) => Math.abs(p - u) < EPS) || Math.abs(onGrid(w, u) - u) < EPS;
    const c = corners.get(t.id);
    // An end at a 194 (a door's jamb, a T) stands against the post's face, wherever the rules put a post end (X23)
    const pe = postEnds(v as unknown as Variant, t);
    // From each end, inward along the run: the span it fills ends MOUNT_INSET further out
    const shift = (p: Point, inward: 1 | -1, corner: unknown): Point => {
      if (corner || !atPost(along(p) - inward * MOUNT_INSET)) return p;
      moved = true;
      return [r6(p[0] + inward * d * dx), r6(p[1] + inward * d * dy)];
    };
    const from = shift(t.from, sign as 1 | -1, c?.from ?? pe.from);
    const to = shift(t.to, -sign as 1 | -1, c?.to ?? pe.to);
    return from === t.from && to === t.to ? t : { ...t, from, to };
  });
  return moved ? { ...v, textiles } : v;
}
