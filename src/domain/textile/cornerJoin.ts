// Byggeregler X7, X23, X24: the points where textile walls are coupled, for the plan's corner pill: corners, T's and
// crosses, free-standing or on system walls. The engine chooses what stands there (a 92LTX or a 194, posts.ts); the
// pill only says what it is and why, and offers one switch for every coupling: «Løs opp» (Bjørn 9.12.2026), where one
// frame then stands against the other's face, and «Koble» to couple it again. Nothing is stored about a corner but the
// loose ends (`Textile.loose`). Pure.
import { dirOf, dot, r3 } from '../geom';
import type { Point, Textile, Variant } from '../types';
import { textilePosts, type PostReason } from './posts';
import { looseWallCorners, nodeEnds, standsFree, wallTextiles, withOnWall } from './mounts';
import { teeAt } from './tees';
import type { End } from '../ends';

const keyOf = (p: Point) => `${r3(p[0])},${r3(p[1])}`;
type Meet = { id: string; e: End };

/** Byggeregler X7, X23, X24: a point where textile walls meet: a 92LTX (`post` false) or a 194, why the 194 is the only
 *  way (`forced`), or chosen loose; and the run ends there. */
export interface FreeCorner {
  at: Point;
  ids: string[];
  ends: Meet[];
  post: boolean;
  forced?: PostReason;
  /** Chosen loose (X24): nothing couples there. */
  loose?: boolean;
  /** The switch may loosen or couple it: not where a door's jamb is (Bjørn 9.12.2026: built, not offered yet). */
  canLoose: boolean;
}

/** Every point where two or more textile walls are coupled, or one is loose, on walls or foot plates, not on counters
 *  (Byggeregler X7, X23, X24). */
export function freeCorners(v: Variant): FreeCorner[] {
  const out = new Map<string, FreeCorner>();
  const runs = v.textiles.filter((t) => !t.counter);
  const byId = new Map(runs.map((t) => [t.id, t]));
  const posts = textilePosts(v);
  const nodes = nodeEnds(v);
  const doors = new Set((v.textileDoors ?? []).flatMap((d) => [keyOf(d.from), keyOf(d.to)]));
  const isLoose = (x: Meet) => !!byId.get(x.id)?.loose?.includes(x.e);
  // Coupled: the ends meeting at each node
  const at = new Map<string, { p: Point; ends: Meet[] }>();
  for (const t of runs) {
    for (const e of ['from', 'to'] as const) {
      if (t.loose?.includes(e)) continue;
      const p = nodes.get(t.id)?.[e] ?? t[e];
      const k = keyOf(p);
      at.set(k, { p: at.get(k)?.p ?? p, ends: [...(at.get(k)?.ends ?? []), { id: t.id, e }] });
    }
  }
  const out$ = (x: Meet) => {
    const t = byId.get(x.id)!;
    const d = dirOf(t);
    return x.e === 'to' ? d : ([-d[0], -d[1]] as Point);
  };
  for (const [k, { p, ends }] of at) {
    if (ends.length < 2) continue;
    // A T, a cross or two in line meet only on a 194 (a 92LTX makes corners only)
    const inLine = Math.abs(dot(out$(ends[0]), out$(ends[1]))) > 0.5;
    const tee = ends.length > 2 || inLine;
    const post = posts.get(k);
    const forced = post?.forced ?? (tee ? 'tee' : undefined);
    // Two in line alone have nothing to stand against; a door's jamb needs its post
    const canLoose = !(ends.length === 2 && inLine) && forced !== 'door' && !doors.has(k);
    out.set(k, { at: p, ids: [...new Set(ends.map((x) => x.id))], ends, post: !!post, ...(forced ? { forced } : {}), canLoose });
  }
  // Loose: free-standing ends chosen loose, where they are drawn
  const loose = new Map<string, { p: Point; ends: Meet[] }>();
  for (const t of runs) {
    if (!standsFree(v, t.id)) continue;
    for (const e of t.loose ?? []) {
      const k = keyOf(t[e]);
      loose.set(k, { p: t[e], ends: [...(loose.get(k)?.ends ?? []), { id: t.id, e }] });
    }
  }
  // and frames on walls in a corner chosen loose
  for (const c of looseWallCorners(v)) {
    const k = keyOf(c.p);
    loose.set(k, { p: c.p, ends: [...(loose.get(k)?.ends ?? []), ...c.ends.filter(isLoose)] });
  }
  for (const [k, { p, ends }] of loose) {
    if (out.has(k)) continue;
    out.set(k, { at: p, ids: [...new Set(ends.map((x) => x.id))], ends, post: false, loose: true, canLoose: !doors.has(k) });
  }
  return [...out.values()];
}

/**
 * Byggeregel X24 «Løs opp» / «Koble» (Bjørn 9.12.2026): the coupling at corner c let go, or made again. Let go, the ends
 * there are loose: in a corner the shorter frame stands against the other's face (on walls placeFrames moves it, X10);
 * in a T the wall running through is one again (two free-standing runs in line, or the two pieces of a frame on a wall)
 * and the branch stands against it. Coupled again, the loose ends are cleared and a T split on its 194 again (a frame on
 * a wall by the settle, splitFramesAtTees).
 */
export function setLoose(
  v: Variant,
  c: Pick<FreeCorner, 'at' | 'ends'>,
  on: boolean,
  /** The frame that yields, when one is chosen («Løsne» on it, M5): only its ends there are let go. In a T the branch
   *  always yields; the wall running through cannot. */
  yielder?: string,
): Variant {
  const flag = (t: Textile, e: End): Textile => {
    const loose = on ? [...new Set([...(t.loose ?? []), e])] : (t.loose ?? []).filter((x) => x !== e);
    const posts = on ? (t.posts ?? []).filter((x) => x !== e) : t.posts;
    const { loose: _l, posts: _p, ...base } = t;
    return { ...base, ...(posts?.length ? { posts } : {}), ...(loose.length ? { loose } : {}) };
  };
  const ends = c.ends.filter((x) => v.textiles.some((t) => t.id === x.id));
  if (!on) {
    const next = { ...v, textiles: v.textiles.map((t) => ends.filter((x) => x.id === t.id).reduce((r, x) => flag(r, x.e), t)) };
    return teeAt(next, c.at);
  }
  const run = (x: Meet) => v.textiles.find((t) => t.id === x.id)!;
  const way = (x: Meet): Point => {
    const d = dirOf(run(x));
    return x.e === 'to' ? d : [-d[0], -d[1]];
  };
  // The two that run on through the point, if it is a T
  let pair: [Meet, Meet] | undefined;
  for (let i = 0; i < ends.length && !pair; i++)
    for (let j = i + 1; j < ends.length && !pair; j++) if (dot(way(ends[i]), way(ends[j])) < -0.5) pair = [ends[i], ends[j]];
  const all = pair ? ends.filter((x) => !pair!.includes(x)) : ends;
  const branches = yielder && !pair && all.some((x) => x.id === yielder) ? all.filter((x) => x.id === yielder) : all;
  if (pair && !branches.length) return v;
  let next = v;
  if (pair) {
    const [x, y] = pair;
    if (standsFree(v, x.id) && standsFree(v, y.id)) {
      // Two free-standing runs in line: one again, the first drawn keeping its id, direction and faces
      const order = (z: Meet) => v.textiles.findIndex((t) => t.id === z.id);
      const [keep, gone] = order(x) <= order(y) ? [x, y] : [y, x];
      const k = run(keep);
      const g = run(gone);
      const far = gone.e === 'from' ? 'to' : 'from';
      // Its flags at the far ends: its own there, and the other's at the end it now reaches
      const endsOf = (mine: Textile['posts'], theirs: Textile['posts']) => [
        ...(mine ?? []).filter((e) => e !== keep.e),
        ...(theirs?.includes(far) ? [keep.e] : []),
      ];
      const posts = endsOf(k.posts, g.posts);
      const loose = endsOf(k.loose, g.loose);
      const { posts: _p, loose: _l, ...base } = k;
      const joined: Textile = { ...base, [keep.e]: g[far], ...(posts.length ? { posts } : {}), ...(loose.length ? { loose } : {}) };
      next = { ...v, textiles: v.textiles.flatMap((t) => (t.id === k.id ? [joined] : t.id === g.id ? [] : [t])) };
    } else {
      // The two pieces of a frame on a wall: one frame again
      const list = wallTextiles(v);
      const [a, b] = [list.find((t) => t.id === x.id), list.find((t) => t.id === y.id)];
      if (!a || !b) return v;
      const [lo, hi] = a.from <= b.from ? [a, b] : [b, a];
      const whole = { ...lo, width: Math.round((hi.from + hi.width - lo.from) * 1e6) / 1e6 };
      next = withOnWall(
        v,
        list.filter((t) => t !== hi).map((t) => (t === lo ? whole : t)),
      );
    }
  }
  return { ...next, textiles: next.textiles.map((t) => branches.filter((x) => x.id === t.id).reduce((r, x) => flag(r, x.e), t)) };
}
