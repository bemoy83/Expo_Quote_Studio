// Byggeregler X1, X13, M1: every textile wall is one run in plan (Variant.textiles); how it is mounted is read from where
// it stands, and only what that cannot tell is stored (Bjørn 21.11.2026: «veggmontert er bare enda en kobling», no
// address; 5.12.2026: a frame on a counter holds the counter, K24, as a free one may stand in the same place). A run standing up
// against a system wall's face, parallel to it with its centre line half a post plus half a frame from the wall line,
// is mounted on that face (InFrame); any other run stands on foot plates. A free-standing run cannot stand that close
// to a wall (its foot plates, F2), so the two never mix. A run holding a counter and standing against a closed side
// of it is mounted there (K24, onCounter.ts). Code that works with one way of mounting reads its share here
// (on a wall as the span along the wall, `TextileWall`) and writes it back without touching the other. Pure.
import { MEASURES } from '../../rules/measures';
import { pointAlong, wallDirection, wallLength } from '../grid';
import { defaultSwing } from '../walls';
import { faceToward, hasFace, mountOffset, onFace, wallFaces } from '../flexFaces';
import type { FreeTextile, PlacedObject, Point, Textile, TextileFace, TextileWall, Variant, Wall } from '../types';
import { counterMountOf, type OnCounter } from './onCounter';
import { doorShifts } from './doorShift';
import type { End, Segment } from '../ends';
import { EPS } from '../geom';
const r6 = (x: number) => Math.round(x * 1e6) / 1e6 + 0;

/** From the wall line to the centre line of a frame mounted on it, m: half a post plus half a frame (Byggeregel X2). */
export const MOUNT_OFFSET = mountOffset({ out: MEASURES.wall.post / 2 });
/** From each end of a mounted frame's span to where the sketch stores the frame's end, m. A storage convention, not a
 *  rule: half the side deduction and air the rules had when it was set (20 + 10, X2), kept so saved sketches open as
 *  they were. The rules' own side and air are put on by `asBuilt` (Bjørn 16.12.2026: air 20, so 20 mm in). */
export const MOUNT_INSET = 0.015;
/** How far past its wall's end a frame reaches when it only goes round a corner, m: to the outer face of a frame on the
 *  other wall (a 92LTX round the outside, or a corner let go, X7, X10). Farther out it is drawn past a free end (X19). */
const MOUNT_REACH = MOUNT_OFFSET + MEASURES.textile.depth / 2;
/** The same for the span the frame is drawn in. */
export const SPAN_REACH = MOUNT_REACH + MOUNT_INSET;

/** Where a run stands on a wall: the wall, the face, and the frame's ends along the wall, m. */
export interface MountedOn {
  wall: Wall;
  side: 1 | -1;
  /** The frame's ends along the wall from its `from`, low to high. */
  t0: number;
  t1: number;
}

/** Byggeregel X13: the wall face a run is mounted on, or null when it stands on foot plates. Read on the walls' Flex
 *  faces (domain/flexFaces.ts), the same rule a frame on any Flex face follows; the longest overlap wins. */
export function mountOf(walls: readonly Wall[], t: Pick<Textile, 'from' | 'to'>): MountedOn | null {
  let best: MountedOn | null = null;
  for (const w of walls) {
    for (const f of wallFaces(w)) {
      const on = onFace(f, t);
      if (on && f.host.kind === 'wall' && (!best || on.t1 - on.t0 > best.t1 - best.t0)) best = { wall: w, side: f.host.side, t0: on.t0, t1: on.t1 };
    }
  }
  return best;
}

/** The point `u` m along wall w on the centre line of a frame mounted on face `side`. */
export function onLine(w: Wall, side: 1 | -1, u: number): Point {
  const [dx, dy] = wallDirection(w);
  const p = pointAlong(w, u);
  return [r6(p[0] - dy * side * MOUNT_OFFSET), r6(p[1] + dx * side * MOUNT_OFFSET)];
}

/** The face of run t that looks away from the wall it is mounted on (face `side`). */
export const outFace = (t: Pick<Textile, 'from' | 'to'>, w: Wall, side: 1 | -1): 'a' | 'b' => faceToward(t, wallFaces(w)[side === 1 ? 0 : 1].normal);

/**
 * Byggeregel X7: where a frame end at `p`, on the centre line of a frame on wall w, would meet a frame on a wall at a
 * right angle in a 92LTX corner: p lies on that wall's mount line (either face, out to its ends). Then the span ends at
 * that wall's line, m along w; null when p is no such point.
 */
function cornerLine(walls: readonly Wall[], w: Wall, p: Point): number | null {
  const [dx, dy] = wallDirection(w);
  for (const o of walls) {
    const [ox, oy] = wallDirection(o);
    if (Math.abs(ox * dx + oy * dy) > EPS) continue;
    const across = (p[0] - o.from[0]) * -oy + (p[1] - o.from[1]) * ox;
    const along = (p[0] - o.from[0]) * ox + (p[1] - o.from[1]) * oy;
    if (Math.abs(Math.abs(across) - MOUNT_OFFSET) > EPS || along < -MOUNT_OFFSET - EPS || along > wallLength(o) + MOUNT_OFFSET + EPS) continue;
    // The point on o's line straight across from p, along w
    const q: Point = [p[0] + oy * across, p[1] - ox * across];
    return (q[0] - w.from[0]) * dx + (q[1] - w.from[1]) * dy;
  }
  return null;
}

/** A mounted run read as the span along its wall (InFrame). An end in a 92LTX corner spans to the other wall's line,
 *  as it was drawn (X7); any other end is half the side deduction and air past the frame (X2). */
function asWall(walls: readonly Wall[], t: Textile, m: MountedOn): TextileWall {
  const out = outFace(t, m.wall, m.side);
  const face = t[out];
  const back = t[out === 'a' ? 'b' : 'a'];
  const lo = cornerLine(walls, m.wall, onLine(m.wall, m.side, m.t0)) ?? m.t0 - MOUNT_INSET;
  const hi = cornerLine(walls, m.wall, onLine(m.wall, m.side, m.t1)) ?? m.t1 + MOUNT_INSET;
  return {
    id: t.id,
    wallId: m.wall.id,
    side: m.side,
    from: r6(lo),
    width: r6(hi - lo),
    ...(t.height !== undefined ? { height: t.height } : {}),
    ...(face?.motif ? { motif: face.motif } : {}),
    ...(face?.fill ? { fill: face.fill } : {}),
    ...(t.fit ? { fit: true } : {}),
    ...(hasFace(back) ? { back } : {}),
    ...(t.loose?.length ? { loose: t.loose } : {}),
  };
}

/** Byggeregel X13: the run of a textile wall on a wall face, as `t` says, its faces on the run (out from the wall, and
 *  the one toward it). The run goes the wall's way, so face A is the wall's side 1. A frame past an end of the wall
 *  keeps its length; null when the wall is gone or the run is too short to be a frame. */
export function runOnWall(v: Pick<Variant, 'walls' | 'stand'>, t: TextileWall): Textile | null {
  const w = v.walls.find((x) => x.id === t.wallId);
  if (!w) return null;
  // Byggeregel X19: past a free end the frame stays as long as it is; where it may stand is `faceProblem`'s to say
  const [lo, hi] = [t.from, t.from + t.width];
  if (hi - lo <= 2 * MOUNT_INSET + EPS) return null;
  // Without a face it goes on the default one: into the stand (as faces.ts defaultFace)
  const s = t.side ?? defaultSwing(v.stand, w);
  const at = (u: number): Point => onLine(w, s, u);
  const face: TextileFace = { ...(t.fill && t.fill !== 'print' ? { fill: t.fill } : {}), ...(t.motif ? { motif: t.motif } : {}) };
  const [out, back] = s === 1 ? (['a', 'b'] as const) : (['b', 'a'] as const);
  return {
    id: t.id,
    from: at(lo + MOUNT_INSET),
    to: at(hi - MOUNT_INSET),
    ...(hasFace(face) ? { [out]: face } : {}),
    ...(hasFace(t.back) ? { [back]: t.back } : {}),
    ...(t.height !== undefined ? { height: t.height } : {}),
    ...(t.fit ? { fit: true } : {}),
    ...(t.loose?.length ? { loose: t.loose } : {}),
  };
}

type Split = { walls: TextileWall[]; feet: FreeTextile[]; on: Map<string, MountedOn>; counters: Textile[]; onCounter: Map<string, OnCounter> };
const cache = new WeakMap<readonly Textile[], WeakMap<readonly Wall[], WeakMap<readonly PlacedObject[], Split>>>();

function split(v: Pick<Variant, 'textiles' | 'walls' | 'objects'>): Split {
  let byWalls = cache.get(v.textiles);
  if (!byWalls) {
    byWalls = new WeakMap();
    cache.set(v.textiles, byWalls);
  }
  let byObjects = byWalls.get(v.walls);
  if (!byObjects) {
    byObjects = new WeakMap();
    byWalls.set(v.walls, byObjects);
  }
  let r = byObjects.get(v.objects);
  if (!r) {
    r = { walls: [], feet: [], on: new Map(), counters: [], onCounter: new Map() };
    for (const t of v.textiles) {
      const m = mountOf(v.walls, t);
      if (m) {
        r.walls.push(asWall(v.walls, t, m));
        r.on.set(t.id, m);
        continue;
      }
      // Byggeregel K24: on a counter's face it is mounted there, else it stands on foot plates
      const c = counterMountOf(v.objects, t);
      if (c) {
        r.counters.push(t);
        r.onCounter.set(t.id, c);
      } else r.feet.push(t);
    }
    byObjects.set(v.objects, r);
  }
  return r;
}

type Ends = Map<string, Segment>;
const nodeCache = new WeakMap<Split, { doors: Variant['textileDoors']; nodes: Ends; built: Ends }>();
type Scene = Pick<Variant, 'textiles' | 'walls' | 'objects'> & Partial<Pick<Variant, 'textileDoors'>>;

/**
 * Byggeregler X7, X11, X23: the node each textile wall's ends couple at, read from what was drawn (Bjørn 8.12.2026: the
 * grid is only a drawing aid; a run drawn to where a frame on a wall ends couples to it, nothing is moved). A node is
 * where the runs' centre lines meet:
 * - a frame on a wall: at a corner with a frame on another wall, the point both runs to (X7); at any other end, its
 *   centre line at the end of its span (the point on the wall's line the stroke was drawn to);
 * - a free-standing run whose end was drawn to the wall's line where a frame's span ends, leaving into that frame's
 *   side: that frame's node there; any other end where it is.
 * Each run's `from` and `to` as its own. A frame's end then stands against what the node holds (a 194, posts.ts).
 * A textile door drawn to a system wall's line moves the wall that is its other jamb back from the wall as it is built
 * (X23, doorShift.ts), and the nodes at its ends with it.
 */
export const nodeEnds = (v: Scene): Ends => nodesOf(v).nodes;

/** Byggeregel X23: the free-standing runs' ends as built, by id: where they were drawn, moved back from a system wall
 *  where a textile door drawn to the wall's line has them as its jamb (doorShift.ts). The frames are built on this
 *  line; it differs from the drawn one only there. */
export const builtEnds = (v: Scene): Ends => nodesOf(v).built;

function nodesOf(v: Scene): { nodes: Ends; built: Ends } {
  const sp = split(v);
  const hit = nodeCache.get(sp);
  if (hit && hit.doors === v.textileDoors) return hit;
  const out = new Map<string, Segment>();
  const r = (p: Point): Point => [r6(p[0]), r6(p[1])];
  // The free ends of frames on walls: where the stroke ended on the wall's line, its node, and the side it is on
  const frameEnds: { at: Point; stored: Point; node: Point; n: Point }[] = [];
  for (const view of sp.walls) {
    const t = v.textiles.find((x) => x.id === view.id);
    const m = sp.on.get(view.id);
    if (!t || !m) continue;
    const w = m.wall;
    const [dx, dy] = wallDirection(w);
    const along = (p: Point) => (p[0] - w.from[0]) * dx + (p[1] - w.from[1]) * dy;
    const node = (e: End): Point => {
      const a = along(t[e]);
      const edge = Math.abs(a - view.from) <= Math.abs(a - (view.from + view.width)) ? view.from : view.from + view.width;
      // In a corner the run already ends where the centre lines cross (coupleCorners)
      if (Math.abs(Math.abs(a - edge) - MOUNT_INSET) > 1e-4) return t[e];
      // Byggeregel X24: a loose end couples to nothing; it stays where it is
      if (t.loose?.includes(e)) return t[e];
      const q = r(onLine(w, m.side, edge));
      frameEnds.push({ at: r(pointAlong(w, edge)), stored: t[e], node: q, n: [-dy * m.side, dx * m.side] });
      return q;
    };
    out.set(t.id, { from: node('from'), to: node('to') });
  }
  for (const t of sp.feet) {
    const [dx, dy] = [t.to[0] - t.from[0], t.to[1] - t.from[1]];
    const node = (e: End): Point => {
      const away: Point = e === 'from' ? [dx, dy] : [-dx, -dy];
      if (t.loose?.includes(e)) return t[e];
      const on = (p: Point) => Math.abs(p[0] - t[e][0]) < EPS && Math.abs(p[1] - t[e][1]) < EPS;
      // Sketches from before 8.12.2026 stored such a run moved on to the frame's end itself: it is joined there too
      const hit = frameEnds.find((f) => (on(f.at) || on(f.stored)) && away[0] * f.n[0] + away[1] * f.n[1] > EPS);
      return hit ? hit.node : t[e];
    };
    out.set(t.id, { from: node('from'), to: node('to') });
  }
  for (const t of v.textiles) if (!out.has(t.id)) out.set(t.id, { from: t.from, to: t.to });
  // A door drawn to a wall's line: the wall that is its other jamb built back from the wall, and every node at the
  // ends that move with it
  const built: Ends = new Map(sp.feet.map((t) => [t.id, { from: t.from, to: t.to }]));
  for (const x of doorShifts(v, sp.feet).values()) {
    const n = x.run && out.get(x.run.id);
    const b = x.run && built.get(x.run.id);
    if (!x.run || !n || !b) continue;
    const add = (p: Point): Point => r([p[0] + x.s[0], p[1] + x.s[1]]);
    const moved = x.run.ends.map((e) => n[e]);
    const at = (p: Point) => moved.some((q) => Math.abs(q[0] - p[0]) < EPS && Math.abs(q[1] - p[1]) < EPS);
    for (const [id, m] of out) {
      if (!at(m.from) && !at(m.to)) continue;
      out.set(id, { from: at(m.from) ? add(m.from) : m.from, to: at(m.to) ? add(m.to) : m.to });
      // A free-standing run meeting the moved one there (a corner at the arm's far end) is built on to the moved node
      // too, so the corner stays one (Bjørn 15.12.2026: a bakrom moved out along the back wall lost its corner)
      const o = id !== x.run.id ? built.get(id) : undefined;
      if (o) built.set(id, { from: at(m.from) ? add(o.from) : o.from, to: at(m.to) ? add(o.to) : o.to });
    }
    built.set(x.run.id, { from: x.run.ends.includes('from') ? add(b.from) : b.from, to: x.run.ends.includes('to') ? add(b.to) : b.to });
  }
  const res = { doors: v.textileDoors, nodes: out, built };
  nodeCache.set(sp, res);
  return res;
}

/** The textile walls mounted on system walls (InFrame), in order, read as spans along their walls; the same array as
 *  long as the textiles and walls are the same. */
export const wallTextiles = (v: Pick<Variant, 'textiles' | 'walls' | 'objects'>): TextileWall[] => split(v).walls;

/** The free-standing textile walls, on foot plates, in order; the same array as long as the textiles and walls are. */
export const freeTextiles = (v: Pick<Variant, 'textiles' | 'walls' | 'objects'>): FreeTextile[] => split(v).feet;

/** The textile walls mounted on counters of Disker og podier (Byggeregel K24), in order, as runs. */
export const counterTextiles = (v: Pick<Variant, 'textiles' | 'walls' | 'objects'>): Textile[] => split(v).counters;

/** The counter and side textile wall `id` is mounted on (K24), or undefined. */
export const onCounterOf = (v: Pick<Variant, 'textiles' | 'walls' | 'objects'>, id: string): OnCounter | undefined => split(v).onCounter.get(id);

/** True when textile wall `id` stands free on foot plates: mounted on neither a system wall nor a counter (X1, K24). An
 *  edit that writes the free-standing ones anew keeps every one this is false for. */
export const standsFree = (v: Pick<Variant, 'textiles' | 'walls' | 'objects'>, id: string): boolean => !split(v).on.has(id) && !split(v).onCounter.has(id);

/** Where textile wall `id` is mounted on a system wall, or undefined when it stands on foot plates or a counter. */
export const mountedOn = (v: Pick<Variant, 'textiles' | 'walls' | 'objects'>, id: string): MountedOn | undefined => split(v).on.get(id);

/** The variant with `list` as its textile walls on system walls, the free-standing ones kept. A textile whose wall is
 *  gone is left out. Each textile wall is there once: a run in `list` is not kept as free-standing too, though its old
 *  run in v may stand free of the walls v has now. */
export function withOnWall<V extends Pick<Variant, 'textiles' | 'walls' | 'stand' | 'objects'>>(v: V, list: TextileWall[]): V {
  const ids = new Set(list.map((t) => t.id));
  const keep = v.textiles.filter((t) => !split(v).on.has(t.id) && !ids.has(t.id));
  const runs = coupleCorners(v, list);
  return { ...v, textiles: keep.length ? [...runs, ...keep] : runs };
}

/** One end of a frame written on a wall: where its span ends, m along the wall, and which way the frame goes from it. */
interface SpanEnd {
  i: number;
  key: End;
  w: Wall;
  side: 1 | -1;
  /** The span's end along w. */
  at: number;
  /** +1 when the frame goes on up the wall from this end, −1 down. */
  into: 1 | -1;
}

/**
 * Byggeregel X7, X23: the runs of the frames in `list`, two frames that meet at a right angle in a corner of system
 * walls (inside or outside, both sides of a T) joined there on a 194: each runs to where the two centre lines cross,
 * and the post stands there (posts.ts; a frame on a wall is seen from one side only, Bjørn 8.12.2026). They meet when
 * each one's span ends at the other's wall line, on faces that make one corner, whatever their heights.
 * Every other end stops `MOUNT_INSET` short of its span, the default rules' half side deduction and air; the project's
 * own are put on by `asBuilt` (X2).
 */
function coupleCorners(
  v: Pick<Variant, 'walls' | 'stand'>,
  list: TextileWall[],
  /** Told of every corner that would be coupled but is chosen loose (X24), where it is and the run ends there. */
  loose?: (p: Point, ends: { id: string; e: End }[]) => void,
): Textile[] {
  const runs: Textile[] = [];
  const ends: SpanEnd[] = [];
  for (const t of list) {
    const r = runOnWall(v, t);
    const w = r && v.walls.find((x) => x.id === t.wallId);
    if (!r || !w) continue;
    const i = runs.push(r) - 1;
    const side = t.side ?? defaultSwing(v.stand, w);
    const lo = Math.max(-SPAN_REACH, t.from);
    const hi = Math.min(wallLength(w) + SPAN_REACH, t.from + t.width);
    // The run goes the wall's way (runOnWall): its from end is the span's low end
    ends.push({ i, key: 'from', w, side, at: lo, into: 1 }, { i, key: 'to', w, side, at: hi, into: -1 });
  }
  // Where a corner would put this end: on its centre line, half a post and half a frame into the frame from the other
  // wall's line (inside the corner), or as far out past it (round the outside)
  const corner = (e: SpanEnd, k: 1 | -1) => onLine(e.w, e.side, e.at + k * e.into * MOUNT_OFFSET);
  const same = (p: Point, q: Point) => Math.abs(p[0] - q[0]) < EPS && Math.abs(p[1] - q[1]) < EPS;
  for (let a = 0; a < ends.length; a++) {
    for (let b = a + 1; b < ends.length; b++) {
      const [e, f] = [ends[a], ends[b]];
      if (e.i === f.i) continue;
      // Byggeregel X24: a corner chosen loose is not coupled; the frames stand as placeFrames puts them (X10)
      const free = !(runs[e.i].loose?.includes(e.key) || runs[f.i].loose?.includes(f.key));
      if (!free && !loose) continue;
      const [ex, ey] = wallDirection(e.w);
      const [fx, fy] = wallDirection(f.w);
      if (Math.abs(ex * fx + ey * fy) > EPS) continue;
      for (const k of [1, -1] as const) {
        const p = corner(e, k);
        if (!same(p, corner(f, k))) continue;
        // Each span ends on the other's wall line: the corner is where both were drawn to
        const near = (x: number | null, at: number) => x !== null && Math.abs(x - at) < EPS;
        if (!near(cornerLine([f.w], e.w, p), e.at) || !near(cornerLine([e.w], f.w, p), f.at)) continue;
        if (!free) {
          loose?.(p, [
            { id: runs[e.i].id, e: e.key },
            { id: runs[f.i].id, e: f.key },
          ]);
          continue;
        }
        runs[e.i] = { ...runs[e.i], [e.key]: p };
        runs[f.i] = { ...runs[f.i], [f.key]: p };
      }
    }
  }
  return runs;
}

/** Byggeregel X24: the corners between frames on system walls that are chosen loose: where they would be coupled, and
 *  the run ends there. */
export function looseWallCorners(v: Pick<Variant, 'textiles' | 'walls' | 'stand' | 'objects'>): { p: Point; ends: { id: string; e: End }[] }[] {
  const list = wallTextiles(v);
  if (!list.some((t) => t.loose?.length)) return [];
  const out: { p: Point; ends: { id: string; e: End }[] }[] = [];
  coupleCorners(v, list, (p, ends) => out.push({ p, ends }));
  return out;
}

/** Byggeregel X7: the textile walls on system walls written again, so frames that meet in a corner are joined there and
 *  one left alone in a corner (the other gone) stops short of it again. v itself when nothing changes. */
export function settleCorners<V extends Pick<Variant, 'textiles' | 'walls' | 'stand' | 'objects'>>(v: V): V {
  const list = wallTextiles(v);
  if (list.length === 0) return v;
  const next = withOnWall(v, list);
  const key = (x: Textile) => JSON.stringify(x);
  const was = new Map(v.textiles.map((t) => [t.id, key(t)]));
  return next.textiles.length === v.textiles.length && next.textiles.every((t) => was.get(t.id) === key(t)) ? v : next;
}

/** The variant with textile wall `t` on its wall face: in place of the one with its id, or added. */
export function putOnWall<V extends Pick<Variant, 'textiles' | 'walls' | 'stand' | 'objects'>>(v: V, t: TextileWall): V {
  const list = wallTextiles(v);
  const i = list.findIndex((x) => x.id === t.id);
  return withOnWall(v, i < 0 ? [...list, t] : list.map((x, j) => (j === i ? t : x)));
}

/** The variant with `list` as its free-standing textile walls, those on system walls and counters kept. */
export function withOnFeet<V extends Pick<Variant, 'textiles' | 'walls' | 'objects'>>(v: V, list: FreeTextile[]): V {
  const ids = new Set(list.map((t) => t.id));
  const keep = v.textiles.filter((t) => (split(v).on.has(t.id) || split(v).onCounter.has(t.id)) && !ids.has(t.id));
  return { ...v, textiles: keep.length ? [...keep, ...list] : list };
}

/**
 * Byggeregel X13, M1: the textile walls mounted in `before` go with their walls into `after`. One the edit left as it
 * was and that is no longer against a wall face goes with its wall: a wall moved, stretched or turned takes it along,
 * at the same place along it; a wall gone takes it away. Runs the edit changed itself are its own business.
 */
export function carryTextiles<V extends Pick<Variant, 'textiles' | 'walls' | 'stand' | 'objects'>>(before: V, after: V): V {
  if (before.walls === after.walls || after.textiles.length === 0) return after;
  const was = split(before);
  if (was.walls.length === 0) return after;
  const old = new Map(before.textiles.map((t) => [t.id, t]));
  let changed = false;
  const textiles = after.textiles.flatMap((t) => {
    if (!was.on.has(t.id) || old.get(t.id) !== t) return [t];
    const view = was.walls.find((x) => x.id === t.id)!;
    const before = was.on.get(t.id)!.wall;
    const w = after.walls.find((x) => x.id === view.wallId);
    // Byggeregel X19: a frame drawn past a free end (more than round a corner) keeps how far it reached past it
    const end = view.from + view.width;
    const pastLo = view.from < -SPAN_REACH - EPS ? -view.from : 0;
    const pastHi = end > wallLength(before) + SPAN_REACH + EPS ? end - wallLength(before) : 0;
    const m = mountOf(after.walls, t);
    const grew = !!m && !!w && m.wall.id === w.id && ((!pastLo && m.t0 < -MOUNT_REACH - EPS) || (!pastHi && m.t1 > wallLength(w) + MOUNT_REACH + EPS));
    if (m && !grew) return [t];
    changed = true;
    // On a wall shorter than the frame, the part still on it
    if (!w) return [];
    const lo = Math.max(-pastLo, view.from);
    const hi = Math.min(wallLength(w) + pastHi, end);
    return runOnWall(after, { ...view, from: lo, width: hi - lo }) ?? [];
  });
  return changed ? { ...after, textiles } : after;
}
