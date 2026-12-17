// Støtteplater: foot plates under a system wall that stands free, by the shared support rule (foga/supports.ts) on
// the wall's posts. The rules are byggeregler S1–S3, S5–S7, T15 (docs/byggeregler.md); a long stand wall is held by a
// støttedrager instead (calc/beams/supportBeams.ts).
import { onSpan, pointKey } from '../domain/grid';
import type { Point } from '../domain/types';
import type { BuiltModule } from '../domain/walls';
import { modulePost, takes } from '../domain/wallNeeds';
import { RECIPES, type SupportRule } from '../foga/recipes';
import { onSegment, type BeamLayout } from './beams/beamSegments';
import { minSupports, spreadSupports, type Ends } from '../foga/supports';
import { EPS, EPS_EXACT } from '../domain/geom';

export interface WallSupport {
  /** The post it stands under. */
  at: Point;
  /** Direction of the wall it holds: the plate lies across it. */
  orientation: 'h' | 'v';
}

/** The foot plate 750 under a post, on the plan (m): `across` the wall, `along` it, centred on the post (S2). */
export function footPlateRect(f: WallSupport, foot: { along: number; across: number }): { x0: number; y0: number; x1: number; y1: number } {
  const [hx, hy] = f.orientation === 'h' ? [foot.along / 2000, foot.across / 2000] : [foot.across / 2000, foot.along / 2000];
  return { x0: f.at[0] - hx, y0: f.at[1] - hy, x1: f.at[0] + hx, y1: f.at[1] + hy };
}

/** A straight run of wall modules, post by post from its low end. */
export interface Run {
  orientation: 'h' | 'v';
  points: Point[];
  /** Metres from the first post to each post: modules are not all 1000 (Byggeregel V1, V10, D8). */
  at: number[];
  mods: BuiltModule[];
}

/** Maximal straight runs of touching modules. */
export function wallRuns(mods: readonly BuiltModule[]): Run[] {
  const lines = new Map<string, { at: number; end: number; m: BuiltModule }[]>();
  for (const m of mods) {
    const h = m.orientation === 'h';
    const line = `${m.orientation}:${h ? m.a[1] : m.a[0]}`;
    const at = Math.min(h ? m.a[0] : m.a[1], h ? m.b[0] : m.b[1]);
    const end = Math.max(h ? m.a[0] : m.a[1], h ? m.b[0] : m.b[1]);
    lines.set(line, [...(lines.get(line) ?? []), { at, end, m }]);
  }
  const runs: Run[] = [];
  for (const list of lines.values()) {
    list.sort((a, b) => a.at - b.at);
    let cur: { at: number; end: number; m: BuiltModule }[] = [];
    const flush = () => {
      if (!cur.length) return;
      const o = cur[0].m.orientation;
      const lo = (m: BuiltModule) => (o === 'h' ? (m.a[0] < m.b[0] ? m.a : m.b) : m.a[1] < m.b[1] ? m.a : m.b);
      const hi = (m: BuiltModule) => (lo(m) === m.a ? m.b : m.a);
      const at = [...cur.map((c) => c.at), cur[cur.length - 1].end].map((x) => Math.round((x - cur[0].at) * 1000) / 1000);
      runs.push({ orientation: o, mods: cur.map((c) => c.m), points: [...cur.map((c) => lo(c.m)), hi(cur[cur.length - 1].m)], at });
      cur = [];
    };
    for (const e of list) {
      // A module goes on the run where the one before it ends, whatever its length
      if (cur.length && Math.abs(e.at - cur[cur.length - 1].end) > EPS) flush();
      cur.push(e);
    }
    flush();
  }
  return runs;
}

/** A takdrager rests on the point: a post it needs, or a wall post its length passes over. */
const underBeam = (beams: BeamLayout) => (p: Point) => beams.posts.has(pointKey(p)) || beams.segments.some((s) => onSegment(s, p));

/**
 * How much a corner or T must weigh to hold a wall (Byggeregel S5, Bjørn 17.12.2026): as much as the foot plate it
 * stands in for. The plate reaches `arm` (m, half its length across the wall) out on each side of the wall's centre,
 * and the wall it carries tips about that edge: its weight × `arm`. `share`: the metres of wall one support carries, at
 * an end of the stretch half the longest gap between plates (S3). Wall weight is taken as height × length, the same
 * for a system wall, a lav vegg and a gjerde (Bjørn 17.12.2026: a gjerde is a system wall in practice).
 */
export interface Counterweight {
  arm: number;
  share: number;
}

const FOOT = RECIPES.wall.support;
export const WALL_COUNTERWEIGHT: Counterweight = { arm: FOOT.foot.across / 2000, share: FOOT.rule.maxGap / 2000 };

/** A module's height, mm: its post, and the raise on it (V18, V23). */
const heightOf = (m: BuiltModule) => modulePost(m) + (m.raise?.len ?? 0);

/**
 * What holds a wall run at each of its posts: another system wall meeting it there (corner, T or cross), or a takdrager
 * resting on it. Shared by the foot plates and the støttedrager (calc/beams/supportBeams.ts).
 *
 * A wall meeting it holds it only if it keeps it from tipping both ways (Byggeregel S5, Bjørn 17.12.2026). Each wall
 * going out from the post (a leg) is a foot toward its own side, as long as the foot plate's `arm`. Toward the other
 * side only the legs' weight holds it back: the sum over their modules of height × length × distance from the post
 * must be at least the held wall's height × `share` × `arm` (`share` no longer than the held wall reaches out from the post). A leg whose far end is held by another wall or a takdrager
 * holds both ways. `weigh` null: every corner and T holds (the ceiling wires, S9, Bjørn 16.12.2026).
 */
export function holdsRun(mods: readonly BuiltModule[], beams: BeamLayout, weigh: Counterweight | null = WALL_COUNTERWEIGHT): (run: Run, p: Point) => boolean {
  const runs = wallRuns(mods);
  const touched = { h: new Set<string>(), v: new Set<string>() };
  for (const r of runs) for (const p of r.points) touched[r.orientation].add(pointKey(p));
  // A takdrager rests only on a post of a module that carries it (domain/wallNeeds.ts, V23): one passing over a lav vegg
  // holds none of its own posts, only a post a standard or raised module (or the beam itself) stands on
  const whole = new Set(mods.filter((m) => takes(m, 'beam')).flatMap((m) => [pointKey(m.a), pointKey(m.b)]));
  const onBeam = underBeam(beams);
  const beam = (p: Point) => beams.posts.has(pointKey(p)) || (whole.has(pointKey(p)) && onBeam(p));
  const across = (o: Run['orientation']) => (o === 'h' ? 'v' : 'h');
  return (run, p) => {
    if (beam(p)) return true;
    const key = pointKey(p);
    const other = across(run.orientation);
    if (!touched[other].has(key)) return false;
    if (!weigh) return true;
    // The legs out from the post, each with its side (−1 toward the low end of its run, +1 toward the high end)
    const legs = runs
      .filter((r) => r.orientation === other)
      .flatMap((r) => {
        const i = r.points.findIndex((q) => pointKey(q) === key);
        if (i < 0) return [];
        const out: { side: number; len: number; moment: number; fixed: boolean }[] = [];
        const leg = (side: number, ks: number[], far: Point) => {
          const at = (k: number) => Math.abs(r.at[k] - r.at[i]);
          const moment = ks.reduce((s, k) => s + (heightOf(r.mods[k]) / 1000) * Math.abs(r.at[k + 1] - r.at[k]) * ((at(k) + at(k + 1)) / 2), 0);
          const len = Math.abs(r.at[side < 0 ? 0 : r.at.length - 1] - r.at[i]);
          const fixed = touched[r.orientation === 'h' ? 'v' : 'h'].has(pointKey(far)) || beam(far);
          out.push({ side, len, moment, fixed });
        };
        if (i > 0)
          leg(
            -1,
            Array.from({ length: i }, (_, k) => k),
            r.points[0],
          );
        if (i < r.points.length - 1)
          leg(
            1,
            Array.from({ length: r.points.length - 1 - i }, (_, k) => i + k),
            r.points[r.points.length - 1],
          );
        return out;
      });
    const held = Math.max(...run.mods.filter((m) => pointKey(m.a) === key || pointKey(m.b) === key).map(heightOf)) / 1000;
    // It carries no more wall than there is: out from the post, the longer way along the held run
    const here = run.at[run.points.findIndex((q) => pointKey(q) === key)];
    const out = Math.max(here, run.at[run.at.length - 1] - here);
    const need = held * Math.min(weigh.share, out) * weigh.arm;
    const weight = (side: number) => legs.filter((l) => l.side === side).reduce((s, l) => s + l.moment, 0);
    // Tipping toward `side`: a leg on that side is a foot, or the legs on the other side weigh it down
    const stands = (side: number) =>
      legs.some((l) => l.fixed) || legs.some((l) => l.side === side && l.len * 1000 >= weigh.arm * 1000 - EPS) || weight(-side) >= need - EPS_EXACT;
    return stands(-1) && stands(1);
  };
}

/**
 * Where a takdrager hangs on the run between two of its posts, on a hook on the top rail 92 (Byggeregel T15): metres
 * from the run's first post, not on a post. Such a hook holds the wall there like a beam on a post (Bjørn 10.11.2026).
 */
export function hookHolds(run: Run, beams: BeamLayout): number[] {
  const h = run.orientation === 'h';
  const [line, lo] = h ? [run.points[0][1], run.points[0][0]] : [run.points[0][0], run.points[0][1]];
  const len = run.at[run.at.length - 1];
  const out = new Set<number>();
  for (const s of beams.segments) {
    for (const p of [s.from, s.to]) {
      const [along, across] = h ? [p[0], p[1]] : [p[1], p[0]];
      const t = Math.round((along - lo) * 1000) / 1000;
      if (Math.abs(across - line) < EPS && t > EPS && t < len - EPS && !run.at.some((x) => Math.abs(t - x) < EPS)) out.add(t);
    }
  }
  return [...out].sort((a, b) => a - b);
}

/** Whether `a` and `b` are joined by walls and takdrager without the wall between them: a closed ring with it. */
function joinedWithout(mods: readonly BuiltModule[], beams: BeamLayout) {
  const next = new Map<string, Set<string>>();
  const pts = new Map<string, Point>();
  const link = (p: Point, q: Point) => {
    const [a, b] = [pointKey(p), pointKey(q)];
    pts.set(a, p).set(b, q);
    next.set(a, (next.get(a) ?? new Set()).add(b));
    next.set(b, (next.get(b) ?? new Set()).add(a));
  };
  // Walls and beams are joined at every wall post and beam end on them, wherever they stand (also off the whole
  // metres, V9): a beam end hanging on another beam's length, a wall under a beam, and a beam on a hook on a wall
  // between its posts (T15)
  const stops = [...mods.flatMap((m) => [m.a, m.b]), ...beams.segments.flatMap((s) => [s.from, s.to])];
  const chain = (from: Point, to: Point) => {
    const d = (p: Point) => Math.abs(p[0] - from[0]) + Math.abs(p[1] - from[1]);
    const on = [...new Map(stops.filter((p) => onSpan(from, to, p)).map((p) => [pointKey(p), p])).values()].sort((p, q) => d(p) - d(q));
    for (let k = 1; k < on.length; k++) link(on[k - 1], on[k]);
  };
  for (const m of mods) chain(m.a, m.b);
  for (const s of beams.segments) chain(s.from, s.to);
  return (a: Point, b: Point) => {
    // Every link on the wall from a to b is taken out
    const cut = (k: string, n: string) => onSpan(a, b, pts.get(k)!) && onSpan(a, b, pts.get(n)!);
    const goal = pointKey(b);
    const seen = new Set([pointKey(a)]);
    const queue = [pointKey(a)];
    while (queue.length) {
      const k = queue.pop()!;
      if (k === goal) return true;
      for (const n of next.get(k) ?? []) {
        if (seen.has(n) || cut(k, n)) continue;
        seen.add(n);
        queue.push(n);
      }
    }
    return false;
  };
}

/**
 * Foot plates for every free-standing stretch of system wall. `beams`: the takdrager (none when turned off).
 * `inFrame`: a run the beam frame holds (with beams on, the stand walls), which needs no plates. `framed`: the
 * takdrager frame is up, so a stretch closing four locked sides needs none either. `weigh`: what a corner or T must
 * weigh to hold (holdsRun).
 */
export function wallSupports(
  mods: readonly BuiltModule[],
  beams: BeamLayout,
  rule: SupportRule,
  inFrame: (m: BuiltModule) => boolean,
  framed = false,
  weigh: Counterweight | null = WALL_COUNTERWEIGHT,
): WallSupport[] {
  const joined = joinedWithout(mods, beams);
  const holds = holdsRun(mods, beams, weigh);
  const out = new Map<string, WallSupport>();
  for (const run of wallRuns(mods)) {
    if (run.mods.some(inFrame)) continue;
    const held = run.points.map((p) => holds(run, p));
    // Held at posts, and between posts by a takdrager on a hook (Byggeregel T15): one stretch at a time between held
    // points (or out to a free end), the plates always on posts. Everything in metres along the run: a short module
    // (V1, V10, D8) is as long as it is, not one post step of 1 m
    const hooks = hookHolds(run, beams);
    const postAt = (t: number) => run.at.findIndex((x) => Math.abs(x - t) < EPS);
    const isHeld = (t: number) => (postAt(t) >= 0 ? held[postAt(t)] : hooks.includes(t));
    const len = run.at[run.at.length - 1];
    const bounds = [...new Set([0, ...run.at.filter((_, i) => held[i]), ...hooks, len])].sort((x, y) => x - y);
    for (let i = 1; i < bounds.length; i++) {
      const [a, b] = [bounds[i - 1], bounds[i]];
      const ends: Ends = { from: isHeld(a), to: isHeld(b) };
      const [ia, ib] = [postAt(a), postAt(b)];
      const onPosts = ia >= 0 && ib >= 0;
      // Posts on the stretch, metres from its start
      const ks = run.at.flatMap((x, k) => (x > a - EPS && x < b + EPS ? [k] : []));
      const metre = onPosts && ks.every((k, j) => Math.abs(run.at[k] - a - j) < EPS) && Math.abs(b - a - (ib - ia)) < EPS;
      // On the run's line: a post, or a hook between posts (T15)
      const pointAt = (t: number): Point => (run.orientation === 'h' ? [run.points[0][0] + t, run.points[0][1]] : [run.points[0][0], run.points[0][1] + t]);
      // A module that carries no takdrager (V23) is never held at its top by the frame: the beam over it does not rest on it
      const low = run.mods.some((m, k) => !takes(m, 'beam') && run.at[k] > a - EPS && run.at[k + 1] < b + EPS);
      const locked = framed && !low && ends.from && ends.to && joined(pointAt(a), pointAt(b));
      const posts = locked
        ? []
        : metre
          ? stretchPosts(ib - ia, ends, rule).map((k) => ia + k)
          : bestPosts(
              a,
              b,
              ks.map((k) => run.at[k]),
              ends,
              rule,
            ).map((x) => postAt(x));
      for (const k of posts) out.set(pointKey(run.points[k]), { at: run.points[k], orientation: run.orientation });
    }
  }
  return [...out.values()];
}

/**
 * Posts (0 … len, whole metres from the stretch's start) that get a plate on a stretch of `len` modules: the textile
 * wall's rule on the posts. A free end gets its plate at the end post, pulled in whole posts only as far as the gaps
 * need; with two free ends the `to` end is pulled first. One more plate while that breaks the rule.
 */
export function stretchPosts(len: number, ends: Ends, rule: SupportRule): number[] {
  const mm = len * 1000;
  // Out from a corner or T up to 1 m: it stands by itself (supports.ts)
  if (minSupports(mm, rule, ends) === 0) return [];
  const free = (i: number) => !(i === 0 && ends.from) && !(i === len && ends.to);
  const pull = (need: number, n: number) => {
    const posts = Math.ceil(need / 1000 - EPS_EXACT);
    return n === 1 ? [posts * 1000] : [Math.floor(posts / 2) * 1000, Math.ceil(posts / 2) * 1000];
  };
  for (let n = minSupports(mm, rule, ends); n <= len + 1; n++) {
    const at = [...new Set(spreadSupports(mm, n, rule, ends, pull).map((x) => Math.round(x / 1000)))].filter(free).sort((a, b) => a - b);
    if (
      keepsRule(
        len,
        at,
        ends,
        rule,
        Array.from({ length: len + 1 }, (_, i) => i),
      )
    )
      return at;
  }
  return Array.from({ length: len + 1 }, (_, i) => i).filter(free);
}

/** A stretch from `a` to `b` (metres from the run's first post) with an end on a hook between posts, or with a short
 *  module: the fewest of its posts (`at`, metres) that keep the rule. Returns post positions. */
export function bestPosts(a: number, b: number, at: readonly number[], ends: Ends, rule: SupportRule): number[] {
  const len = b - a;
  const posts = at.filter((k) => !(Math.abs(k - a) < EPS && ends.from) && !(Math.abs(k - b) < EPS && ends.to));
  const min = minSupports(len * 1000, rule, ends);
  if (min === 0) return [];
  const keeps = (chosen: number[]) =>
    keepsRule(
      len,
      chosen.map((k) => k - a),
      ends,
      rule,
      at.map((k) => k - a),
    );
  const gaps = (at: number[]) => {
    const all = [...(ends.from ? [a] : []), ...at, ...(ends.to ? [b] : [])];
    return all.slice(1).map((x, i) => x - all[i]);
  };
  // A plate at each free end, pulled in only as far as the gaps need (S3), also beside a hook (T15); then the most even
  const pull = (at: number[]) => (ends.from ? 0 : at[0] - a) + (ends.to ? 0 : b - at[at.length - 1]);
  const even = (at: number[]) => gaps(at).reduce((s, g) => s + g * g, 0);
  const better = (x: number[], y: number[]) => pull(x) < pull(y) - EPS || (Math.abs(pull(x) - pull(y)) < EPS && even(x) < even(y) - EPS_EXACT);
  for (let n = min; n <= posts.length; n++) {
    let best: number[] | null = null;
    const pick = (from: number, chosen: number[]) => {
      if (chosen.length === n) {
        if (keeps(chosen) && (!best || better(chosen, best))) best = [...chosen];
        return;
      }
      for (let i = from; i <= posts.length - (n - chosen.length); i++) pick(i + 1, [...chosen, posts[i]]);
    };
    pick(0, []);
    if (best) return best;
  }
  return posts;
}

/** Whether plates at `at` (m from the stretch's start) keep the rule on a stretch of `len` m with its posts at `posts`. */
function keepsRule(len: number, at: number[], ends: Ends, rule: SupportRule, posts: readonly number[]): boolean {
  const all = [...(ends.from ? [0] : []), ...at, ...(ends.to ? [len] : [])];
  if (all.length < (len * 1000 >= rule.minFrom ? rule.min : 1)) return false;
  if (!ends.from && all[0] * 1000 > rule.maxEnd) return false;
  if (!ends.to && (len - all[all.length - 1]) * 1000 > rule.maxEnd) return false;
  // Two whole spans of `pair` with one post between (S3: a fence's 2 × 2000) may go without a plate on that post
  const pair = (x: number, y: number) =>
    !!rule.pair &&
    Math.abs((y - x) * 1000 - 2 * rule.pair) < 1 &&
    posts.filter((p) => p > x + EPS && p < y - EPS).length === 1 &&
    posts.some((p) => Math.abs((p - x) * 1000 - rule.pair!) < 1);
  return all.every((x, i) => i === 0 || (x - all[i - 1]) * 1000 <= rule.maxGap || pair(all[i - 1], x));
}
