// Byggeregel X24 «Løs opp» (Bjørn 10.12.2026: as a counter's coupling let go, two things that move on their own): the
// frame that yields at a corner or a T is moved off, its drawn length kept, as far as it would otherwise stand in from
// its end (calc/textile/ends.ts reads the loose end: against the other's face, or clear of its foot plate). It then
// meets nothing, so it moves on its own. Where something around stops it moving (a wall, another run, the stand's
// edge), its end stays loose there instead and the frame is built shorter. Frames on two system walls cannot move off
// their walls: theirs stay loose, and placeFrames moves the one on the shorter wall (X10).
import { dirOf, onStand } from '../../domain/geom';
import { freeCorners, setLoose, type FreeCorner } from '../../domain/textile/cornerJoin';
import { blocked } from '../../domain/textile/free';
import { freeTextiles } from '../../domain/textile/mounts';
import { textilePosts } from '../../domain/textile/posts';
import type { Point, Textile, Variant } from '../../domain/types';
import type { Rules } from '../../rules/rules';
import { frameInset } from '../../foga/recipes';
import { runEnds } from './ends';
import { placeFrames } from './placement';

const EPS = 1e-6;
const r6 = (x: number) => Math.round(x * 1e6) / 1e6;

/** Corner c let go (X24): the frame that yields moved off with its length kept, else loose where it stands. */
export function loosenCorner(v: Variant, rules: Rules, c: Pick<FreeCorner, 'at' | 'ends'>, yielder?: string): Variant {
  const loose = setLoose(v, c, true, yielder);
  const ends = runEnds(loose, rules, placeFrames(loose, rules));
  const gap = frameInset(rules.textile.inFrame) / 1000;
  let out = loose;
  const near = (p: Point) => Math.hypot(p[0] - c.at[0], p[1] - c.at[1]) < 0.1;
  for (const t of freeTextiles(loose)) {
    // Only the ends let go here: a loose end elsewhere, already stopped, stays as it is
    for (const e of (t.loose ?? []).filter((x) => near(t[x]))) {
      const end = ends.get(t.id)?.[e];
      if (!end || end.kind !== 'stop') continue;
      // Off the point along itself, by what it would otherwise stand in more than a free end does
      const d = end.trim - gap;
      const u = dirOf(t);
      const s = e === 'from' ? d : -d;
      const at = (p: Point): Point => [r6(p[0] + u[0] * s), r6(p[1] + u[1] * s)];
      const { loose: _l, ...base } = t;
      const moved: Textile = { ...base, from: at(t.from), to: at(t.to) };
      const others = freeTextiles(out).filter((x) => x.id !== t.id);
      if (d < EPS || !onStand(v.stand, moved.from, moved.to) || blocked(out, rules, moved, others)) continue;
      // Moved: nothing meets there any more, so no end there is loose
      const next = {
        ...out,
        textiles: out.textiles.map((x) => {
          if (x.id === t.id) return moved;
          const mine = c.ends.filter((y) => y.id === x.id && near(x[y.e])).map((y) => y.e);
          if (!mine.length || !x.loose) return x;
          const left = x.loose.filter((y) => !mine.includes(y));
          const { loose: _x, ...rest } = x;
          return left.length ? { ...rest, loose: left } : rest;
        }),
      };
      // Unless it lands on the other's line (a free end stands in 20, as deep as half a frame, so against a face its
      // end lies there): it would couple again, so it keeps its loose end where it now stands
      const p = moved[e];
      const meets = (q: Point) => Math.hypot(q[0] - p[0], q[1] - p[1]) < EPS;
      const again = freeCorners(next).some((k) => k.ends.some((y) => y.id === t.id && y.e === e)) || [...textilePosts(next).values()].some((x) => meets(x.p));
      out = again ? { ...out, textiles: out.textiles.map((x) => (x.id === t.id ? { ...moved, loose: t.loose } : x)) } : next;
    }
  }
  return out;
}

/** The coupling points of free-standing frame `id` that may be let go (X24): corners and T's, not a door's jamb. */
export const frameCouplings = (v: Variant, id: string): FreeCorner[] => freeCorners(v).filter((c) => !c.loose && c.canLoose && c.ends.some((x) => x.id === id));

/**
 * Byggeregel M5, X24 «Løsne» on a free-standing frame (Bjørn 10.12.2026: one function, two ways in): every coupling of
 * the frame let go at once, as «Løs opp» lets one go, the frame itself yielding at each (in a T it meets in the middle
 * of a wall; where it runs through a T, the branch yields). It then stands on its own, free to be moved.
 */
export function loosenFrame(v: Variant, rules: Rules, id: string): Variant {
  let out = v;
  const done = new Set<string>();
  for (let guard = 0; guard < 8; guard++) {
    const c = frameCouplings(out, id).find((x) => !done.has(`${x.at[0]},${x.at[1]}`));
    if (!c) break;
    done.add(`${c.at[0]},${c.at[1]}`);
    out = loosenCorner(out, rules, c, id);
  }
  return out;
}
