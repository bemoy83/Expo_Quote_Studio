// The frames on system walls as the plan draws them: in front of their face at the plan's offset, and where a coupling
// stands at an end (a 92LTX or a 194, X7, X23), meeting the other frame's stroke with the post drawn there.
import type { CalcResult } from '../../../../calc/calc';
import { wallDirection } from '../../../../domain/grid';
import { postOn } from '../../../../domain/textile/posts';
import { joinedEnds } from '../../../../domain/textile/corners';
import { freeTextiles, mountedOn, nodeEnds, wallTextiles } from '../../../../domain/textile/mounts';
import { faceSegment, sideOf } from '../../../../domain/faces';
import type { Point, Variant } from '../../../../domain/types';
import { dirOf, dot, EPS, EPS_EXACT } from '../../../../domain/geom';
import { RULES } from '../../../../rules/rules';
import type { End } from '../../../../domain/ends';

export const key = (p: Point) => `${Math.round(p[0] * 1e6) / 1e6},${Math.round(p[1] * 1e6) / 1e6}`;

/**
 * The frames on walls as the plan draws them, `o` (m) in front of their face: moved in an inner corner (byggeregel
 * X10), or on to the post they share with a frame on the other wall, where the two strokes meet (X7, X23). A coupling is
 * read where the run ends as built (its node, crossing the other run's centre line), whatever profile stands there.
 * An end joined to free-standing runs only ends on their line, the post drawn there; `joined` maps the free run's end
 * to where the plan draws it. `c` says at which drawn end a post stands.
 */
export function drawnFrames(v: Variant, res: CalcResult, o: number, rules = RULES) {
  const free = new Set(freeTextiles(v).map((t) => t.id));
  const nodes = nodeEnds(v);
  const joined = joinedEnds(v);
  return wallTextiles(v).flatMap((t) => {
    const w = v.walls.find((x) => x.id === t.wallId);
    const m = mountedOn(v, t.id);
    const run = v.textiles.find((x) => x.id === t.id);
    if (!w || !m || !run) return [];
    const node = { ...run, ...nodes.get(run.id) };
    const shift = (res.production.pieces.find((p) => p.textileId === t.id)?.shift ?? 0) / 1000;
    const [dx, dy] = wallDirection(w);
    const along = (p: Point) => (p[0] - w.from[0]) * dx + (p[1] - w.from[1]) * dy;
    const [lowE, highE] = along(run.from) <= along(run.to) ? (['from', 'to'] as const) : (['to', 'from'] as const);
    // At the span's ends: a coupling there (92LTX or 194), and the free-standing runs that meet it
    const end = (edge: number, e: End) => {
      const at = node[e];
      if (!joined.get(run.id)?.[e] && !postOn(v, at)) return null;
      const others = v.textiles.filter((x) => x.id !== run.id && (['from', 'to'] as const).some((f) => key({ ...x, ...nodes.get(x.id) }[f]) === key(at)));
      const arms = others.length > 0 && others.every((x) => free.has(x.id));
      // Round a corner of system walls, a frame on the other wall: the strokes meet at the plan's offset, inside when the
      // run's end lies within its span. Anything else (the other piece of a frame split by a T or a door, a free run)
      // shares the post where it stands along the wall, so both pieces end on the one post
      const turn = others.some((x) => !free.has(x.id) && Math.abs(dot(dirOf(x), [dx, dy])) < EPS);
      const k = along(run[e]) > edge + EPS_EXACT ? 1 : along(run[e]) < edge - EPS_EXACT ? -1 : 0;
      const stop = turn ? edge + k * o : along(at);
      // The free run's end may be read at the node or where the span ends on the wall's line
      return { p: [at, [w.from[0] + dx * edge, w.from[1] + dy * edge] as Point], arms, stop };
    };
    const lowEnd = end(t.from, lowE);
    const highEnd = end(t.from + t.width, highE);
    // A free end stops at the post's face (X2: `inFrame.side` from its centre)
    const face = rules.textile.inFrame.side / 1000;
    const lo = lowEnd ? lowEnd.stop : t.from + shift + face;
    const hi = highEnd ? highEnd.stop : t.from + shift + t.width - face;
    const [a, b] = faceSegment(w, sideOf(v, t), lo, hi, o);
    const joinedTo: [string, Point][] = [
      ...(lowEnd?.arms ? lowEnd.p.map((p) => [key(p), a] as [string, Point]) : []),
      ...(highEnd?.arms ? highEnd.p.map((p) => [key(p), b] as [string, Point]) : []),
    ];
    return [{ t, a, b, c: { lo: !!lowEnd, hi: !!highEnd }, joined: joinedTo }];
  });
}
