// Textile walls on system walls (InFrame): along one wall, on one face, never over an opening, never past a wall
// meeting that face, never over another textile on the same face. Width and offset in 0,1 m steps, at least
// `rules.textile.minLength` (X17, limits.ts). Where they may sit, and the edits that place them. fitDecor (domain/decor.ts) keeps them
// valid after other edits.
// Byggeregel X4 (docs/byggeregler.md).
import { minSpan, tooShort, type TextileStep } from './limits';
import type { Rules } from '../../rules/rules';
import { isLow, wallHeight, wallTop } from '../../rules/rules';
import { blockedModules, faceNormal, faces, sideOf, type FaceSide } from '../faces';
import { moduleEnd, moduleStart, wallDirection, wallLength } from '../grid';
import { nextId } from '../ids';
import type { Point, TextileFill, TextileWall, Variant, Wall } from '../types';
import { builtModules } from '../walls';
import { endReach, frameHold, grossPast, standardEnd } from './fixings';
import { MOUNT_INSET, mountedOn, putOnWall, wallTextiles } from './mounts';
import { r3 } from '../geom';
import { isFence } from '../wallProducts';
import { cornerJamb, ownPosts } from './door';
import type { End } from '../ends';
import type { TextileId } from '../ids';

const EPS = 1e-6;
const r1 = (n: number) => Math.round(n * 10) / 10;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

export const fullTextileHeight = (rules: Rules) => wallHeight(rules);

/** Distance from the wall centre line to the middle of a textile frame standing in front of a face. */
export const textileOffset = (rules: Rules) => rules.wall.post / 2 + rules.textile.depth / 2;

/** Height of a textile, metres: it stands on the floor, so this is also its top (X14). */
export const textileHeight = (t: Pick<TextileWall, 'height'>, rules: Rules): number => t.height ?? fullTextileHeight(rules);

/** A frame on a lav vegg follows its height (V23, Bjørn 7.12.2026): the wall's top, m; none on a standard or taller
 *  wall (the full frame, or taller over it, X14). */
export const lowFrameHeight = (w: { top?: number } | undefined, rules: Rules): number | undefined => (w && isLow(w, rules) ? wallTop(w, rules) / 1000 : undefined);
const lowFrame = (w: { top?: number } | undefined, rules: Rules) => {
  const h = lowFrameHeight(w, rules);
  return h === undefined ? {} : { height: h };
};

export type Span = [number, number];

function subtract(spans: Span[], [c0, c1]: Span): Span[] {
  return spans.flatMap(([a, b]) => {
    if (c1 <= a + EPS || c0 >= b - EPS) return [[a, b] as Span];
    const out: Span[] = [];
    if (c0 > a + EPS) out.push([a, c0]);
    if (c1 < b - EPS) out.push([c1, b]);
    return out;
  });
}

function cut(spans: Span[], t: number): Span[] {
  return spans.flatMap(([a, b]) => (t > a + EPS && t < b - EPS ? [[a, t], [t, b]] : [[a, b]]) as Span[]);
}

/** Offsets along w where another wall meets this face (a T-junction or a crossing). The frame must stop there. */
function junctions(v: Variant, w: Wall, s: FaceSide): number[] {
  const n = faceNormal(w, s);
  const [dx, dy] = wallDirection(w);
  const L = wallLength(w);
  const out: number[] = [];
  for (const m of builtModules(v)) {
    const mh = m.a[1] === m.b[1];
    const wh = dy === 0;
    if (mh === wh) continue;
    for (const [p, q] of [[m.a, m.b], [m.b, m.a]] as const) {
      const px = p[0] - w.from[0];
      const py = p[1] - w.from[1];
      if (Math.abs(px * dy - py * dx) > EPS) continue;
      const t = px * dx + py * dy;
      if (t <= EPS || t >= L - EPS) continue;
      if ((q[0] - p[0]) * n[0] + (q[1] - p[1]) * n[1] > EPS) out.push(t);
    }
  }
  return out;
}

/**
 * Free spans on one face of a wall for a textile: the wall minus openings, junctions and the given other textiles.
 * Only spans of at least the minimum textile width are returned.
 */
export function freeSpans(v: Variant, rules: Rules, wallId: string, s: FaceSide, others: TextileWall[] = textilesOn(v, wallId, s)): Span[] {
  return spansOn(v, rules, wallId, s, others, false);
}

/**
 * Byggeregel X19: the room a frame has on a face, as spans: the free spans, past a free wall end as far as the frame
 * may reach there (fixings.ts `endReach`: the aisle, a wall across, the foot plate rule). Where the frame may stand,
 * not where it fills (that is the span between posts, `freeSpans`).
 */
export function faceRoom(v: Variant, rules: Rules, wallId: string, s: FaceSide, others: TextileWall[] = textilesOn(v, wallId, s)): Span[] {
  return spansOn(v, rules, wallId, s, others, true);
}

function spansOn(v: Variant, rules: Rules, wallId: string, s: FaceSide, others: TextileWall[], room: boolean): Span[] {
  const w = v.walls.find((x) => x.id === wallId);
  // A fence takes no textile frame (V26)
  if (!w || isFence(w)) return [];
  const L = wallLength(w);
  const past = (end: End) => {
    const r = room ? endReach(v, rules, w, s, end) : 0;
    return r > EPS ? r + MOUNT_INSET : 0;
  };
  let spans: Span[] = [[0 - past('from'), L + past('to')]];
  const { openings, foreign } = blockedModules(v, w);
  for (const i of new Set([...openings, ...foreign])) spans = subtract(spans, [moduleStart(w, i), moduleEnd(w, i)]);
  for (const t of junctions(v, w, s)) spans = cut(spans, t);
  for (const t of others) spans = subtract(spans, [t.from, t.from + t.width]);
  // A door's own 194 standing with its face against this face (X23): a frame ends at its side, its length read from the
  // free span (Bjørn 8.12.2026: never into another frame or post)
  for (const t of postsAgainst(v, rules, w, s)) {
    const h = cornerJamb();
    spans = subtract(spans, [t - h + MOUNT_INSET, t + h - MOUNT_INSET]);
  }
  return spans.filter(([a, b]) => b - a >= minSpan(rules) - EPS);
}

/** Where along w the own 194s of textile doors stand with a face against w's face s. */
function postsAgainst(v: Variant, rules: Rules, w: Wall, s: FaceSide): number[] {
  const n = faceNormal(w, s);
  const [dx, dy] = wallDirection(w);
  const L = wallLength(w);
  // From the wall's line to the 194's centre: half a post and half a 194
  const off = rules.wall.post / 2 + cornerJamb();
  return ownPosts(v).flatMap((p) => {
    const rx = p[0] - w.from[0];
    const ry = p[1] - w.from[1];
    const t = rx * dx + ry * dy;
    return Math.abs(rx * n[0] + ry * n[1] - off) < 1e-4 && t > -off && t < L + off ? [t] : [];
  });
}

export function textilesOn(v: Variant, wallId: string, s: FaceSide, skipId?: string): TextileWall[] {
  return wallTextiles(v).filter((t) => t.wallId === wallId && t.id !== skipId && sideOf(v, t) === s);
}

/** The span that contains t, else the nearest one. */
export function spanFor(spans: Span[], t: number): Span | null {
  let best: Span | null = null;
  let bd = Infinity;
  for (const sp of spans) {
    const d = t < sp[0] ? sp[0] - t : t > sp[1] ? t - sp[1] : 0;
    if (d < bd) {
      bd = d;
      best = sp;
    }
  }
  return best;
}

/**
 * Add a textile on a face, filling the free span at offset `at` and following it. With `near` it takes the nearest free
 * span when `at` is not in one (drawer and pill buttons); a pointer only fills the span it is over. Null when there is none.
 */
export function addTextile(v: Variant, rules: Rules, wallId: string, s: FaceSide, at: number, near = false): { v: Variant; id: string } | null {
  const w = v.walls.find((x) => x.id === wallId);
  const spans = freeSpans(v, rules, wallId, s);
  const sp = near ? spanFor(spans, at) : (spans.find((x) => at >= x[0] - 1e-6 && at <= x[1] + 1e-6) ?? null);
  if (!sp) return null;
  const id = nextId(v.textiles.map((t) => t.id), 't');
  const t: TextileWall = { id, wallId, side: s, from: r1(sp[0]), width: r1(sp[1] - sp[0]), fit: true, ...lowFrame(w, rules) };
  return { v: putOnWall(v, t), id };
}

/**
 * Add a textile on a face over the stretch t0–t1 (drawn with the textile brush along the wall), clipped to the free span
 * it overlaps most. Where it covers that whole span it follows it ("Fyll veggen").
 */
export function addTextileSpan(v: Variant, rules: Rules, wallId: string, s: FaceSide, t0: number, t1: number): { v: Variant; id: string } | { error: string } {
  const lo = Math.min(t0, t1);
  const hi = Math.max(t0, t1);
  // Byggeregel X19: within the room on the face, past a free wall end too; it fills ("Fyll veggen") when it covers a
  // whole span between posts
  const most = (spans: Span[]) => {
    let best: Span | null = null;
    let ov = 0;
    for (const sp of spans) {
      const o = Math.min(sp[1], hi) - Math.max(sp[0], lo);
      if (o > ov + EPS) [best, ov] = [sp, o];
    }
    return best as Span | null;
  };
  const best = most(faceRoom(v, rules, wallId, s));
  if (!best) return { error: 'Ingen ledig veggflate her' };
  const from = r3(Math.max(lo, best[0]));
  const width = r3(Math.min(hi, best[1]) - from);
  if (width < minSpan(rules) - EPS) return { error: tooShort(rules) };
  const span = most(freeSpans(v, rules, wallId, s));
  const fit = !!span && Math.abs(from - span[0]) < EPS && Math.abs(from + width - span[1]) < EPS;
  const id = nextId(v.textiles.map((t) => t.id), 't');
  const t: TextileWall = { id, wallId, side: s, from, width, ...(fit ? { fit: true } : {}), ...lowFrame(v.walls.find((x) => x.id === wallId), rules) };
  const why = faceProblem(v, rules, t, textilesOn(v, wallId, s));
  if (why) return { error: why };
  return { v: putOnWall(v, t), id };
}

export interface TextilePatch {
  from?: number;
  width?: number;
  height?: number;
  motif?: string | null;
  side?: FaceSide;
  fill?: TextileFill;
}

/**
 * Change a textile. `mode` decides how a move past a limit is handled: 'move' keeps the width and stops at the edge,
 * 'size' keeps the start and clips the width. The height is kept under the tallest textile (Byggeregel X14):
 * a textile on a wall is its own unit and may stand over the wall's top.
 */
export function updateTextile(v: Variant, rules: Rules, id: string, patch: TextilePatch, mode: 'move' | 'size' = 'size'): Variant {
  const t = wallTextiles(v).find((x) => x.id === id);
  if (!t) return v;
  const s = patch.side ?? sideOf(v, t);
  const w = v.walls.find((x) => x.id === t.wallId);
  if (!w || !faces(v, w).includes(s)) return v;
  const spans = freeSpans(v, rules, t.wallId, s, textilesOn(v, t.wallId, s, id));
  const from = patch.from ?? t.from;
  const width = patch.width ?? t.width;
  const placed = place(spans, from, width, minSpan(rules), mode);
  if (!placed) return v;
  const full = fullTextileHeight(rules);
  // On a lav vegg the frame is as high as the wall (V23)
  const max = lowFrameHeight(w, rules) ?? rules.textile.maxHeight;
  const minH = Math.min(rules.textile.minHeight, max);
  const height = r3(clamp(patch.height ?? textileHeight(t, rules), minH, max));
  const { motif: _m, height: _h, fill: _fl, ...rest } = t;
  const motif = patch.motif === undefined ? t.motif : patch.motif ?? undefined;
  // A motif is a print: setting one makes the textile printed again
  const fill = patch.motif ? 'print' : (patch.fill ?? t.fill ?? 'print');
  // Resizing or moving by hand ends "Fyll veggen"
  const { fit: _f, ...base } = rest;
  const keepFit = t.fit && placed[0] === t.from && placed[1] === t.width;
  const next: TextileWall = {
    ...base,
    ...(keepFit ? { fit: true } : {}),
    side: s,
    from: placed[0],
    width: placed[1],
    ...(Math.abs(height - full) > EPS ? { height } : {}),
    ...(motif ? { motif } : {}),
    ...(fill !== 'print' ? { fill } : {}),
  };
  return putOnWall(v, next);
}

/** Fill the free span the textile sits in, and keep filling it when walls or rooms change ("Fyll veggen"). */
export function fillTextile(v: Variant, rules: Rules, id: TextileId): Variant {
  const t = wallTextiles(v).find((x) => x.id === id);
  if (!t) return v;
  const s = sideOf(v, t);
  const sp = spanFor(freeSpans(v, rules, t.wallId, s, textilesOn(v, t.wallId, s, id)), t.from + t.width / 2);
  if (!sp) return v;
  const next = updateTextile(v, rules, id, { from: sp[0], width: sp[1] - sp[0] });
  return { ...next, textiles: next.textiles.map((x) => (x.id === id ? { ...x, fit: true } : x)) };
}

function place(spans: Span[], from: number, width: number, min: number, mode: 'move' | 'size'): [number, number] | null {
  const sp = mode === 'size' ? spanFor(spans, from + EPS) : spanFor(spans, from + width / 2);
  if (!sp) return null;
  const [a, b] = sp;
  let w = r1(clamp(width, min, b - a));
  let f: number;
  if (mode === 'size' && from >= a - EPS && from <= b - min + EPS) {
    f = r1(Math.max(a, from));
    w = r1(clamp(w, min, b - f));
  } else f = r1(clamp(from, a, b - w));
  if (f + w > b + EPS) w = r1(b - f);
  return [f, w];
}

/** The textile on this face that covers offset t, if any. */
export function textileAt(v: Variant, wallId: string, s: FaceSide, t: number): TextileWall | undefined {
  return textilesOn(v, wallId, s).find((x) => t >= x.from - EPS && t <= x.from + x.width + EPS);
}

/**
 * Drag a textile along its face: `dt` metres along the wall from `start` (the textile when the drag began). Width and
 * height are kept; it stands on the floor and stops at openings, junctions and other frames.
 */
export function moveTextileBy(v: Variant, rules: Rules, start: TextileWall, dt: number): Variant {
  return updateTextile(v, rules, start.id, { from: start.from + dt }, 'move');
}

/** Which end of its span along the wall the run end `end` of frame `id` is: the low one (at `from`) or the high one. */
export function spanEnd(v: Variant, id: TextileId, end: End): 'lo' | 'hi' | null {
  const m = mountedOn(v, id);
  const t = v.textiles.find((x) => x.id === id);
  if (!m || !t) return null;
  const [dx, dy] = wallDirection(m.wall);
  const along = (p: Point) => (p[0] - m.wall.from[0]) * dx + (p[1] - m.wall.from[1]) * dy;
  const other = end === 'from' ? t.to : t.from;
  return along(t[end]) < along(other) ? 'lo' : 'hi';
}

const NO_ROOM = 'Ikke plass til tekstilveggen her: en åpning, en vegg, en annen ramme eller gangen er i veien';
const NO_FRAME_STRETCH = 'Tekstilveggen kan ikke gå dit: en åpning, en vegg som møter flaten, en annen ramme eller gangen er i veien';

/**
 * Byggeregel X12: the end `end` of frame `id` on a system wall moved `d` m along its wall (out when d > 0), its other
 * end kept; or why not. Dragged into a corner where a frame stands on the other wall it meets it at a 92LTX (X7),
 * dragged out it is a free end again (X2): both read from where the ends stand. `step` as the textile pen draws
 * (limits.ts): whole metres stand gross past a free end, Fin on standard lengths, Fri as dragged.
 */
export function stretchFrame(v: Variant, rules: Rules, id: string, end: End, d: number, step: TextileStep = 'metre'): { v: Variant } | { error: string } {
  const t = wallTextiles(v).find((x) => x.id === id);
  const e = spanEnd(v, id, end);
  const w = v.walls.find((x) => x.id === t?.wallId);
  if (!t || !e || !w) return { error: 'Tekstilveggen finnes ikke' };
  if (!d) return { v };
  const want: Span = e === 'hi' ? [t.from, t.from + t.width + d] : [t.from - d, t.from + t.width];
  // Byggeregel X19, X9: dragged past a free wall end, in whole metres it stands gross (flush with the end post)
  const L = wallLength(w);
  const gross = grossPast(rules);
  const standard = step === 'metre';
  if (standard && e === 'hi' && want[1] > L + EPS && endReach(v, rules, w, sideOf(v, t), 'to') >= gross - EPS) want[1] = L + gross + MOUNT_INSET;
  if (standard && e === 'lo' && want[0] < -EPS && endReach(v, rules, w, sideOf(v, t), 'from') >= gross - EPS) want[0] = -(gross + MOUNT_INSET);
  // With Fin the end moved lands where Fin draws it: on the 500 grid, or past a free end a standard length (X9)
  if (step === 'standard' && e === 'hi') want[1] = standardEnd(v, rules, w, sideOf(v, t), want[0], want[1], 1);
  if (step === 'standard' && e === 'lo') want[0] = standardEnd(v, rules, w, sideOf(v, t), want[1], want[0], -1);
  if (want[1] - want[0] < minSpan(rules) - EPS) return { error: tooShort(rules) };
  const why = faceProblem(v, rules, { ...t, from: want[0], width: want[1] - want[0] });
  if (why) return { error: why === NO_ROOM ? NO_FRAME_STRETCH : why };
  const { fit: _f, ...rest } = t;
  return { v: putOnWall(v, { ...rest, from: r3(want[0]), width: r3(want[1] - want[0]) }) };
}

/** Byggeregel X4: whether frame `t` stands in a free span of its face, clear of openings, walls meeting the face and
 *  the other frames there (`others`, by default those standing in `v`), at least the minimum width. */
export function fitsFace(v: Variant, rules: Rules, t: TextileWall, others: TextileWall[] = textilesOn(v, t.wallId, sideOf(v, t), t.id)): boolean {
  return !faceProblem(v, rules, t, others);
}

/** Byggeregel X19: why frame `t` cannot stand on its face (room, then fastening), or null. */
export function faceProblem(v: Variant, rules: Rules, t: TextileWall, others: TextileWall[] = textilesOn(v, t.wallId, sideOf(v, t), t.id)): string | null {
  if (t.width < minSpan(rules) - EPS) return tooShort(rules);
  if (!faceRoom(v, rules, t.wallId, sideOf(v, t), others).some(([a, b]) => t.from >= a - EPS && t.from + t.width <= b + EPS)) return NO_ROOM;
  const w = v.walls.find((x) => x.id === t.wallId)!;
  const [f0, f1] = [t.from + MOUNT_INSET, t.from + t.width - MOUNT_INSET];
  return frameHold(v, rules, w, f0, f1).problem;
}
