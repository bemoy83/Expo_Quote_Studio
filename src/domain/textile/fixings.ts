// Byggeregel X19: a frame on a system wall stands there because it lies against the face, has room and can be fastened,
// never because it fits a slot between two posts (Bjørn 29.11.2026). This file holds the two parts of that rule read
// from the wall's own geometry: how far along a face a frame may reach (room), and where it can be fastened. Inside a
// span and gross over a free wall end are two outcomes of the same rule, never two types. Pure.
import { minLength, RECIPES, textileFrameOf, type FootPlate } from '../../foga/recipes';
import { minSupports, spreadSupports } from '../../calc/supports';
import { frameInset } from '../../calc/textile/common';
import type { Rules } from '../../rules/rules';
import { faceNormal, type FaceSide } from '../faces';
import { wallDirection, wallLength } from '../grid';
import type { Point, Variant, Wall } from '../types';
import { builtModules } from '../walls';
import { STANDARD_STEP, standardFrames } from './limits';
import { MOUNT_INSET } from './mounts';
import { r3 } from '../geom';

const EPS = 1e-6;

/** Along wall w, m from its start. */
const alongOf = (w: Wall) => {
  const [dx, dy] = wallDirection(w);
  return (p: Point) => (p[0] - w.from[0]) * dx + (p[1] - w.from[1]) * dy;
};
const acrossOf = (w: Wall) => {
  const [dx, dy] = wallDirection(w);
  return (p: Point) => (p[0] - w.from[0]) * -dy + (p[1] - w.from[1]) * dx;
};

/** Where wall w's posts stand, m along it: every end of its built modules (a T or a short module splits them). */
export function wallPosts(v: Variant, w: Wall): number[] {
  const along = alongOf(w);
  const at = new Set<number>();
  for (const m of builtModules(v)) {
    if (m.wallId !== w.id) continue;
    for (const p of [m.a, m.b]) at.add(Math.round(along(p) * 1e6) / 1e6);
  }
  return [...at].sort((a, b) => a - b);
}

/**
 * Byggeregel X19, room: whether the end of wall w at `end` stops a frame on face s, or lets it pass. Another wall
 * standing at that end in line, or leaving it toward the face, is in the way; one leaving it away from the face is not
 * (the frame passes in front of it), nor is nothing.
 */
export function endBlocks(v: Variant, w: Wall, s: FaceSide, end: 'from' | 'to'): boolean {
  const p = w[end];
  const n = faceNormal(w, s);
  const [dx, dy] = wallDirection(w);
  const out = end === 'to' ? 1 : -1;
  for (const m of builtModules(v)) {
    if (m.wallId === w.id) continue;
    for (const [a, b] of [[m.a, m.b], [m.b, m.a]] as const) {
      if (Math.abs(a[0] - p[0]) > EPS || Math.abs(a[1] - p[1]) > EPS) continue;
      const ux = b[0] - a[0];
      const uy = b[1] - a[1];
      // In line: it goes on where this wall ends
      if (Math.abs(ux * -dy + uy * dx) < EPS) {
        if ((ux * dx + uy * dy) * out > EPS) return true;
        continue;
      }
      // Across: in the way when it leaves toward the face
      if (ux * n[0] + uy * n[1] > EPS) return true;
    }
  }
  return false;
}

/**
 * Byggeregel X19, room: how far past the end `end` of wall w a frame on face s may reach, m (0 when the end blocks).
 * The frame may pass a free end (Bjørn 29.11.2026). What stops it is the aisle: no farther out than the stand's edge
 * plus the tolerance Flex already builds with (half a post, 20 mm: the end post's outer face), a wall or a frame
 * standing across its way. How far it reaches past the post decides its support, not whether it may stand (Bjørn
 * 29.11.2026: past 1 m it gets a foot plate, as a free end does).
 */
export function endReach(v: Variant, rules: Rules, w: Wall, s: FaceSide, end: 'from' | 'to'): number {
  if (endBlocks(v, w, s, end)) return 0;
  const [dx, dy] = wallDirection(w);
  const out = end === 'to' ? 1 : -1;
  const p = w[end];
  const tol = rules.wall.post / 2;
  let reach = Infinity;
  // The stand's edge, along the wall's direction
  const lim = (x: number, d: number, size: number) => (d > EPS ? size + tol - x : d < -EPS ? x + tol : Infinity);
  reach = Math.min(reach, lim(p[0], dx * out, v.stand.width), lim(p[1], dy * out, v.stand.depth));
  // A wall across the frame's way: the frame stops at its face
  const along = alongOf(w);
  const across = acrossOf(w);
  const off = s * (rules.wall.post / 2 + rules.textile.depth / 2);
  const L = wallLength(w);
  for (const m of builtModules(v)) {
    if (m.wallId === w.id) continue;
    const a0 = across(m.a) - off;
    const a1 = across(m.b) - off;
    const u0 = along(m.a);
    const u1 = along(m.b);
    // Crosses (or touches) the frame's centre line, past the end
    if (Math.min(a0, a1) > rules.textile.depth / 2 + rules.wall.post / 2 - EPS || Math.max(a0, a1) < -(rules.textile.depth / 2 + rules.wall.post / 2) + EPS) continue;
    const u = Math.abs(u1 - u0) < EPS ? u0 : null;
    if (u === null) continue;
    const past = end === 'to' ? u - L : -u;
    if (past <= EPS) continue;
    reach = Math.min(reach, past - rules.wall.post / 2);
  }
  // Another frame across its way: it stops at that frame's face; one standing right round the corner meets it in a
  // 92LTX instead (X7), so the end stays where it couples
  const half = rules.textile.depth / 2;
  for (const t of v.textiles) {
    const a0 = across(t.from) - off;
    const a1 = across(t.to) - off;
    if (Math.min(a0, a1) > 2 * half - EPS || Math.max(a0, a1) < -2 * half + EPS) continue;
    const u0 = along(t.from);
    if (Math.abs(along(t.to) - u0) > EPS) continue;
    const past = end === 'to' ? u0 - L : -u0;
    if (past <= EPS) continue;
    if (past <= rules.wall.post / 2 + rules.textile.depth + EPS) return 0;
    reach = Math.min(reach, past - half);
  }
  return Math.max(0, reach);
}

/** Byggeregel X9, X19: how far past its end post's centre a gross frame end stands, m: flush with the post's outer
 *  face, so the frame is c/c + one profile, the Flex wall's own size. */
export const grossPast = (rules: Rules) => rules.wall.post / 2;

/** A point a frame on a wall is fastened at: m along the wall, and with what. */
export interface Fixing {
  at: number;
  /** `520`, or the placeholder where a standing 43TX lies over the post and blocks 520 (X19). */
  code: string;
}

/**
 * Byggeregel X19, fastening: the posts of a wall a frame from `f0` to `f1` (m along the wall) can be fastened to. 520 is
 * an angle bracket from the underside of a lying 43TX to a standing 94 in the span (Bjørn 29.11.2026), so it goes on a
 * post the frame's rail runs over with its whole channel free of the frame's standing 43TX. Where it is not (gross, the
 * upright on the end post, or a standard length standing against the post's face, 960 in 1000 c/c; Bjørn 16.12.2026:
 * no solution designed yet), the coupling is a placeholder until one is chosen. A 92LTX corner end (`held`)
 * has no 43TX upright; it counts as a support itself (X2), so its posts are not counted.
 */
export function fixingPosts(posts: readonly number[], f0: number, f1: number, rules: Rules, held: { from: boolean; to: boolean } = { from: false, to: false }): Fixing[] {
  const half = rules.wall.post / 2;
  const prof = rules.textile.depth;
  const w = RECIPES.textileFrame.wall;
  const out: Fixing[] = [];
  for (const p of posts) {
    // A frame on standard lengths stands from face to face (960 in 1000 c/c): it reaches the post but does not cross it
    if (p < f0 - half - EPS || p > f1 + half + EPS) continue;
    if ((held.from && p <= f0 + prof + EPS) || (held.to && p >= f1 - prof - EPS)) continue;
    // 520 only where the frame runs far enough past the post that its channel is free of the standing 43TX (Bjørn
    // 16.12.2026: the upright at least `shift` past c/c with the post, his estimate until sketched); else the
    // placeholder, as at an end post a standard length stands against (960 in 1000 c/c) or lies over (gross). A 92LTX
    // end has no upright.
    const clear = (w.fixing.shift - prof * 500) / 1000;
    const free = (held.from || p - (f0 + prof) >= clear - EPS) && (held.to || f1 - prof - p >= clear - EPS) && p > f0 + EPS && p < f1 - EPS;
    out.push({ at: p, code: free ? w.fixing.code : w.placeholder });
  }
  return out;
}

/** How a frame on a wall is held: the posts it can be fastened to, the foot plates past the wall's ends, and why it
 *  cannot stand there, or null. */
export interface FrameHold {
  fixings: Fixing[];
  /** Foot plates, m along the wall, under the part past a wall end. */
  feet: number[];
  foot: FootPlate;
  /** The outermost post holding the part past each wall end, so it is always fastened; absent where none is past. */
  forced: { from?: number; to?: number };
  problem: string | null;
}

/**
 * Byggeregel X19, X8 (Bjørn 29.11.2026): one support rule along the whole frame, whatever it stands on. Each support is
 * what is there: a post the frame reaches over (520, or the placeholder), a 92LTX corner, else a foot plate. A foot plate
 * goes only past the wall's end, clear of the end post's adjustable foot (F2): against the wall it would stand on it. A
 * part past the end stands as a free end out from its outermost post does (S4, X8: up to 1 m by itself, then feet by
 * the foot plate rule, flush with the frame's end). At least two supports in all, a 92LTX counting as one.
 */
export function frameHold(v: Variant, rules: Rules, w: Wall, f0: number, f1: number, held: { from: boolean; to: boolean } = { from: false, to: false }): FrameHold {
  const posts = wallPosts(v, w);
  const fixings = fixingPosts(posts, f0, f1, rules, held);
  const f = textileFrameOf(rules.textile.inFrame).feet;
  const foot = (f1 - f0) * 1000 < minLength(f.support) - EPS ? f.smallFoot : f.foot;
  const L = wallLength(w);
  const clear = (foot.along + RECIPES.wall.footprint.along) / 2000;
  const flush = foot.along / 2000;
  const feet: number[] = [];
  const forced: { from?: number; to?: number } = {};
  let problem: string | null = null;
  if (!fixings.length) return { fixings, feet, foot, forced, problem: 'Tekstilveggen når ikke over noen stolpe på veggen' };
  // Past each end of the wall: out from the outermost post, as a free end out from a corner
  const past = (end: 'from' | 'to') => {
    const p = end === 'to' ? fixings[fixings.length - 1].at : fixings[0].at;
    const len = (end === 'to' ? f1 - p : p - f0) * 1000;
    const beyond = end === 'to' ? f1 > L + EPS : f0 < -EPS;
    if (held[end] || !beyond) return;
    forced[end] = p;
    const n = minSupports(len, f.support, { from: true, to: false });
    const at = spreadSupports(len, n, f.support, { from: true, to: false }, (need) => [Math.max(flush * 1000, need)]);
    for (const x of at) {
      const u = end === 'to' ? p + x / 1000 : p - x / 1000;
      if (Math.abs(u - p) < clear - EPS) problem = FOOT_ON_FOOT;
      feet.push(u);
    }
  };
  past('from');
  past('to');
  // At least two supports, one under a metre (Bjørn 29.11.2026: under 1 m one guard against toppling is enough, 520 as a
  // foot plate). One post alone holds a longer one only with a foot past the end, flush with the frame's end
  const need = supportsNeeded(rules, f1 - f0);
  const count = () => fixings.length + feet.length + (held.from ? 1 : 0) + (held.to ? 1 : 0);
  if (count() < need) {
    const ends = (['to', 'from'] as const).filter((e) => !held[e] && (e === 'to' ? f1 > L + EPS : f0 < -EPS));
    const e = ends.find((x) => Math.abs((x === 'to' ? f1 - flush : f0 + flush) - fixings[x === 'to' ? fixings.length - 1 : 0].at) >= clear - EPS);
    if (e) feet.push(e === 'to' ? f1 - flush : f0 + flush);
    else problem ??= 'Tekstilveggen når ikke over nok stolper til å festes, og det er ikke plass til en fotplate';
  }
  feet.sort((a, b) => a - b);
  problem ??= fixingProblem([...fixings, ...feet.map((at) => ({ at, code: foot.code }))], f0, f1, held, need);
  return { fixings, feet, foot, forced, problem };
}

const FOOT_ON_FOOT = 'Fotplaten treffer justeringsfoten på veggens endestolpe';

/** Byggeregler X8, X19: the supports a frame `len` m long needs, on a wall as on foot plates (one support rule): one
 *  guard against toppling under a metre (960 counts as one, X9; Bjørn 29.11.2026), else `min`. */
export function supportsNeeded(rules: Rules, len: number): number {
  const f = textileFrameOf(rules.textile.inFrame).feet.support;
  return len * 1000 < minLength(f) - EPS ? 1 : RECIPES.textileFrame.wall.fixing.support.min;
}

/**
 * Byggeregel X19, fastening: why frame f0–f1 cannot be fastened there, or null. The fastenings follow the foot plate
 * rule (X2): at least `min` (supportsNeeded) with a 92LTX corner counting as one, none more than `maxGap` apart, and a
 * free end no more than `maxEnd` past the outermost one.
 */
export function fixingProblem(fixings: readonly Fixing[], f0: number, f1: number, held: { from: boolean; to: boolean } = { from: false, to: false }, min = RECIPES.textileFrame.wall.fixing.support.min): string | null {
  const rule = RECIPES.textileFrame.wall.fixing.support;
  const all = [...(held.from ? [f0] : []), ...fixings.map((x) => x.at), ...(held.to ? [f1] : [])].sort((a, b) => a - b);
  if (all.length < min) return 'Tekstilveggen når ikke over nok stolper til å festes';
  if (!held.from && (all[0] - f0) * 1000 > rule.maxEnd + EPS) return 'Tekstilveggen stikker for langt ut forbi stolpen den er festet til';
  if (!held.to && (f1 - all[all.length - 1]) * 1000 > rule.maxEnd + EPS) return 'Tekstilveggen stikker for langt ut forbi stolpen den er festet til';
  if (all.some((x, i) => i > 0 && (x - all[i - 1]) * 1000 > rule.maxGap + EPS)) return 'For langt mellom stolpene tekstilveggen kan festes til';
  return null;
}

/**
 * Byggeregel X9 with Fin (Bjørn 29.11.2026: «fin» steps in standard lengths, so the stock is reused without a cut): where
 * the end of a frame span on face s of wall w lands, drawn to `moving` with the other end at `fixed`; `out` 1 when it is
 * the high end. On the wall on the stand's 500 grid (onGrid; inside a span a c/c − 40 standard), at least one step
 * from the other end. Past a free end of the wall (X19) where the frame is the standard length nearest (c/c − 40 or
 * gross, c/c + 40), as far as it may reach there. Span offsets along the wall, m (a span is the frame plus the inset at
 * each end, MOUNT_INSET).
 */
export function standardEnd(v: Variant, rules: Rules, w: Wall, s: FaceSide, fixed: number, moving: number, out: 1 | -1): number {
  const L = wallLength(w);
  const step = STANDARD_STEP;
  if (moving > -EPS && moving < L + EPS) {
    const g = onGrid(w, moving);
    return (g - fixed) * out >= step - EPS ? g : onGrid(w, fixed + out * step);
  }
  // The frame stands the rules' inset in from the fixed end (asBuilt) and the stored inset in from the end past the wall
  const gap = frameInset(rules.textile.inFrame) / 1000 + MOUNT_INSET;
  const edge = out > 0 ? L : 0;
  const most = (edge - fixed) * out + endReach(v, rules, w, s, out > 0 ? 'to' : 'from') + MOUNT_INSET;
  const fit = standardFrames(rules).filter((x) => x + gap <= most + EPS);
  if (!fit.length) return moving;
  const want = (moving - fixed) * out - gap;
  const best = fit.reduce((b, x) => (Math.abs(x - want) < Math.abs(b - want) ? x : b));
  return r3(fixed + out * (best + gap));
}


/** Byggeregel X9 with Fin: the point of the stand's 500 grid nearest `u` on wall w, the grid the pen shows (Bjørn
 *  29.11.2026: the pen draws what it shows), inside the wall: on a wall that starts on 250 a step in from its end. */
export function onGrid(w: Wall, u: number): number {
  const [dx, dy] = wallDirection(w);
  const h = Math.abs(dx) > Math.abs(dy);
  const a0 = h ? w.from[0] : w.from[1];
  const d = h ? Math.sign(dx) : Math.sign(dy);
  const L = wallLength(w);
  let t = (Math.round((a0 + d * u) / STANDARD_STEP) * STANDARD_STEP - a0) * d;
  if (t < -EPS) t += STANDARD_STEP;
  if (t > L + EPS) t -= STANDARD_STEP;
  return r3(Math.min(L, Math.max(0, t)));
}
