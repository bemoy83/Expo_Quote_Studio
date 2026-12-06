// Byggeregel K24 (Bjørn 5.12.2026): a 43TX frame mounted on the outside of a counter of Disker og podier. It is the same
// textile wall as everywhere (X1): a run in plan, mounted because it stands against one of the counter's Flex faces
// (domain/flexFaces.ts) and holds that counter's id (`Textile.counter`): a frame standing free against a counter stands
// in the same place, so unlike on a wall (F2) the place alone cannot say it is mounted. Only what the place cannot tell
// is stored. The frames lie on the outside of the counter, never in a 92LTX corner;
// the rules decide where each one ends, so after any edit the frames on a counter are written again as the rules build
// them (`settleCounterTextiles`):
//   - as high as the counter where it stands, one frame per height (they meet butt to butt at the node);
//   - flush with the counter's outer face at a corner (1020 for 1 m, a cut length), and where the side round the corner
//     has textile too, the frame on the longer side (the front on equal ones) lies outside the other and runs a frame's
//     depth past the corner; in an inner corner the other stops against it;
//   - never over a light opening that is open or has a sliding door (K16, K17): it ends flush with the post's edge there,
//     so the post is covered and the light opening is free.
// Which parts of a side carry textile is read from the frames standing there: a frame covers the stretch it overlaps.
// Pure; mm in the counter's own coordinates, m in the plan.
import { RECIPES } from '../../foga/recipes';
import { RULES } from '../../rules/rules';
import { toLocal, toPlan, turn } from '../counterShape';
import { counterFaces, counterSides, mountOffset, onFace, sidePoint, type CounterSide, type FlexFace } from '../flexFaces';
import { nextId } from '../ids';
import { lightsOf, onSide, partKey, partsOn, podiumParts, type PodiumPart } from '../podiumFaces';
import { covered } from '../podiumSections';
import type { PlacedObject, Point, Textile, TextileFace, Variant } from '../types';

const R = RECIPES.counter;
const EPS = 1e-6;
const r6 = (x: number) => Math.round(x * 1e6) / 1e6 + 0;

type V = Pick<Variant, 'textiles' | 'walls' | 'objects'>;

/** Where a run stands on a counter: the counter, the face (one straight side of its outline) and the frame's ends along
 *  the face from its `from`, m. */
export interface OnCounter {
  counter: PlacedObject;
  face: FlexFace;
  side: CounterSide;
  t0: number;
  t1: number;
}

/** Byggeregel K24, X13: the face of its counter (`t.counter`) run t stands against, or null: none without a counter, or
 *  off its closed sides. The longest overlap wins. */
export function counterMountOf(objects: readonly PlacedObject[], t: Pick<Textile, 'from' | 'to' | 'counter'>): OnCounter | null {
  const c = t.counter ? objects.find((o) => o.id === t.counter) : undefined;
  if (!c) return null;
  let best: OnCounter | null = null;
  for (const f of counterFaces(c)) {
    const on = onFace(f, t);
    if (on && f.host.kind === 'counter' && (!best || on.t1 - on.t0 > best.t1 - best.t0)) best = { counter: c, face: f, side: f.host.side, t0: on.t0, t1: on.t1 };
  }
  return best;
}

/** One frame on a counter side as the rules build it: its ends along the side (mm, `a` < `b`), and its height (mm, from
 *  the floor to the top of the counter's rail, K12). */
interface Stretch {
  side: CounterSide;
  /** Its parts' node span, before the ends are set. */
  n0: number;
  n1: number;
  a: number;
  b: number;
  h: number;
}

const depthMm = () => RULES.textile.depth * 1000;
const closed = (sections: Parameters<typeof lightsOf>[0], p: PodiumPart) => lightsOf(sections, p).every((k) => k === null);

/** The stretches of a side that a frame can cover (K24): closed parts of one height in a row, split at a light opening
 *  that is open or has a sliding door, and where the height changes. Ends not yet set. */
function stretchesOf(c: PlacedObject, side: CounterSide): Stretch[] {
  const sections = c.sections!;
  const parts = podiumParts(sections).filter(onSide(side)).sort((p, q) => p.a - q.a);
  const out: Stretch[] = [];
  let cur: Stretch | null = null;
  for (const p of parts) {
    const h = sections[p.section].h + R.railHeight;
    if (!closed(sections, p)) {
      cur = null;
      continue;
    }
    if (cur && Math.abs(cur.n1 - p.a) < EPS && cur.h === h) cur.n1 = p.b;
    else {
      cur = { side, n0: p.a, n1: p.b, a: p.a, b: p.b, h };
      out.push(cur);
    }
  }
  return out;
}

/** The part next to node `n` on the side, the way `d` goes along it, if any. */
function neighbour(c: PlacedObject, side: CounterSide, n: number, d: -1 | 1): PodiumPart | undefined {
  return podiumParts(c.sections!)
    .filter(onSide(side))
    .find((p) => Math.abs((d > 0 ? p.a : p.b) - n) < EPS);
}

/** Whether the corner at node `n`, the side's end the way `d` goes, is an inner corner: the outline turns outward. */
function inner(c: PlacedObject, side: CounterSide, n: number, d: -1 | 1): boolean {
  const [x, z] = sidePoint(side, n + d, 1);
  return covered(c.sections!, x, z);
}

/** The side round the corner at node `n` of `side`. */
function roundCorner(sides: readonly CounterSide[], side: CounterSide, n: number): CounterSide | undefined {
  return sides.find((o) => o.axis !== side.axis && Math.abs(o.at - n) < EPS && (Math.abs(o.a - side.at) < EPS || Math.abs(o.b - side.at) < EPS));
}

/** At a corner where both sides have textile, which frame lies outside (K24, Bjørn 5.12.2026): the one on the longer
 *  side, the front and back (across z) on equal ones. */
const outside = (s: CounterSide, o: CounterSide) => s.b - s.a > o.b - o.a + EPS || (Math.abs(s.b - s.a - (o.b - o.a)) < EPS && s.axis === 'z');

const sameSide = (p: CounterSide, q: CounterSide) => p.axis === q.axis && p.out === q.out && Math.abs(p.at - q.at) < EPS && Math.abs(p.a - q.a) < EPS;

/** The run of a frame on a counter side, from `a` to `b` mm along, on its centre line (K24, X13). */
function runOf(c: PlacedObject, side: CounterSide, a: number, b: number): [Point, Point] {
  const across = mountOffset({ out: R.face / 1000 }) * 1000;
  const p = (t: number) => {
    const q = toPlan(c, sidePoint(side, t, across));
    return [r6(q[0]), r6(q[1])] as Point;
  };
  return [p(a), p(b)];
}

/** The face of a run that looks out from the counter: A is the run's left normal. */
function outKey(face: FlexFace, from: Point, to: Point): 'a' | 'b' {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  return -dy * face.normal[0] + dx * face.normal[1] > 0 ? 'a' : 'b';
}

const hasFace = (f?: TextileFace): f is TextileFace => !!f && Object.keys(f).length > 0;

/**
 * Byggeregel K24: every frame on every counter written as the rules build it, from the stretches the frames standing
 * there cover. A frame keeps its id, its motif and fill on the face that looks out, and the face toward the counter;
 * a stretch it now only partly covers (a height changed, a door put in) gets a frame of its own with the same faces.
 * v itself when nothing changes.
 */
export function settleCounterTextiles<T extends V>(v: T): T {
  if (!v.textiles.length) return v;
  // The runs on each counter, by the side they stand on
  const on = new Map<string, { t: Textile; m: OnCounter }[]>();
  for (const t of v.textiles) {
    const m = counterMountOf(v.objects, t);
    if (!m) continue;
    on.set(m.counter.id, [...(on.get(m.counter.id) ?? []), { t, m }]);
  }
  if (!on.size) return v;
  const replace = new Map<string, Textile[]>();
  const taken = new Set(v.textiles.map((t) => t.id));
  for (const [cid, runs] of on) {
    const c = v.objects.find((o) => o.id === cid)!;
    const sides = counterSides(c);
    // Which stretches carry textile: those a frame standing there overlaps
    const all = sides.flatMap((side) => stretchesOf(c, side).map((s) => ({ s, by: runs.filter((r) => sameSide(r.m.side, side) && Math.min(r.m.t1 * 1000 + side.a, s.n1) - Math.max(r.m.t0 * 1000 + side.a, s.n0) > 1) })));
    const kept = all.filter((x) => x.by.length);
    const hasAt = (side: CounterSide, n: number) => kept.some((x) => sameSide(x.s.side, side) && (Math.abs(x.s.n0 - n) < EPS || Math.abs(x.s.n1 - n) < EPS));
    const used = new Set<string>();
    for (const { s, by } of kept) {
      // Each end by what is next to it: a corner, a light opening, or a part of another height
      for (const d of [-1, 1] as const) {
        const n = d < 0 ? s.n0 : s.n1;
        const next = neighbour(c, s.side, n, d);
        let at = n;
        if (next) at = closed(c.sections!, next) ? n : n + d * R.joint;
        else {
          const other = roundCorner(sides, s.side, n);
          const both = !!other && hasAt(other, s.side.at);
          if (inner(c, s.side, n, d)) at = n - d * R.face - (both && !outside(s.side, other!) ? d * depthMm() : 0);
          else at = n + d * R.face + (both && outside(s.side, other!) ? d * depthMm() : 0);
        }
        if (d < 0) s.a = at;
        else s.b = at;
      }
      const [from, to] = runOf(c, s.side, s.a, s.b);
      // The frame it was: the one overlapping it most that is not already used
      const overlap = (r: (typeof by)[number]) => Math.min(r.m.t1 * 1000 + s.side.a, s.b) - Math.max(r.m.t0 * 1000 + s.side.a, s.a);
      const was = [...by].sort((p, q) => overlap(q) - overlap(p));
      const own = was.find((r) => !used.has(r.t.id));
      const src = own ?? was[0];
      const id = own ? own.t.id : nextId(taken, 't');
      taken.add(id);
      used.add(id);
      const face = counterFaces(c).find((f) => f.host.kind === 'counter' && sameSide(f.host.side, s.side))!;
      const k = outKey(face, from, to);
      const k0 = outKey(src.m.face, src.t.from, src.t.to);
      const seen = src.t[k0];
      const back = src.t[k0 === 'a' ? 'b' : 'a'];
      const run: Textile = {
        id,
        from,
        to,
        ...(hasFace(seen) ? { [k]: seen } : {}),
        ...(hasFace(back) ? { [k === 'a' ? 'b' : 'a']: back } : {}),
        height: s.h / 1000,
        counter: c.id,
      };
      replace.set(src.t.id, [...(replace.get(src.t.id) ?? []), run]);
    }
    for (const r of runs) if (!replace.has(r.t.id)) replace.set(r.t.id, []);
  }
  const textiles = v.textiles.flatMap((t) => {
    const r = replace.get(t.id);
    if (!r) return [t];
    // Its own id first, where it was in the list (the position numbers, X16)
    return [...r].sort((p, q) => (p.id === t.id ? -1 : q.id === t.id ? 1 : 0));
  });
  const key = (x: Textile) => JSON.stringify(x);
  if (textiles.length === v.textiles.length && textiles.every((t, i) => key(t) === key(v.textiles[i]))) return v;
  return { ...v, textiles };
}

/**
 * Byggeregel K24, M1: the frames on counters in `before` go with their counter into `after`. A frame the edit left as
 * it was goes where its counter went: moved or turned with it, and onto the side it stood on when a grip moved that
 * side, or when a link was broken and the counter's id changed. A frame whose side is gone (the counter removed, or the
 * side now inside the counter) goes away with it. Runs the edit changed itself are its own business.
 */
export function carryCounterTextiles<T extends V>(before: T, after: T): T {
  if (before.objects === after.objects || !after.textiles.length) return after;
  const old = new Map(before.textiles.map((t) => [t.id, t]));
  let changed = false;
  const textiles = after.textiles.flatMap((t) => {
    if (old.get(t.id) !== t) return [t];
    const m = counterMountOf(before.objects, t);
    if (!m) return [t];
    const now = after.objects.find((o) => o.id === m.counter.id);
    if (now === m.counter) return [t];
    changed = true;
    // With its counter, as it stood in the counter's own coordinates
    const host = now ?? m.counter;
    const moved = (p: Point): Point => toPlan(host, toLocal(m.counter, p));
    const run = { from: moved(t.from), to: moved(t.to) };
    // Onto the nearest face of a counter that looks the way its side looks now and runs along it
    const want = turn(m.side.axis === 'x' ? [m.side.out, 0] : [0, m.side.out], host.rot);
    const counters = now ? [now] : after.objects.filter((o) => o.sections?.length);
    let best: { f: FlexFace; d: number } | null = null;
    for (const c of counters)
      for (const f of counterFaces(c)) {
        if (f.normal[0] * want[0] + f.normal[1] * want[1] < 1 - EPS) continue;
        const [ux, uy] = [f.to[0] - f.from[0], f.to[1] - f.from[1]];
        const L = Math.hypot(ux, uy);
        const along = (p: Point) => ((p[0] - f.from[0]) * ux + (p[1] - f.from[1]) * uy) / L;
        const [a, b] = [along(run.from), along(run.to)].sort((x, y) => x - y);
        if (Math.min(b, L) - Math.max(a, 0) <= EPS) continue;
        const across = (run.from[0] - f.from[0]) * f.normal[0] + (run.from[1] - f.from[1]) * f.normal[1];
        const d = Math.abs(across - mountOffset(f));
        // Without its own counter, only one it now stands at (a link broken, Byggeregel K15)
        if (!now && d > 0.05) continue;
        if (!best || d < best.d) best = { f, d };
      }
    if (!best) return [];
    const f = best.f;
    const shift = mountOffset(f) - ((run.from[0] - f.from[0]) * f.normal[0] + (run.from[1] - f.from[1]) * f.normal[1]);
    const onto = (p: Point): Point => [r6(p[0] + f.normal[0] * shift), r6(p[1] + f.normal[1] * shift)];
    // Its counter now: the same, or the one it stands at when the link was broken
    const counter = f.host.kind === 'counter' ? f.host.counter.id : t.counter;
    return [{ ...t, from: onto(run.from), to: onto(run.to), counter }];
  });
  return changed ? { ...after, textiles } : after;
}

/** A frame on a counter side as it stands (K24): along the side from `a` to `b` (mm, counter frame, `a` < `b`), its height
 *  from the floor (mm) and the face that looks out from the counter. */
export interface SideFrame {
  t: Textile;
  a: number;
  b: number;
  h: number;
  face: TextileFace;
}

/** Byggeregel K24: the frames mounted on side `side` of counter `id`, along it. */
export function framesOnSide(v: V, id: string, side: CounterSide): SideFrame[] {
  const out: SideFrame[] = [];
  for (const t of v.textiles) {
    if (t.counter !== id) continue;
    const m = counterMountOf(v.objects, t);
    if (!m || !sameSide(m.side, side)) continue;
    out.push({ t, a: m.t0 * 1000 + side.a, b: m.t1 * 1000 + side.a, h: (t.height ?? 0) * 1000, face: t[outKey(m.face, t.from, t.to)] ?? {} });
  }
  return out.sort((p, q) => p.a - q.a);
}

/** Byggeregel K24, K20: the parts of counter `id` a frame on it covers (partKey), so print and decals on them are never
 *  seen: a part is covered when its middle is under a frame (a frame reaches a post's width past a closed part only). */
export function framedParts(v: V, id: string): Set<string> {
  const c = v.objects.find((o) => o.id === id);
  const out = new Set<string>();
  if (!c?.sections?.length || !v.textiles.some((t) => t.counter === id)) return out;
  for (const side of counterSides(c)) {
    const frames = framesOnSide(v, id, side);
    if (!frames.length) continue;
    for (const p of partsOn(c.sections, side)) {
      const mid = (p.a + p.b) / 2;
      if (frames.some((f) => mid > f.a && mid < f.b)) out.add(partKey(p));
    }
  }
  return out;
}

/** The frames on the same counter side as frame `id` (K24), its own among them; just its own when it is on none. */
export function sideFrames(v: V, id: string): string[] {
  const t = v.textiles.find((x) => x.id === id);
  const m = t && counterMountOf(v.objects, t);
  if (!m) return [id];
  return v.textiles.filter((x) => x.counter === m.counter.id && onFace(m.face, x)).map((x) => x.id);
}

/** Where a run lies by a counter face (K24, X13): the counter and its face, how far the run's centre line is out from
 *  the mount line (signed, along the face's normal; 0 on it) and its overlap along the face, m. */
export interface NearCounter {
  counter: PlacedObject;
  face: FlexFace;
  off: number;
  t0: number;
  t1: number;
}

/** Byggeregel K24, X13: the closed counter side a run lies parallel to within `reach` of the line a frame mounted there
 *  stands on, overlapping it along: the nearest, then the one it overlaps most. */
export function counterFaceNear(objects: readonly PlacedObject[], run: Pick<Textile, 'from' | 'to'>, reach: number): NearCounter | null {
  let best: NearCounter | null = null;
  for (const c of objects) {
    if (!c.sections?.length) continue;
    for (const f of counterFaces(c)) {
      const [dx, dy] = [f.to[0] - f.from[0], f.to[1] - f.from[1]];
      const L = Math.hypot(dx, dy);
      if (L < EPS) continue;
      const out = (p: Point) => (p[0] - f.from[0]) * f.normal[0] + (p[1] - f.from[1]) * f.normal[1] - mountOffset(f);
      const off = out(run.from);
      if (Math.abs(off - out(run.to)) > EPS || Math.abs(off) > reach + EPS) continue;
      const along = (p: Point) => ((p[0] - f.from[0]) * dx + (p[1] - f.from[1]) * dy) / L;
      const t0 = Math.max(0, Math.min(along(run.from), along(run.to)));
      const t1 = Math.min(L, Math.max(along(run.from), along(run.to)));
      if (t1 - t0 <= EPS) continue;
      const better = !best || Math.abs(off) < Math.abs(best.off) - EPS || (Math.abs(Math.abs(off) - Math.abs(best.off)) <= EPS && t1 - t0 > best.t1 - best.t0);
      if (better) best = { counter: c, face: f, off, t0, t1 };
    }
  }
  return best;
}

/**
 * Byggeregel K24, X13: textile wall `id`, standing as `run`, mounted on the counter face it lies by (`near`). It goes onto
 * the line a frame there stands on, keeps its id and both faces (the one that looks out from the counter is seen), and
 * the rules build it as every frame on a counter: over the closed stretches it overlaps, as high as the counter, one per
 * height (`settleCounterTextiles`). Null when it does not end up there: the side is open where it lies, or frames there
 * already cover it.
 */
export function mountOnCounter<T extends V>(v: T, id: string, run: Pick<Textile, 'from' | 'to'>, near: NearCounter): { v: T; id: string } | null {
  const t = v.textiles.find((x) => x.id === id);
  if (!t) return null;
  const shift = (p: Point): Point => [r6(p[0] - near.face.normal[0] * near.off), r6(p[1] - near.face.normal[1] * near.off)];
  const { height: _h, ...rest } = t;
  const on: Textile = { ...rest, from: shift(run.from), to: shift(run.to), counter: near.counter.id };
  const next = settleCounterTextiles({ ...v, textiles: v.textiles.map((x) => (x.id === id ? on : x)) });
  return next.textiles.some((x) => x.id === id && x.counter === near.counter.id) ? { v: next, id } : null;
}

/** How near a counter side the textile pen takes it, mm from the outer face: outside as far as the counter pen reaches
 *  a side (K10), inside up to the middle of a half-metre part. */
const SIDE_REACH = { out: 300, in: 250 };

/** Byggeregel K24: the counter side the textile pen at plan point q points at, the nearest within reach, or null. */
export function counterSideAt(v: Pick<Variant, 'objects'>, q: Point): { counter: PlacedObject; side: CounterSide } | null {
  let best: { counter: PlacedObject; side: CounterSide; d: number } | null = null;
  for (const c of v.objects) {
    if (!c.sections?.length) continue;
    const [u, w] = toLocal(c, q);
    for (const side of counterSides(c)) {
      const [across, t] = side.axis === 'x' ? [u, w] : [w, u];
      const d = (across - side.at) * side.out - R.face;
      if (d > SIDE_REACH.out || d < -SIDE_REACH.in || t < side.a || t > side.b) continue;
      if (!best || Math.abs(d) < Math.abs(best.d)) best = { counter: c, side, d };
    }
  }
  return best && { counter: best.counter, side: best.side };
}

/**
 * Byggeregel K24: textile on a counter side, as the rules build it: a frame on every stretch of it that can carry one
 * (one per height, none over an open light opening or a sliding door). The new frames are printed, without a motif yet.
 */
export function addCounterTextile<T extends V>(v: T, counterId: string, side: CounterSide): { v: T; id: string } | { error: string } {
  const c = v.objects.find((o) => o.id === counterId);
  if (!c?.sections?.length) return { error: 'Disken finnes ikke' };
  if (!stretchesOf(c, side).length) return { error: 'Siden er åpen eller har skyvedør: tekstilveggen kan ikke stå over en åpning' };
  const face = counterFaces(c).find((f) => f.host.kind === 'counter' && sameSide(f.host.side, side))!;
  const on = (x: V) => x.textiles.filter((t) => t.counter === c.id && onFace(face, t));
  const had = on(v);
  const id = nextId(v.textiles.map((t) => t.id), 't');
  const [from, to] = runOf(c, side, side.a, side.b);
  // The frames already there keep their ids and faces: the new run only covers what they leave
  const next = settleCounterTextiles({ ...v, textiles: [...v.textiles, { id, from, to, counter: c.id }] });
  const now = on(next);
  if (now.length <= had.length) return { error: 'Siden har tekstilvegg fra før' };
  return { v: next, id: (now.find((t) => !had.some((h) => h.id === t.id)) ?? now[0]).id };
}

/**
 * Byggeregel K24, X13: «Løsne» on a frame on a counter: it lets go of the counter and stands free where it is, on foot
 * plates with textile on both faces (F2), the counter lifted on inserts over them (K23). v itself when it is on none.
 */
export function loosenCounterTextile<T extends V>(v: T, id: string): T {
  const t = v.textiles.find((x) => x.id === id);
  if (!t?.counter) return v;
  const free: Textile = { ...t };
  delete free.counter;
  return { ...v, textiles: v.textiles.map((x) => (x.id === id ? free : x)) };
}
