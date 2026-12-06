// Where the 43TX frames physically stand, in plan: InFrame in front of its wall face, moved where two frames not joined
// at a 92LTX (different heights) would clash in an inner corner, and free-standing runs stopped where a wall or frame
// they end against in a T begins. Byggeregler X7, X10, X11, F1
// (docs/byggeregler.md). The sketch keeps the frames where they were drawn; this is derived, like the beam layout, so
// a frame comes back when the other one goes. Used by the beam lift (calc/beams/beamLift.ts), the free frames
// (calc/textile/free.ts), the plan and 3D.
import { cornerJamb, postEnds } from '../../domain/textile/posts';
import { doorEnds } from '../../domain/textile/door';
import { sideOf } from '../../domain/faces';
import { onSpan, wallDirection, wallLength } from '../../domain/grid';
import { builtModules } from '../../domain/walls';
import { runDirection, runLength } from '../../domain/textile/free';
import { textileHeight, textileOffset } from '../../domain/textile/inFrame';
import type { Point, TextileWall, Variant, Wall } from '../../domain/types';
import type { Rules } from '../../rules/rules';
import { asBuilt } from '../../domain/textile/asBuilt';
import { frameCorners, freeTextiles, mountedOn, wallTextiles } from '../../domain/textile/mounts';
import { cornerEnds } from '../../domain/textile/corners';
import { cornerLeg } from './common';
import { frameInset } from './inFrame';

export interface Box {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** Overlap by more than a hair: touching is no clash. */
const HAIR = 1e-4;
const EPS = 1e-6;
export const overlaps = (a: Box, b: Box) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > HAIR && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > HAIR;

/** The box around a straight piece from a to b, `t0`..`t1` across it (along its left normal). Pieces are axis-aligned. */
export function boxOf(a: Point, b: Point, t0: number, t1: number): Box {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const n: Point = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
  const xs = [a[0] + n[0] * t0, a[0] + n[0] * t1, b[0] + n[0] * t0, b[0] + n[0] * t1];
  const ys = [a[1] + n[1] * t0, a[1] + n[1] * t1, b[1] + n[1] * t0, b[1] + n[1] * t1];
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

/** One InFrame frame as it stands. */
export interface PlacedFrame {
  t: TextileWall;
  w: Wall;
  /** Face of the wall it stands on. */
  side: 1 | -1;
  /** Moved along the wall, m, from → to positive (X10). 0 where drawn. */
  shift: number;
  /** The frame's edges along the wall, m from the wall's start, shift included. */
  lo: number;
  hi: number;
  /** Its top, m: every frame stands on the floor. */
  top: number;
  box: Box;
  /** Joined to another frame at a 92LTX (X7): it stays where it is drawn. */
  corner: boolean;
}

export interface Placement {
  frames: PlacedFrame[];
  /** Where the ends of free-standing frames stand on their runs (X8, X11). */
  trims: Map<string, FreeTrim>;
}

/** The frame's box in plan: `lo`..`hi` along the wall, from the post's face out one frame depth on its face. */
function frameBox(rules: Rules, w: Wall, side: 1 | -1, lo: number, hi: number): Box {
  const [dx, dy] = wallDirection(w);
  const at = (s: number): Point => [w.from[0] + dx * s, w.from[1] + dy * s];
  const mid = textileOffset(rules);
  const depth = rules.textile.depth;
  const [t0, t1] = [side * (mid - depth / 2), side * (mid + depth / 2)];
  return boxOf(at(lo), at(hi), Math.min(t0, t1), Math.max(t0, t1));
}

const isHorizontal = (w: Wall) => Math.abs(w.from[1] - w.to[1]) < EPS;
const centre = (b: Box): Point => [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];

/**
 * InFrame frames where they stand. Two frames on walls at a right angle that would take the same place (an inner
 * corner) do not overlap: the one on the longer wall stays (on equal walls the one along x), the other keeps its
 * standard length and moves along its wall, away from the corner, until it stands right against the other's face. The frames after it on the same face
 * move with it as far as they would otherwise clash. Past a wall's end or an opening that is within tolerance (X10).
 */
export function placeFrames(sketch: Variant, rules: Rules): PlacedFrame[] {
  // Byggeregel X2, X19: the frames where the project's rules put them
  const v = asBuilt(sketch, rules);
  // At a 92LTX the frame itself starts at the post's leg; the post is between the two frames, so they never meet (X7)
  const leg = cornerLeg() / 1000;
  const frames: PlacedFrame[] = [];
  for (const t of wallTextiles(v)) {
    const m = mountedOn(v, t.id);
    if (!m) continue;
    const w = m.wall;
    const side = sideOf(v, t);
    const height = textileHeight(t, rules);
    const c = frameCorners(v, t.id);
    const lo = c.lo ? m.t0 + leg : m.t0;
    const hi = c.hi ? m.t1 - leg : m.t1;
    frames.push({ t, w, side, shift: 0, lo, hi, top: height, box: frameBox(rules, w, side, lo, hi), corner: !!(c.lo || c.hi) });
  }
  const move = (f: PlacedFrame, by: number) => {
    f.shift += by;
    f.lo += by;
    f.hi += by;
    f.box = frameBox(rules, f.w, f.side, f.lo, f.hi);
  };
  const keeps = (a: PlacedFrame, b: PlacedFrame) => {
    const la = wallLength(a.w);
    const lb = wallLength(b.w);
    return la > lb + EPS || (Math.abs(la - lb) < EPS && isHorizontal(a.w));
  };
  // Every frame stands on the floor (X14), so two frames clash where their boxes overlap
  const clash = (a: PlacedFrame, b: PlacedFrame) => overlaps(a.box, b.box);
  for (let i = 0; i < frames.length; i++) {
    for (let j = 0; j < frames.length; j++) {
      const [a, b] = [frames[i], frames[j]];
      if (i === j || isHorizontal(a.w) === isHorizontal(b.w) || !keeps(a, b) || b.shift || b.corner || !clash(a, b)) continue;
      // b moves away from a, along its own wall
      const [dx, dy] = wallDirection(b.w);
      const [ca, cb] = [centre(a.box), centre(b.box)];
      const sign = (cb[0] - ca[0]) * dx + (cb[1] - ca[1]) * dy >= 0 ? 1 : -1;
      // Byggeregel X10: the rule is no overlap, not a distance. b moves exactly as far as the two boxes overlap along
      // b's wall, so it ends against a's face; never write the result (45 mm today) as a constant
      const [a0, a1, b0, b1] = isHorizontal(b.w) ? [a.box.x0, a.box.x1, b.box.x0, b.box.x1] : [a.box.y0, a.box.y1, b.box.y0, b.box.y1];
      const by = sign > 0 ? a1 - b0 : b1 - a0;
      move(b, sign * by);
      // The frames after it on the same face move with it while they would clash
      const row = frames
        .filter((f) => f !== b && f.w === b.w && f.side === b.side && !f.shift && !f.corner)
        .sort((p, q) => sign * (p.lo - q.lo));
      let prev = b;
      for (const f of row) {
        if (sign > 0 ? f.lo < prev.lo : f.hi > prev.hi) continue;
        const gap = sign > 0 ? f.lo - prev.hi : prev.lo - f.hi;
        if (gap > -HAIR) break;
        move(f, sign * by);
        prev = f;
      }
    }
  }
  return frames;
}

/** How far in from the drawn run each end of a free-standing frame stands, m, and whether it stops against a wall or a
 *  frame on it (`held`: no room there to thread a splice). */
export interface FreeTrim {
  from: number;
  to: number;
  held: { from: boolean; to: boolean };
}

/**
 * Where each end of a free-standing frame stands on its drawn run (Bjørn 29.11.2026: the pen stores the stroke, the calc
 * builds the frame). A free end stands half the side deduction and the air in (X8, X9: a 2 m stroke is a 1970 frame,
 * 15 mm in at each end, whatever way it was drawn), as a frame at a post does (X2). An end at a 92LTX stays on the corner
 * point (X7). An end up against a system wall stops where its volume begins (Byggeregel F1): at the face of a frame on
 * that face of the wall (X11), else at the face of its posts and adjustable feet, half a post (20 mm) from the wall
 * line; it only stands there, it is not coupled (M1). Read from the rules, so a changed side or air moves free ends too.
 */
export function freeTrims(v: Variant, rules: Rules, frames: readonly PlacedFrame[]): Map<string, FreeTrim> {
  const out = new Map<string, FreeTrim>();
  const gap = frameInset(rules.textile.inFrame) / 1000;
  const reach = textileOffset(rules) + rules.textile.depth / 2;
  // Half a post, as the frame on a wall stands out from (textileOffset)
  const post = rules.wall.post / 2;
  const mods = builtModules(v);
  const trimAt = (p: Point, away: Point): number => {
    for (const f of frames) {
      const [dx, dy] = wallDirection(f.w);
      const rx = p[0] - f.w.from[0];
      const ry = p[1] - f.w.from[1];
      // On the wall line, inside the frame's length, and the run leaving toward the frame's face
      if (Math.abs(rx * dy - ry * dx) > EPS) continue;
      const along = rx * dx + ry * dy;
      if (along < f.lo - EPS || along > f.hi + EPS) continue;
      const n: Point = [-dy * f.side, dx * f.side];
      if (away[0] * n[0] + away[1] * n[1] <= EPS) continue;
      return reach;
    }
    return mods.some((m) => onSpan(m.a, m.b, p)) ? post : 0;
  };
  const corners = cornerEnds(v);
  // Byggeregel X21: an end that is a door's jamb stands where it is drawn, as at a corner post: the opening is exact
  const jambs = doorEnds(v);
  for (const t of freeTextiles(v)) {
    const [dx, dy] = runDirection(t);
    // An end at a 92LTX with a frame on a wall is joined there, not stopped (Bjørn 21.11.2026, answer 7)
    const k = corners.get(t.id);
    const j = jambs.get(t.id);
    // Byggeregel X23: an end at a 194 stops against its face, half a profile short of the point it is centred on
    const p = postEnds(v, t);
    const c = k || j || p.from || p.to ? { from: !!k?.from || !!j?.from || p.from > 0, to: !!k?.to || !!j?.to || p.to > 0 } : undefined;
    const stopFrom = c?.from ? 0 : trimAt(t.from, [dx, dy]);
    const stopTo = c?.to ? 0 : trimAt(t.to, [-dx, -dy]);
    // A jamb in a door's corner reaches past the corner point to the door's face (X21)
    const end = (e: 'from' | 'to') => (p[e] ? cornerJamb() : (j?.trim[e] ?? 0));
    const from = c?.from ? end('from') : stopFrom || gap;
    const to = c?.to ? end('to') : stopTo || gap;
    if ((from || to) && runLength(t) - from - to > EPS) out.set(t.id, { from, to, held: { from: stopFrom > 0, to: stopTo > 0 } });
  }
  return out;
}

export function placement(v: Variant, rules: Rules): Placement {
  const frames = placeFrames(v, rules);
  return { frames, trims: freeTrims(v, rules, frames) };
}
