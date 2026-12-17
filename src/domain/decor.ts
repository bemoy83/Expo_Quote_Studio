// Foil decor on wall panels, and fitDecor, which keeps textiles and foils valid after any edit. Foil sits inside one
// wall panel (felt) between two posts and between top and bottom profile, never on an opening and never behind a
// textile on the same face. Faces and felts: domain/faces.ts; textile walls: domain/textile/inFrame.ts (this file
// imports from there, never the other way).
import { minSpan } from './textile/limits';
import { raiseLen, wallHeight, type Rules } from '../rules/rules';
import { faceNormal, faces, feltCc, wallFelt, wallUpperFelt, feltWall, sideOf, type FaceSide } from './faces';
import { pointAlong, moduleAt, moduleCount, moduleStart, wallLength } from './grid';
import { nextId } from './ids';
import { roomAt } from './areas';
import { faceRoom, freeSpans, spanFor, textileAt, textileHeight, textilesOn, updateTextile, type Span } from './textile/inFrame';
import type { Foil, TextileWall, Variant, Wall } from './types';
import { SPAN_REACH, wallTextiles, withOnWall } from './textile/mounts';
import { facesNeighbour } from './neighbour';
import { EPS, r3 } from './geom';
import { feil, type Feil } from './result';
// To the millimetre: a span may end at a 194's face (Bjørn 8.12.2026: lengths from the free span)
const r1 = (n: number) => r3(n);
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** The felt a foil sits in, as long as its module (a shorter last module has a narrower panel, V1): the upper felt of a
 *  raised plate for one there (V20), while the wall is raised. */
export const foilFelt = (v: Pick<Variant, 'walls'>, rules: Rules, f: Pick<Foil, 'wallId' | 'module' | 'upper'>) =>
  (f.upper && wallUpperFelt(v, rules, f.wallId, f.module)) || wallFelt(v, rules, f.wallId, f.module);

/** The band a foil is on, the plate or the upper felt over the middle rail (V20): `upper` true for the upper felt. */
export const inBand = (f: Pick<Foil, 'upper'>, upper: boolean) => !!f.upper === upper;

/** Centre of a foil along the wall, metres from the wall start. */
export const foilCenter = (v: Pick<Variant, 'walls'>, rules: Rules, f: Foil) => foilFelt(v, rules, f).center + f.x;

/** Where a foil runs along its wall: the whole module when full, else its width about its centre. */
export function foilSpan(v: Pick<Variant, 'walls'>, rules: Rules, f: Foil): [number, number] {
  if (f.full) {
    const w = v.walls.find((x) => x.id === f.wallId);
    const a = w ? moduleStart(w, f.module) : f.module;
    return [a, a + feltCc(v, rules, f.wallId, f.module)];
  }
  const c = foilCenter(v, rules, f);
  return [c - f.width / 2, c + f.width / 2];
}

/** Why a felt cannot take foil, or null when it can. */
export function foilBlocked(v: Variant, rules: Rules, wallId: string, module: number, s: FaceSide, full = false, upper = false): Feil | null {
  const at = feltWall(v, wallId, module);
  if (!at) return feil('ingen-vegg');
  // The upper felt (V20) stands over a door too, and over every textile frame (they end at 2540)
  // Byggeregel N1: none on the upper felts toward a neighbour closer than 1 m
  if (upper)
    return !raiseLen(at.w) ? feil('vegg-ikke-hevet') : facesNeighbour(v, rules, wallId, s) ? feil('nabo-print', { avstand: rules.neighbour.distance }) : null;
  const { blocked } = at;
  // A print over the whole plate may cover a door (leaf and header); a decal never sits on an opening
  if (blocked.openings.has(module) && !(full && blocked.doors.has(module))) return feil('folie-på-åpning');
  const f = wallFelt(v, rules, wallId, module);
  if (textilesOn(v, wallId, s).some((t) => t.from < f.b - EPS && t.from + t.width > f.a + EPS)) return feil('felt-dekket-av-tekstil');
  return null;
}

/** Felt indices of a face that can take foil (`full`: a print over the whole plate, which doors take too). */
export function freeFelts(v: Variant, rules: Rules, wallId: string, s: FaceSide, full = false): number[] {
  const w = v.walls.find((x) => x.id === wallId);
  if (!w) return [];
  return Array.from({ length: moduleCount(w) }, (_, i) => i).filter((i) => !foilBlocked(v, rules, wallId, i, s, full));
}

export const foilsOn = (v: Variant, wallId: string, s: FaceSide) => v.foils.filter((f) => f.wallId === wallId && sideOf(v, f) === s);

/** A decal kept inside its felt: size limited by the felt with the motif's ratio, centre clamped. A full foil covers the felt. */
export function fitFoil(v: Pick<Variant, 'walls'>, f: Foil, rules: Rules, ratio: number): Foil {
  const fe = foilFelt(v, rules, f);
  // A print on one surface of a door keeps the box its picture was laid over (its window of it shows)
  if (f.full && f.door) return f;
  if (f.full) return { ...f, width: fe.w, height: fe.h, x: 0, y: r3((fe.y0 + fe.y1) / 2) };
  const r = ratio > 0 ? ratio : f.width && f.height ? f.width / f.height : 1;
  let w = clamp(f.width || fe.w * 0.8, 0.1, fe.w);
  if (w / r > fe.h) w = fe.h * r;
  const h = w / r;
  const x = clamp(f.x, -(fe.w - w) / 2, (fe.w - w) / 2);
  const y = clamp(f.y, fe.y0 + h / 2, fe.y1 - h / 2);
  return { ...f, width: r3(w), height: r3(h), x: r3(x), y: r3(y) };
}

/** Eye height for a new decal's centre, metres above the floor. */
const DECAL_Y = 1.5;

/**
 * Put a motif on a felt as foil. A full-felt foil already there gets the new motif.
 * Null (with the reason) when the felt cannot take foil.
 */
export function addFoil(
  v: Variant,
  rules: Rules,
  wallId: string,
  module: number,
  s: FaceSide,
  motif: string | undefined,
  ratio: number,
  upper = false,
): { v: Variant; id: string } | { error: Feil } {
  const here = foilsOn(v, wallId, s).filter((f) => f.module === module && inBand(f, upper));
  const onFull = here.some((f) => f.full);
  const why = foilBlocked(v, rules, wallId, module, s, onFull, upper);
  if (why) return { error: why };
  const full = here.find((f) => f.full);
  if (full) {
    // A new motif on a plate of a stretched print makes it a whole motif on that plate
    const { motif: _m, run: _r, crop: _c, ...rest } = full;
    return { v: { ...v, foils: v.foils.map((f) => (f.id === full.id ? { ...rest, ...(motif ? { motif } : {}) } : f)) }, id: full.id };
  }
  const id = nextId(
    v.foils.map((f) => f.id),
    'f',
  );
  const fe = foilFelt(v, rules, { wallId, module, ...(upper && { upper }) });
  // On the upper felt (V20) in its middle, else at eye height
  const f = fitFoil(
    v,
    {
      id,
      wallId,
      module,
      side: s,
      full: false,
      width: fe.w * 0.8,
      height: 0,
      x: 0,
      y: upper ? (fe.y0 + fe.y1) / 2 : DECAL_Y,
      ...(motif ? { motif } : {}),
      ...(upper && { upper: true as const }),
    },
    rules,
    ratio,
  );
  return { v: { ...v, foils: [...v.foils, f] }, id };
}

export interface FoilPatch {
  module?: number;
  x?: number;
  y?: number;
  width?: number;
  full?: boolean;
  motif?: string | null;
  /** Move to the other face of the wall. */
  side?: FaceSide;
}

/** Change a foil. Moving to another felt or face is refused when it cannot take foil there. */
export function updateFoil(v: Variant, rules: Rules, id: string, patch: FoilPatch, ratio: number): Variant {
  const f = v.foils.find((x) => x.id === id);
  if (!f) return v;
  const module = patch.module ?? f.module;
  const side = patch.side ?? sideOf(v, f);
  const w = v.walls.find((x) => x.id === f.wallId);
  if (side !== sideOf(v, f) && (!w || !faces(v, w).includes(side))) return v;
  const full = patch.full ?? f.full;
  if ((module !== f.module || side !== sideOf(v, f) || full !== f.full) && foilBlocked(v, rules, f.wallId, module, side, full, !!f.upper)) return v;
  const { motif: _m, run: _r, crop: _c, ...rest } = f;
  const motif = patch.motif === undefined ? f.motif : (patch.motif ?? undefined);
  const wasFull = f.full;
  // A plate of a stretched print keeps its part of the picture only while it stays where it is
  const keepRun = f.run && full && module === f.module && side === sideOf(v, f) && motif === f.motif;
  const base: Foil = {
    ...rest,
    side,
    module,
    full,
    width: patch.width ?? (wasFull && !full ? wallFelt(v, rules, f.wallId, module).w * 0.8 : f.width),
    height: f.height,
    x: patch.x ?? (wasFull && !full ? 0 : f.x),
    y: patch.y ?? (wasFull && !full ? (f.upper ? f.y : DECAL_Y) : f.y),
    ...(motif ? { motif } : {}),
    ...(keepRun ? { run: f.run, ...(f.crop ? { crop: f.crop } : {}) } : {}),
  };
  const next = fitFoil(v, base, rules, ratio);
  // A full-felt foil replaces the other foils on that felt.
  const drop = full
    ? new Set(
        foilsOn(v, f.wallId, side)
          .filter((o) => o.module === module && inBand(o, !!f.upper) && o.id !== id)
          .map((o) => o.id),
      )
    : new Set<string>();
  return { ...v, foils: v.foils.filter((o) => !drop.has(o.id)).map((o) => (o.id === id ? next : o)) };
}

export function removeFoil(v: Variant, id: string): Variant {
  return { ...v, foils: v.foils.filter((f) => f.id !== id) };
}

/** Foil at offset t along the wall on this face (the felt that holds t). */
export function foilAt(v: Variant, rules: Rules, wallId: string, s: FaceSide, t: number): Foil | undefined {
  return foilsOn(v, wallId, s).find((f) => {
    const fe = foilFelt(v, rules, f);
    return t >= fe.a - EPS && t <= fe.b + EPS;
  });
}

/**
 * Keep textiles and foils valid after any edit: on an existing wall, on an allowed face, inside free spans and felts.
 * A textile pushed off its span is clipped to the free part it overlaps most, or moved to the nearest free span.
 * Returns the same variant when nothing changed.
 */
export function fitDecor(v: Variant, rules: Rules, ratio: (motif: string | undefined) => number = () => 0): Variant {
  if (!wallTextiles(v).length && !v.foils.length) return v;
  let changed = false;
  const kept: TextileWall[] = [];
  // A textile on a wall may stand over the wall's top (Byggeregel X14)
  const full = rules.textile.maxHeight;
  const min = minSpan(rules);
  wallTextiles(v).forEach((t, ti) => {
    const w = v.walls.find((x) => x.id === t.wallId);
    if (!w) {
      changed = true;
      return;
    }
    const allowed = faces(v, w);
    const s0 = sideOf(v, t);
    const s = allowed.includes(s0) ? s0 : allowed[0];
    // Other frames on this face, where they are now (earlier ones already refitted)
    const others = [...kept, ...wallTextiles(v).slice(ti + 1)].filter((k) => k.wallId === t.wallId && sideOf(v, k) === s);
    const spans = freeSpans(v, rules, t.wallId, s, others);
    let from = t.from;
    let width = t.width;
    // A frame may reach past its wall's end to a frame round the corner (a corner let go, X10)
    const L = wallLength(w);
    const reach = (a: number, b: number): Span => [a <= EPS ? a - SPAN_REACH : a, b >= L - EPS ? b + SPAN_REACH : b];
    // Byggeregel X19: or past a free wall end, as far as it has room there
    const room = faceRoom(v, rules, t.wallId, s, others);
    const inside =
      spans.some(([a, b]) => {
        const [p, q] = reach(a, b);
        return from >= p - EPS && from + width <= q + EPS;
      }) || room.some(([a, b]) => from >= a - EPS && from + width <= b + EPS);
    if (t.fit) {
      // "Fyll veggen": the whole free span it overlaps most (outside a room on a tie), growing and shrinking with it
      const sp = bestSpan(v, w, s, spans, from, width) ?? spanFor(spans, from + width / 2);
      if (!sp) {
        changed = true;
        return;
      }
      from = r1(sp[0]);
      width = r1(sp[1] - sp[0]);
    } else if (!inside) {
      const best = bestSpan(v, w, s, spans, from, width);
      const ov = best ? Math.min(best[1], from + width) - Math.max(best[0], from) : 0;
      if (best && ov >= min - EPS) {
        const f0 = Math.max(from, best[0]);
        width = r1(Math.min(from + width, best[1]) - f0);
        from = r1(f0);
      } else {
        const sp = spanFor(spans, from + width / 2);
        if (!sp) {
          changed = true;
          return;
        }
        width = r1(Math.min(width, sp[1] - sp[0]));
        from = r1(clamp(from, sp[0], sp[1] - width));
      }
    }
    const height = textileHeight(t);
    const okH = height >= min - EPS && height <= full + EPS;
    let next: TextileWall = t;
    if (from !== t.from || width !== t.width || s !== s0 || t.side === undefined) next = { ...t, side: s, from, width };
    if (!okH) next = { ...next, height: clamp(height, min, full) };
    if (next !== t) changed = true;
    kept.push(next);
  });
  const withTex = changed ? withOnWall(v, kept) : v;
  const foils: Foil[] = [];
  for (const f of v.foils) {
    const w = v.walls.find((x) => x.id === f.wallId);
    const s = w ? sideOf(v, f) : 1;
    if (!w || !faces(v, w).includes(s) || foilBlocked(withTex, rules, f.wallId, f.module, s, f.full, !!f.upper)) {
      changed = true;
      continue;
    }
    // A decal on an upper felt made lower than it is goes (V20, Bjørn 27.11.2026): a print is fitted to the felt again
    if (f.upper && !f.full && f.height > foilFelt(withTex, rules, f).h + EPS) {
      changed = true;
      continue;
    }
    const fit = fitFoil(withTex, f.side === undefined ? { ...f, side: s } : f, rules, ratio(f.motif) || (f.width && f.height ? f.width / f.height : 1));
    const same = fit.x === f.x && fit.y === f.y && fit.width === f.width && fit.height === f.height && fit.side === f.side;
    if (!same) changed = true;
    foils.push(same ? f : fit);
  }
  return changed ? { ...withOnWall(v, kept), foils } : v;
}

/** The span a frame overlaps most. On a tie it stays out of a room, so a frame pushed by a room keeps to its side. */
function bestSpan(v: Variant, w: Wall, s: FaceSide, spans: Span[], from: number, width: number): Span | null {
  let best: Span | null = null;
  let score = 0;
  for (const [a, b] of spans) {
    const o = Math.min(b, from + width) - Math.max(a, from);
    const sc = o - (inRoom(v, w, s, (a + b) / 2) ? 0.01 : 0);
    if (o > EPS && sc > score) {
      score = sc;
      best = [a, b];
    }
  }
  return best;
}

/** True when the face at offset t looks into a room. */
function inRoom(v: Variant, w: Wall, s: FaceSide, t: number): boolean {
  const [x, y] = pointAlong(w, t);
  const n = faceNormal(w, s);
  return !!roomAt(v, x + n[0] * 0.25, y + n[1] * 0.25);
}

/**
 * Drag a foil on its face from `start`: `dt` along the wall, `dh` up. The centre moves to the felt under it when that
 * felt can take foil, else it stays in its own felt, clamped to the edge.
 */
export function moveFoilBy(v: Variant, rules: Rules, start: Foil, dt: number, dh: number, ratio: number): Variant {
  const w = v.walls.find((x) => x.id === start.wallId);
  if (!w) return v;
  const c = foilCenter(v, rules, start) + dt;
  const module = moduleAt(w, clamp(c, 0, wallLength(w)));
  const y = start.y + dh;
  const next = updateFoil(v, rules, start.id, { module, x: c - wallFelt(v, rules, w.id, module).center, y }, ratio);
  return next !== v || module === start.module ? next : updateFoil(v, rules, start.id, { x: c - foilFelt(v, rules, start).center, y }, ratio);
}

/**
 * Drop a motif on a wall face at offset `t` (and height `y` when known, as in 3D). On a textile it becomes the print;
 * on a wall panel it becomes a foil decal, centred where it was dropped. Null id when nothing changed.
 */
export function dropMotif(
  v: Variant,
  rules: Rules,
  wallId: string,
  s: FaceSide,
  t: number,
  motif: string,
  ratio: number,
  y?: number,
): { v: Variant; textileId?: string; foilId?: string } | { error: Feil } {
  // Over the middle rail of a raised wall: the upper felt (V20), over every textile frame and door
  const upper = aboveRail(v, wallId, y);
  const tx = upper ? undefined : textileAt(v, wallId, s, t);
  if (tx) return { v: updateTextile(v, rules, tx.id, { motif }), textileId: tx.id };
  const w = v.walls.find((x) => x.id === wallId);
  if (!w) return { error: feil('ingen-vegg') };
  const module = moduleAt(w, clamp(t, 0, wallLength(w)));
  const r = addFoil(v, rules, wallId, module, s, motif, ratio, upper);
  if ('error' in r) return r;
  const f = r.v.foils.find((x) => x.id === r.id)!;
  if (y === undefined || f.full) return { v: r.v, foilId: r.id };
  return { v: updateFoil(r.v, rules, r.id, { x: t - wallFelt(v, rules, wallId, module).center, y }, ratio), foilId: r.id };
}

/** Whether height `y` (m from the floor) on wall `wallId` is over its middle rail, on its upper felts (V20). */
export function aboveRail(v: Pick<Variant, 'walls'>, wallId: string, y: number | undefined): boolean {
  return y !== undefined && !!raiseLen(v.walls.find((x) => x.id === wallId) ?? {}) && y >= wallHeight();
}
