// Byggeregel X23, T mot ramme på vegg (Bjørn 9.12.2026): a T always splits the wall that runs through it, a frame on a
// system wall too. Where a free-standing textile wall or a textile door is drawn to the middle of a frame on a wall,
// the frame is split there, and its two pieces and what meets them are coupled on a 194 (posts.ts). Before, the run
// stopped against the frame's face (X11): a frame against a frame blocks the frame's textile grooves, and every groove
// should be reachable to mount and take down the textile (a soft rule: frames on frames are a poor build). The split is
// read from what is drawn, so the order things are drawn in does not matter. Pure.
import { dirOf, dot, EPS_ROUNDED } from '../geom';
import { wallDirection } from '../grid';
import { nextId } from '../ids';
import type { FreeTextile, Point, Textile, TextileWall, Variant } from '../types';
import type { Rules } from '../../rules/rules';
import { freeTextiles, mountedOn, MOUNT_OFFSET, standsFree, wallTextiles, withOnWall } from './mounts';
import { minSpan } from './limits';
import { contact, isEnd, same } from './corners';
import type { End } from '../ends';

/** A point something is drawn to, and the way it comes in (out of the run's end, or out of the door); a run's end says
 *  which. */
interface Meet {
  p: Point;
  o: Point;
  run?: { id: string; end: End; loose: boolean };
}

/** The ends of the free-standing runs and the textile doors' points, with the way each comes in. */
function meets(v: Pick<Variant, 'textiles' | 'walls' | 'objects' | 'textileDoors'>): Meet[] {
  const out: Meet[] = [];
  const add = (from: Point, to: Point, t?: Textile) => {
    const u = dirOf({ from, to });
    const run = (end: End) => (t ? { run: { id: t.id, end, loose: !!t.loose?.includes(end) } } : {});
    out.push({ p: to, o: u, ...run('to') }, { p: from, o: [-u[0], -u[1]], ...run('from') });
  };
  for (const t of freeTextiles(v)) add(t.from, t.to, t);
  for (const d of v.textileDoors ?? []) add(d.from, d.to);
  return out;
}

/** Where meet x comes in to the frame `view` on its wall, m along the wall, when it is drawn to the wall's line (or the
 *  frame's centre line) at a right angle, coming in from the frame's side; wherever along the wall. */
function teeOn(v: Pick<Variant, 'textiles' | 'walls' | 'objects'>, view: TextileWall, x: Meet): number | null {
  const m = mountedOn(v, view.id);
  if (!m) return null;
  const [dx, dy] = wallDirection(m.wall);
  // The way out from the wall on the frame's face
  const n: Point = [-dy * m.side, dx * m.side];
  const rx = x.p[0] - m.wall.from[0];
  const ry = x.p[1] - m.wall.from[1];
  const across = rx * n[0] + ry * n[1];
  if (Math.abs(across) > EPS_ROUNDED && Math.abs(across - MOUNT_OFFSET) > EPS_ROUNDED) return null;
  if (Math.abs(dot(x.o, [dx, dy])) > EPS_ROUNDED || dot(x.o, n) > -EPS_ROUNDED) return null;
  return rx * dx + ry * dy;
}

/** Is `a` (m along the wall) inside the frame's span by at least the shortest frame from each end? */
const inside = (view: TextileWall, a: number, min: number) => a >= view.from + min - EPS_ROUNDED && a <= view.from + view.width - min + EPS_ROUNDED;

/**
 * Every frame on a wall with a T on its middle split there: the frame's span (`TextileWall`, drawn points along the
 * wall) cut in two at the point, each piece at least the shortest frame. A run or door counts when it is drawn to the
 * wall's line (or the frame's centre line), at a right angle, coming in from the frame's side. v itself when none is.
 */
export function splitFramesAtTees<V extends Pick<Variant, 'textiles' | 'walls' | 'stand' | 'objects' | 'textileDoors'>>(v: V, rules: Rules): V {
  const list = wallTextiles(v);
  if (!list.length) return v;
  const ms = meets(v);
  if (!ms.length) return v;
  const min = minSpan(rules);
  const ids = v.textiles.map((t) => t.id);
  let changed = false;
  const out: TextileWall[] = [];
  for (const view of list) {
    const cuts: number[] = [];
    for (const x of ms) {
      // A T chosen loose leaves the frame whole, the run standing against its face (X24, X11)
      if (x.run?.loose) continue;
      const a = teeOn(v, view, x);
      if (a === null || !inside(view, a, min)) continue;
      if (!cuts.some((c) => Math.abs(c - a) < EPS_ROUNDED)) cuts.push(a);
    }
    if (!cuts.length) {
      out.push(view);
      continue;
    }
    changed = true;
    cuts.sort((x, y) => x - y);
    let lo = view.from;
    const end = view.from + view.width;
    cuts.forEach((c, i) => {
      const id = i === 0 ? view.id : nextId(ids, 't');
      if (i > 0) ids.push(id);
      out.push({ ...view, id, from: lo, width: r6(c - lo) });
      lo = c;
    });
    const id = nextId(ids, 't');
    ids.push(id);
    out.push({ ...view, id, from: lo, width: r6(end - lo) });
  }
  return changed ? withOnWall(v, out) : v;
}

const r6 = (x: number) => Math.round(x * 1e6) / 1e6;

/** Byggeregel X23, X24: the free-standing run passing through p split there again, and every end at p on a 194 (a T
 *  coupled again after it was loose). v itself when none passes through. */
export function teeAt(v: Variant, p: Point): Variant {
  const runs = freeTextiles(v);
  const through = runs.find((t) => !isEnd(t, p) && contact(t, { from: p, to: p }).kind !== 'none');
  if (!through) return v;
  const [x, y] = splitRun(
    through,
    p,
    nextId(
      v.textiles.map((t) => t.id),
      'ft',
    ),
  );
  return { ...v, textiles: v.textiles.flatMap((t) => (t.id === through.id ? [x, y] : isEnd(t, p) && standsFree(v, t.id) ? [postOn(t, p)] : [t])) };
}

/** A run split at p into the part before (its id) and after (a new id), each holding its posts at its own ends, and a
 *  194 at p (Byggeregel X23). */
export function splitRun(t: FreeTextile, p: Point, id: string): [FreeTextile, FreeTextile] {
  const keep = (e: End, x: FreeTextile): FreeTextile => {
    const posts = [...(t.posts ?? []).filter((x) => x === e), e === 'from' ? 'to' : 'from'] as End[];
    const { posts: _p, ...base } = x;
    return { ...base, posts };
  };
  return [keep('from', { ...t, to: p }), keep('to', { ...t, id, from: p })];
}

/** With a 194 at p on the ends of t there. */
export function postOn(t: FreeTextile, p: Point): FreeTextile {
  const here = (['from', 'to'] as const).filter((e) => same(t[e], p));
  return { ...t, posts: [...new Set([...(t.posts ?? []), ...here])] };
}

/** Byggeregel X23 at p, read from what is drawn: a free-standing run passing through p split there (teeAt), and two runs
 *  ending at p in line, where only a 194 lets them meet so (something else meets them there, a T), on that 194. */
export function teeOrPost(v: Variant, p: Point): Variant {
  const next = teeAt(v, p);
  const ending = freeTextiles(next).filter((t) => isEnd(t, p) && !t.loose?.some((e) => same(t[e], p)));
  const inLine = ending.filter((t) => ending.some((o) => o !== t && contact(t, o).kind === 'line'));
  if (inLine.length < 2) return next;
  const ids = new Set(inLine.map((t) => t.id));
  return { ...next, textiles: next.textiles.map((t) => (ids.has(t.id) ? postOn(t as FreeTextile, p) : t)) };
}
