// Byggeregel X23, T mot ramme på vegg (Bjørn 9.12.2026): a T always splits the wall that runs through it, a frame on a
// system wall too. Where a free-standing textile wall or a textile door is drawn to the middle of a frame on a wall,
// the frame is split there, and its two pieces and what meets them are coupled on a 194 (posts.ts). Before, the run
// stopped against the frame's face (X11): a frame against a frame blocks the frame's textile grooves, and every groove
// should be reachable to mount and take down the textile (a soft rule: frames on frames are a poor build). The split is
// read from what is drawn, so the order things are drawn in does not matter. Pure.
import { dirOf, dot } from '../geom';
import { wallDirection } from '../grid';
import { nextId } from '../ids';
import type { Point, TextileWall, Variant } from '../types';
import type { Rules } from '../../rules/rules';
import { freeTextiles, mountedOn, MOUNT_OFFSET, wallTextiles, withOnWall } from './mounts';
import { minSpan } from './limits';

const EPS = 1e-4;

/** A point something is drawn to, and the way it comes in (out of the run's end, or out of the door). */
interface Meet {
  p: Point;
  o: Point;
}

/** The ends of the free-standing runs and the textile doors' points, with the way each comes in. */
function meets(v: Pick<Variant, 'textiles' | 'walls' | 'objects' | 'textileDoors'>): Meet[] {
  const out: Meet[] = [];
  const add = (from: Point, to: Point) => {
    const u = dirOf({ from, to });
    out.push({ p: to, o: u }, { p: from, o: [-u[0], -u[1]] });
  };
  for (const t of freeTextiles(v)) add(t.from, t.to);
  for (const d of v.textileDoors ?? []) add(d.from, d.to);
  return out;
}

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
    const m = mountedOn(v, view.id);
    if (!m) {
      out.push(view);
      continue;
    }
    const [dx, dy] = wallDirection(m.wall);
    // The way out from the wall on the frame's face
    const n: Point = [-dy * m.side, dx * m.side];
    const cuts: number[] = [];
    for (const { p, o } of ms) {
      const rx = p[0] - m.wall.from[0];
      const ry = p[1] - m.wall.from[1];
      const across = rx * n[0] + ry * n[1];
      if (Math.abs(across) > EPS && Math.abs(across - MOUNT_OFFSET) > EPS) continue;
      // At a right angle, coming in toward the wall
      if (Math.abs(dot(o, [dx, dy])) > EPS || dot(o, n) > -EPS) continue;
      const a = rx * dx + ry * dy;
      if (a < view.from + min - EPS || a > view.from + view.width - min + EPS) continue;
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

