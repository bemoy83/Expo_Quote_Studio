// What the plan's dimension lines measure (docs/arbeidstegning.md, «Mål»): pure geometry, drawn by layers/DimLayer.tsx.
// Positions are metres along a side or a wall; the layer turns them into chains in millimetres.
import { faceNormal, sideOf } from '../../../domain/faces';
import { moduleSpans, moduleStart, openSides, pointAlong, sideLength, wallLength } from '../../../domain/grid';
import type { Point, Side, Variant, Wall } from '../../../domain/types';
import { isStandWall, physicalEnds } from '../../../domain/walls';
import { runNormal } from '../../../domain/textile/free';
import { alongRun } from '../../../calc/textile/free';
import type { CalcResult } from '../../../calc/calc';
import { current } from '../../grunnlag';
import { chosenShelves, type PlanSelection } from './selection';
import { shelvesOf } from '../../../domain/shelves/model';
import { sizePx, type PlanScale } from './planScale';
import { PLAN_MARGIN } from './planStyle';
import { freeTextiles, wallTextiles } from '../../../domain/textile/mounts';
import type { Segment } from '../../../domain/ends';
import { EPS } from '../../../domain/geom';

/** Distance of the rows from the stand edge, screen px: the placement or module row, then the total. */
export const DIM_NEAR = 9;
export const DIM_TOTAL = 27;

/** Distance of a side name from the stand edge, screen px: outside the total where the side has one, else close. */
const NAME_PAST_TOTAL = DIM_TOTAL + 22;
const NAME_CLOSE = 14;
/** The front side name stands this far below its line, m (its text hangs under the line, the others above). */
export const FRONT_NAME_DROP = 0.12;

/** How far out a side name stands, m: past the total row when there is one, but never past the margin. */
export const sideNameOffset = (sc: PlanScale, total: boolean) => Math.min(PLAN_MARGIN - 0.08, sizePx(sc, total ? NAME_PAST_TOTAL : NAME_CLOSE));

/** Millimetres with a space every thousand: 6 000. */
export const mm = (m: number) => Math.round(m * 1000).toLocaleString('nb-NO');

/** A side's line: the axis it runs along, its fixed coordinate, and which way is out of the stand (−1 or +1). */
export function sideLine(v: Variant, s: Side): { axis: 'x' | 'y'; at: number; out: 1 | -1 } {
  const { width: W, depth: D } = v.stand;
  if (s === 'back') return { axis: 'x', at: 0, out: -1 };
  if (s === 'front') return { axis: 'x', at: D, out: 1 };
  if (s === 'left') return { axis: 'y', at: 0, out: -1 };
  return { axis: 'y', at: W, out: 1 };
}

/**
 * Sides that carry a total: every closed side (one with stand wall), and always the width and the depth: an open stand
 * gets its width on the back and its depth on the left (docs/arbeidstegning.md, Mål).
 */
export function totalSides(v: Variant): Side[] {
  const open = new Set(openSides(v.stand));
  const closed = (['back', 'left', 'right', 'front'] as Side[]).filter((s) => !open.has(s));
  const out = new Set(closed);
  if (!out.has('back') && !out.has('front')) out.add('back');
  if (!out.has('left') && !out.has('right')) out.add('left');
  return (['back', 'left', 'right', 'front'] as Side[]).filter((s) => out.has(s));
}

/** Whether a wall or run lies along x. */
export const horizontal = (w: Segment) => Math.abs(w.from[1] - w.to[1]) < EPS;

/** Positions along a chain: rounded to the millimetre, sorted, each once. */
export const chainPoints = (ts: number[]) => [...new Set(ts.map((t) => Math.round(t * 1000) / 1000))].sort((a, b) => a - b);

/**
 * The placement row along a side: the corners, and where an inner wall or a free-standing textile wall
 * meets the side. Empty when nothing meets it (the total says it all).
 */
export function placementRow(v: Variant, s: Side): number[] {
  const L = sideLength(v.stand, s);
  const line = sideLine(v, s);
  const meets: number[] = [];
  const runs: Segment[] = [...v.walls.filter((w) => !isStandWall(w)), ...freeTextiles(v)];
  for (const r of runs) {
    // Perpendicular to the side, with one end on it
    if (horizontal(r) === (line.axis === 'x')) continue;
    const k = line.axis === 'x' ? 1 : 0;
    const along = line.axis === 'x' ? 0 : 1;
    for (const p of [r.from, r.to]) if (Math.abs(p[k] - line.at) < EPS && p[along] > EPS && p[along] < L - EPS) meets.push(p[along]);
  }
  return meets.length ? chainPoints([0, L, ...meets]) : [];
}

/** Whether a wall lies along a side. */
function onSide(v: Variant, w: Wall, s: Side): boolean {
  const line = sideLine(v, s);
  if (horizontal(w) !== (line.axis === 'x')) return false;
  const k = line.axis === 'x' ? 1 : 0;
  return Math.abs(w.from[k] - line.at) < EPS && Math.abs(w.to[k] - line.at) < EPS;
}

/** The wall's modules as a chain, as positions along its axis: post to post as they stand (moduleSpans: whole metres
 *  from its start, a shorter one last, and round a door off the whole metres, Byggeregler V1, D8). */
function moduleChain(w: Wall): number[] {
  return chainPoints(alongWall(w, [0, wallLength(w), ...moduleSpans(w).map(([s]) => s)]));
}

/** A chain drawn beside a wall or run inside the stand. */
export interface InnerChain {
  axis: 'x' | 'y';
  /** The run's line (fixed coordinate). */
  at: number;
  /** Which way from the line the chain stands: −1 or +1. */
  dir: 1 | -1;
  ts: number[];
  /** How far out from the line the run's own drawing reaches, m, so the chain clears it: a textile on a wall face
   *  (`mounted`) stands in front of the wall. */
  clear: 'wall' | 'textile' | 'mounted' | 'shelf';
}

export interface Dims {
  /** Per side with a total: the rows outside the stand, nearest first. Each row is a chain of positions along the side. */
  sides: { side: Side; near: number[]; total: number[] }[];
  /** A chain inside the stand, along the selected wall or free-standing textile wall. */
  inner: InnerChain | null;
}

/**
 * The dimensions shown, from what is selected: totals and placement rows when nothing is; a selected stand wall's
 * module chain replaces the placement row on its side; a selected inner wall gets its module chain on the side
 * toward the stand's centre (docs/arbeidstegning.md A5); a selected free-standing textile wall its length. In compact
 * detail there are no module chains. A textile frame is measured as the calc built it (`res`), never worked out here
 * (docs/beslutninger/kalkylen-bygger-en-gang.md: the stand is built once).
 */
export function planDims(v: Variant, res: Pick<CalcResult, 'production'>, selection: PlanSelection, compact: boolean): Dims {
  // A selected textile wall on a wall face is measured on its own, not as the wall it hangs on (docs/arbeidstegning.md, Mål)
  const mounted = selection.textileId ? wallTextiles(v).find((t) => t.id === selection.textileId) : undefined;
  // So are selected shelves: the wall's own chain shows only when the wall itself is chosen (H8)
  const shelf = selection.shelfId ? shelvesOf(v).find((f) => f.id === selection.shelfId) : undefined;
  const wall = !mounted && !shelf && selection.wallId ? v.walls.find((w) => w.id === selection.wallId) : undefined;
  const stand = wall && isStandWall(wall) && !compact ? wall : undefined;
  const sides = totalSides(v).map((side) => {
    const L = sideLength(v.stand, side);
    const near = stand && onSide(v, stand, side) ? chainPoints([0, L, ...moduleChain(stand)]) : placementRow(v, side);
    return { side, near, total: [0, L] };
  });
  let inner: InnerChain | null = null;
  if (wall && !isStandWall(wall) && !compact) {
    // Toward the stand's middle
    const hz = horizontal(wall);
    const at = hz ? wall.from[1] : wall.from[0];
    const mid = hz ? v.stand.depth / 2 : v.stand.width / 2;
    inner = beside(wall, at < mid ? 1 : -1, moduleChain(wall), 'wall');
  }
  const free = selection.textileId ? freeTextiles(v).find((t) => t.id === selection.textileId) : undefined;
  const built = free && res.production.free.find((f) => f.textileId === free.id);
  if (free && built) {
    // The frame, end to end as built (X8, X11, X23), not the stroke drawn; on face A
    const k = horizontal(free) ? 0 : 1;
    const ends = [alongRun(free, 0, built), alongRun(free, built.length, built)].map((p) => p[k]);
    inner = beside(free, toward(free, runNormal(free, 'a')), ends, 'textile');
  }
  const on = mounted && v.walls.find((w) => w.id === mounted.wallId);
  const piece = mounted && res.production.pieces.find((p) => p.textileId === mounted.id);
  if (mounted && on && piece) {
    // The frame as the calc built it (960 in a 1 000 span, in at a 194, moved in an inner corner), not the span it fills,
    // and only the frame: the size its decor follows, read as the frame's own (X16)
    inner = beside(
      on,
      toward(on, faceNormal(on, sideOf(v, mounted))),
      alongWall(
        on,
        piece.along.map((a) => a / 1000),
      ),
      'mounted',
    );
  }
  const under = shelf && v.walls.find((w) => w.id === shelf.wallId);
  if (shelf && under && !compact) {
    // The chosen shelves' felts, post to post, from the outside of the wall's end posts, beyond the boards
    const ms = chosenShelves(v, selection).flatMap((id) =>
      shelvesOf(v)
        .filter((f) => f.id === id)
        .map((f) => f.module),
    );
    const ends = [...physicalEnds(current().rules, wallLength(under)), moduleStart(under, Math.min(...ms)), moduleStart(under, Math.max(...ms)) + 1];
    inner = beside(under, toward(under, faceNormal(under, sideOf(v, shelf))), alongWall(under, ends), 'shelf');
  }
  return { sides, inner };
}

/** A chain along a wall or run's line through `ts` (plan coordinates along it), standing `dir` off the line. */
const beside = (line: Segment, dir: 1 | -1, ts: number[], clear: InnerChain['clear']): InnerChain => {
  const hz = horizontal(line);
  return { axis: hz ? 'x' : 'y', at: hz ? line.from[1] : line.from[0], dir, ts: chainPoints(ts), clear };
};

/** Offsets along a wall (m from its start) as plan coordinates along its axis. */
const alongWall = (w: Wall, ts: number[]) => ts.map((t) => pointAlong(w, t)[horizontal(w) ? 0 : 1]);

/** Which way from a run's line its chain stands: the side its normal `n` points to, across the run. */
const toward = (line: Segment, n: Point): 1 | -1 => ((horizontal(line) ? n[1] : n[0]) < 0 ? -1 : 1);

/** A chosen counter's dimensions, m (Byggeregel K8): its whole outer size across x and along y.
 *  An L gives its two outer lengths; the depth (always 520) needs no line of its own (K7). */
export function counterChains(boxes: { x0: number; y0: number; x1: number; y1: number }[]): { x: [number, number]; y: [number, number] } | null {
  if (!boxes.length) return null;
  return {
    x: [Math.min(...boxes.map((b) => b.x0)), Math.max(...boxes.map((b) => b.x1))],
    y: [Math.min(...boxes.map((b) => b.y0)), Math.max(...boxes.map((b) => b.y1))],
  };
}

/** Which side of a counter its chains stand on (K8): toward the stand's middle, clear of the stand's own chains and the
 *  aisle. `dx` 1: the depth right of it, −1 left; `dy` 1: the width under it, −1 over it. Shared with the pill. */
export function counterDimSides(v: Variant, c: { x: readonly [number, number]; y: readonly [number, number] }): { dx: 1 | -1; dy: 1 | -1 } {
  return { dx: (c.x[0] + c.x[1]) / 2 < v.stand.width / 2 ? 1 : -1, dy: (c.y[0] + c.y[1]) / 2 < v.stand.depth / 2 ? 1 : -1 };
}
