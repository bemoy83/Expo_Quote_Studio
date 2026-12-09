// Byggeregel X23, T mot ramme på vegg (Bjørn 9.12.2026): a T always splits the wall that runs through it, a frame on a
// system wall too. Where a free-standing textile wall or a textile door is drawn to the middle of a frame on a wall,
// the frame is split there, and its two pieces and what meets them are coupled on a 194 (posts.ts). Before, the run
// stopped against the frame's face (X11): a frame against a frame blocks the frame's textile grooves, and every groove
// should be reachable to mount and take down the textile (a soft rule: frames on frames are a poor build). The split is
// read from what is drawn, so the order things are drawn in does not matter. Pure.
import { dirOf, dot } from '../geom';
import { wallDirection } from '../grid';
import { nextId } from '../ids';
import type { Point, Textile, TextileWall, Variant } from '../types';
import type { Rules } from '../../rules/rules';
import { freeTextiles, mountedOn, MOUNT_OFFSET, wallTextiles, withOnWall } from './mounts';
import { minSpan } from './limits';

const EPS = 1e-4;

/** A point something is drawn to, and the way it comes in (out of the run's end, or out of the door); a run's end says
 *  which. */
interface Meet {
  p: Point;
  o: Point;
  run?: { id: string; end: 'from' | 'to'; against: boolean };
}

/** The ends of the free-standing runs and the textile doors' points, with the way each comes in. */
function meets(v: Pick<Variant, 'textiles' | 'walls' | 'objects' | 'textileDoors'>): Meet[] {
  const out: Meet[] = [];
  const add = (from: Point, to: Point, t?: Textile) => {
    const u = dirOf({ from, to });
    const run = (end: 'from' | 'to') => (t ? { run: { id: t.id, end, against: !!t.against?.includes(end) } } : {});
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
  if (Math.abs(across) > EPS && Math.abs(across - MOUNT_OFFSET) > EPS) return null;
  if (Math.abs(dot(x.o, [dx, dy])) > EPS || dot(x.o, n) > -EPS) return null;
  return rx * dx + ry * dy;
}

/** Is `a` (m along the wall) inside the frame's span by at least the shortest frame from each end? */
const inside = (view: TextileWall, a: number, min: number) => a >= view.from + min - EPS && a <= view.from + view.width - min + EPS;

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
      // A T chosen to stand against the frame leaves it whole (X11)
      if (x.run?.against) continue;
      const a = teeOn(v, view, x);
      if (a === null || !inside(view, a, min)) continue;
      if (!cuts.some((c) => Math.abs(c - a) < EPS)) cuts.push(a);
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


/** A T of a free-standing run against a frame on a wall (X23): the run's end, and whether the frame stays whole there and
 *  the run stands against its face (`whole`, X11), or is split on a 194 (the default). */
export interface FrameTee {
  at: Point;
  id: string;
  end: 'from' | 'to';
  whole: boolean;
}

/** Every run end that makes a T with a frame on a wall: one the frame is split at, or one that stands against the whole
 *  frame where it could be split, for the corner pill's choice. */
export function frameTees(v: Pick<Variant, 'textiles' | 'walls' | 'stand' | 'objects' | 'textileDoors'>, rules: Rules): FrameTee[] {
  const list = wallTextiles(v);
  if (!list.length) return [];
  const min = minSpan(rules);
  const out: FrameTee[] = [];
  for (const x of meets(v)) {
    if (!x.run) continue;
    for (const view of list) {
      const a = teeOn(v, view, x);
      if (a === null) continue;
      // Split there: this frame ends at a and the next one on the same face goes on from it
      const split = !x.run.against && Math.abs(view.from + view.width - a) < EPS && list.some((o) => o.wallId === view.wallId && o.side === view.side && Math.abs(o.from - a) < EPS);
      if (split || (x.run.against && inside(view, a, min))) {
        out.push({ at: x.p, id: x.run.id, end: x.run.end, whole: x.run.against });
        break;
      }
    }
  }
  return out;
}

/**
 * Byggeregel X23, X11: the T at run `id`'s end `end` against a frame on a wall, either split on a 194 (the default,
 * `whole` false) or with the frame whole and the run standing against its face (Bjørn 9.12.2026: a switch, for where it
 * is wanted; a frame on a frame blocks its grooves). Made whole, the frame's two pieces there are one again; split, the
 * settle cuts it (splitFramesAtTees).
 */
export function setFrameTee<V extends Pick<Variant, 'textiles' | 'walls' | 'stand' | 'objects' | 'textileDoors'>>(v: V, id: string, end: 'from' | 'to', whole: boolean): V {
  const t = v.textiles.find((x) => x.id === id);
  if (!t) return v;
  const rest = (t.against ?? []).filter((e) => e !== end);
  const against = whole ? [...rest, end] : rest;
  const { against: _a, ...base } = t;
  const next = { ...v, textiles: v.textiles.map((x) => (x.id === id ? (against.length ? { ...base, against } : base) : x)) };
  if (!whole) return next;
  // The two pieces the T split the frame in, joined again
  const x = meets(v).find((m) => m.run?.id === id && m.run.end === end);
  const list = wallTextiles(v);
  if (!x) return next;
  for (const view of list) {
    const a = teeOn(v, view, x);
    if (a === null || Math.abs(view.from + view.width - a) > EPS) continue;
    const after = list.find((o) => o.wallId === view.wallId && o.side === view.side && Math.abs(o.from - a) < EPS);
    if (!after) continue;
    const joined = { ...view, width: r6(view.width + after.width) };
    return withOnWall(next, list.filter((o) => o !== after).map((o) => (o === view ? joined : o)));
  }
  return next;
}
