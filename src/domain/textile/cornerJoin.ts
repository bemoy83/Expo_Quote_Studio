// Byggeregler X7, X23: the corners between textile walls, for the plan's corner pill. Where the corner may be a seamless
// 92LTX (two free-standing walls with textile on both faces, the same height) the pill chooses between it and a 194;
// everywhere else the 194 is the only way, and the pill says why (Bjørn 8.12.2026). Nothing is stored about a corner
// but the choice (Textile.posts). Pure.
import { r3 } from '../geom';
import type { Point, Variant } from '../types';
import { same } from './corners';
import { textilePosts, type PostReason } from './posts';
import { frameTees, type FrameTee } from './tees';
import { RULES, type Rules } from '../../rules/rules';

const EPS = 1e-6;
const keyOf = (p: Point) => `${r3(p[0])},${r3(p[1])}`;

/** Byggeregler X7, X23: a corner where textile walls end: a 92LTX (`post` false) or a 194, and why the 194 is the only
 *  way (`forced`): a frame on a wall, a face without textile, unequal heights, a door's jamb, a T or a cross. */
export interface FreeCorner {
  at: Point;
  ids: string[];
  post: boolean;
  forced?: PostReason;
  /** A run's end in a T against a frame on a wall (X23, X11): the frame split there on a 194, or whole with the run
   *  standing against it. */
  frameTee?: FrameTee;
}

/** Every point where two or more textile walls end, on walls or foot plates, not on counters (Byggeregel X7, X23). */
export function freeCorners(v: Variant, rules: Rules = RULES): FreeCorner[] {
  const out = new Map<string, FreeCorner>();
  const runs = v.textiles.filter((t) => !t.counter);
  const posts = textilePosts(v);
  for (const t of runs) {
    for (const p of [t.from, t.to]) {
      const k = `${p[0]},${p[1]}`;
      if (out.has(k)) continue;
      const at = runs.filter((o) => same(o.from, p) || same(o.to, p));
      const ids = at.map((o) => o.id);
      if (ids.length < 2) continue;
      // A T, a cross or two in line meet only on a 194 (a 92LTX makes corners only)
      const dir = (o: (typeof at)[number]) => (Math.abs(o.to[0] - o.from[0]) > EPS ? 'h' : 'v');
      const tee = at.length > 2 || dir(at[0]) === dir(at[1]);
      const post = posts.get(keyOf(p));
      const forced = post?.forced ?? (tee ? 'tee' : undefined);
      out.set(k, { at: p, ids, post: !!post, ...(forced ? { forced } : {}) });
    }
  }
  // A T against a frame on a wall: its run's end, where the frame is split or could be (X23, X11)
  for (const x of frameTees(v, rules)) {
    const k = `${x.at[0]},${x.at[1]}`;
    if (!out.has(k)) out.set(k, { at: x.at, ids: [x.id], post: !x.whole, frameTee: x });
  }
  return [...out.values()];
}
