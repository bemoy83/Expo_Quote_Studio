// One textile wall, two ways to stand (Bjørn 31.10.2026): the textile brush decides by where it is drawn. A stroke on
// a system wall's line is mounted on that wall (InFrame: on the face the stroke was started from, fixed with 520). A
// stroke anywhere else stands free on foot plates (free.ts). A click on a wall face fills its free part.
// Byggeregel X1 (docs/byggeregler.md).
import { addCounterTextile, counterSideAt } from './onCounter';
import type { Rules } from '../../rules/rules';
import { addTextile, addTextileSpan } from './inFrame';
import { faceAt, type FaceSide } from '../faces';
import { addFreeTextile } from './free';
import { wallDirection, wallLength } from '../grid';
import type { Point, Variant, Wall } from '../types';
import { MAGNET } from '../joints';
import { cornerEnds } from './corners';
import { MOUNT_INSET, wallTextiles } from './mounts';
import { endReach, grossPast, onGrid, standardEnd } from './fixings';
import { minSpan, onSteps, STANDARD_STEP, type TextileStep } from './limits';

const EPS = 1e-6;

/** Where a stroke a → b lands: along a wall (offsets t0–t1 on its face s) or free. */
export type TextilePlan = { kind: 'mount'; wall: Wall; s: FaceSide; t0: number; t1: number; u0: number; u1: number } | { kind: 'free' };

/**
 * The wall a stroke lies along: same line, the most overlap. `at` is the pointer where the stroke started, which picks
 * the face.
 */
export function planTextile(v: Variant, a: Point, b: Point, at: { x: number; y: number }): TextilePlan {
  if (Math.abs(a[0] - b[0]) < EPS && Math.abs(a[1] - b[1]) < EPS) return { kind: 'free' };
  let best: TextilePlan = { kind: 'free' };
  let ov = EPS;
  for (const w of v.walls) {
    const [dx, dy] = wallDirection(w);
    // On the wall's line: both ends at zero distance across it
    const across = (p: Point) => Math.abs((p[0] - w.from[0]) * -dy + (p[1] - w.from[1]) * dx);
    if (across(a) > EPS || across(b) > EPS) continue;
    const along = (p: Point) => (p[0] - w.from[0]) * dx + (p[1] - w.from[1]) * dy;
    const t0 = Math.max(0, Math.min(along(a), along(b)));
    const t1 = Math.min(wallLength(w), Math.max(along(a), along(b)));
    if (t1 - t0 > ov) {
      ov = t1 - t0;
      best = { kind: 'mount', wall: w, s: faceAt(v, w, at), t0, t1, u0: Math.min(along(a), along(b)), u1: Math.max(along(a), along(b)) };
    }
  }
  return best;
}

export type TextileResult = { v: Variant; mounted: { id: string } } | { v: Variant; free: { id: string } } | { error: string };

/**
 * Byggeregel X19, X9: a stroke along a wall that goes on past a free end of it. Drawn in whole metres (`gross`) that end
 * stands gross, flush with the end post's outer face (c/c + 40, the Flex wall's own size); else as drawn, as far as
 * the frame may reach there (with Fin standardSpan then puts it on a standard length). Ends on the wall are as drawn. Span offsets along the wall, m.
 */
function pastEnds(v: Variant, rules: Rules, plan: Extract<TextilePlan, { kind: 'mount' }>, gross: boolean): [number, number] {
  const L = wallLength(plan.wall);
  const g = grossPast(rules);
  const end = (u: number, at: 'from' | 'to', edge: number, out: 1 | -1) => {
    const past = (u - edge) * out;
    if (past <= EPS) return null;
    const reach = endReach(v, rules, plan.wall, plan.s, at);
    if (reach <= EPS) return null;
    return edge + out * (Math.min(gross ? g : past, reach) + MOUNT_INSET);
  };
  return [end(plan.u0, 'from', 0, -1) ?? plan.t0, end(plan.u1, 'to', L, 1) ?? plan.t1];
}

/** Place the stroke a → b, started at the pointer `at`: on the wall it lies along, on the side of a counter it started
 *  at (K24), or free-standing. `step` (Bjørn
 *  29.11.2026, limits.ts): `metre`, drawn in whole metres; `standard` (Fin), on a wall its ends on the stand's 500 grid,
 *  free-standing in 500 steps; `free` (Fri), as drawn (Byggeregel X9). A free-standing run is stored as
 *  the stroke: the calc builds the frame on it, half the side deduction and air in at each free end (a 2 m stroke is a
 *  1970 frame) and out to the corner point at a 92LTX, so strokes drawn on from one another meet in a corner (X7, X8). */
export function drawTextile(v: Variant, rules: Rules, a: Point, b: Point, at: { x: number; y: number }, step: TextileStep = 'free'): TextileResult {
  const found = planTextile(v, a, b, at);
  if (found.kind === 'mount') {
    let [t0, t1] = pastEnds(v, rules, found, step === 'metre');
    if (step === 'standard') [t0, t1] = standardSpan(v, rules, found, t0, t1);
    const r = addTextileSpan(v, rules, found.wall.id, found.s, t0, t1);
    if (!('error' in r)) return { v: r.v, mounted: { id: r.id } };
    // Where it cannot stand, as far as it can from where the stroke started, as free-standing (longestFree)
    return longestMounted(v, rules, found, a, b, t0, t1, step) ?? r;
  }
  // Byggeregel K24: started at a side of a counter, it goes on that side as the rules build it, whatever the stroke
  const side = counterSideAt(v, [at.x, at.y]);
  if (side) {
    const c = addCounterTextile(v, side.counter.id, side.side);
    return 'error' in c ? c : { v: c.v, free: { id: c.id } };
  }
  if (step === 'standard') b = alongTo(a, b, onSteps(runLength(a, b)));
  [a, b] = toFrameEnd(v, a, b);
  const r = addFreeTextile(v, rules, a, b);
  if (!('error' in r)) return { v: r.v, free: { id: r.id } };
  // Stopped by a system wall or another textile wall: as far as it can stand from where the stroke started
  const s = longestFree(v, rules, a, b, step === 'standard');
  return s ?? r;
}

/**
 * A stroke along a wall whose span cannot stand there (X19: too few posts, no room): the end drawn to comes back toward
 * the start in the pen's own steps (whole metres, Fin's 500 grid and standard lengths, Fri's 50 mm) until the frame can,
 * so the pen keeps showing what a release lays during a drag (Bjørn 29.11.2026). Null when no part of it can.
 */
function longestMounted(v: Variant, rules: Rules, plan: Extract<TextilePlan, { kind: 'mount' }>, a: Point, b: Point, t0: number, t1: number, step: TextileStep): TextileResult | null {
  const [dx, dy] = wallDirection(plan.wall);
  const along = (p: Point) => (p[0] - plan.wall.from[0]) * dx + (p[1] - plan.wall.from[1]) * dy;
  const out: 1 | -1 = along(b) >= along(a) ? 1 : -1;
  const [fixed, moving] = out > 0 ? [t0, t1] : [t1, t0];
  const back = step === 'metre' ? 1 : step === 'standard' ? STANDARD_STEP : 0.05;
  const at = (m: number) => (step === 'standard' ? standardEnd(v, rules, plan.wall, plan.s, fixed, m, out) : step === 'metre' ? fixed + out * Math.floor((m - fixed) * out + EPS) : r3(m));
  let last = moving;
  for (let k = 1; ; k++) {
    const raw = moving - out * k * back;
    // Stops once the pen's step has come back past the shortest span, whatever the end snaps to
    if ((raw - fixed) * out < minSpan(rules) - EPS) return null;
    const m = at(raw);
    if ((m - fixed) * out < minSpan(rules) - EPS) return null;
    if (Math.abs(m - last) < EPS) continue;
    last = m;
    const r = addTextileSpan(v, rules, plan.wall.id, plan.s, Math.min(fixed, m), Math.max(fixed, m));
    if (!('error' in r)) return { v: r.v, mounted: { id: r.id } };
  }
}

/** Byggeregel X9 with Fin: the span drawn [t0, t1] with its ends where Fin puts them (fixings.standardEnd): an end on
 *  the wall on the stand's 500 grid first, then the other from it. */
function standardSpan(v: Variant, rules: Rules, plan: Extract<TextilePlan, { kind: 'mount' }>, t0: number, t1: number): [number, number] {
  const L = wallLength(plan.wall);
  if (t0 > -EPS) {
    const lo = onGrid(plan.wall, t0);
    return [lo, standardEnd(v, rules, plan.wall, plan.s, lo, t1, 1)];
  }
  const hi = t1 < L + EPS ? onGrid(plan.wall, t1) : t1;
  return [standardEnd(v, rules, plan.wall, plan.s, hi, t0, -1), hi];
}

const runLength = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** The point `L` m from a toward b. */
const alongTo = (a: Point, b: Point, L: number): Point => {
  const d = runLength(a, b);
  const [ux, uy] = d > EPS ? [(b[0] - a[0]) / d, (b[1] - a[1]) / d] : [1, 0];
  return [r3(a[0] + ux * L), r3(a[1] + uy * L)];
};

/**
 * Byggeregler X11, M4: a free-standing stroke with an end within the magnet of the free end of a frame on a system
 * wall, at a right angle to it, drawn onto that end so the two meet at a 92LTX (X7). The stroke keeps its direction;
 * the other end only moves across with it. As drawn when no such end is near.
 */
export function toFrameEnd(v: Variant, a: Point, b: Point): [Point, Point] {
  const h = Math.abs(a[1] - b[1]) < EPS;
  const corners = cornerEnds(v);
  let best: [Point, Point] | null = null;
  let bd = Infinity;
  for (const t of wallTextiles(v)) {
    const run = v.textiles.find((x) => x.id === t.id)!;
    // The frame at a right angle to the stroke
    if ((Math.abs(run.from[1] - run.to[1]) < EPS) === h) continue;
    for (const key of ['from', 'to'] as const) {
      if (corners.get(t.id)?.[key]) continue;
      const q = run[key];
      for (const [p, o] of [[a, b], [b, a]] as const) {
        if (Math.abs(q[0] - p[0]) > MAGNET + EPS || Math.abs(q[1] - p[1]) > MAGNET + EPS) continue;
        const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (d >= bd) continue;
        bd = d;
        const other: Point = h ? [o[0], q[1]] : [q[0], o[1]];
        best = p === a ? [q, other] : [other, q];
      }
    }
  }
  return best ?? [a, b];
}

/**
 * The longest free-standing run from a toward b that can stand, in steps of the textile grid (Bjørn 6.11.2026: the
 * brush shows and lays only what is free); with Fin (`standard`) the longest standard length (X9). Null when no part
 * of it can.
 */
function longestFree(v: Variant, rules: Rules, a: Point, b: Point, standard: boolean): TextileResult | null {
  const L = runLength(a, b);
  const step = rules.textile.grid;
  const tries: number[] = [];
  if (standard) for (let d = onSteps(L) - STANDARD_STEP; d >= STANDARD_STEP - EPS; d -= STANDARD_STEP) tries.push(r3(d));
  else for (let d = Math.round((L - step) / step) * step; d >= rules.textile.minLength - EPS; d -= step) tries.push(d);
  for (const d of tries) {
    const r = addFreeTextile(v, rules, a, alongTo(a, b, d));
    if (!('error' in r)) return { v: r.v, free: { id: r.id } };
  }
  return null;
}

const r3 = (x: number) => Math.round(x * 1000) / 1000;

/** A click on a wall face: a mounted textile filling its free part. */
export function fillFace(v: Variant, rules: Rules, wallId: string, s: FaceSide, t: number): TextileResult {
  const r = addTextile(v, rules, wallId, s, t);
  return r ? { v: r.v, mounted: { id: r.id } } : { error: 'Ingen ledig veggflate her' };
}
