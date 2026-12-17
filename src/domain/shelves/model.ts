// Shelves (hylle 6311): one board in one wall module, on a bracket in the face channel of each of its two posts, at a
// height (top of the board) above the floor. The shelves on a face and in a felt, heights and clear height, where a shelf
// may sit (the wall fitting rules, domain/fittings.ts), rows, and the board in the plan. The edits are in edit.ts, filling
// a face in fill.ts, the brackets in brackets.ts. Byggeregler H1, H2, H4, H5, H6, H8, H9 (docs/byggeregler.md). Values: rules.shelf (m), RECIPES.shelf (parts, mm).
import { standardTop, storeyTop, type Rules } from '../../rules/rules';
import { faceNormal, sideOf, type FaceSide } from '../faces';
import { pointAlong } from '../grid';
import { nextId } from '../ids';
import type { Shelf, Variant } from '../types';
import { EPS, shelvesIn, shelvesOf, shelvesOn } from './base';
import { acrossCorner, cornerLayout, railsOn, shelfBlocked, shelfSpan, type CornerLayout } from './corners';
import { r3 } from '../geom';
import { feil, type Feil } from '../result';

export { shelfBlocked };
export { EPS, shelvesIn, shelvesOf, shelvesOn };


/** A new shelf in felt `module` on face `s` at `y` (snapped and kept within H4), with the next free id. No checks: the
 *  callers have made sure it may stand there (shelfFits). */
export function putShelf(v: Variant, rules: Rules, wallId: string, module: number, s: FaceSide, y: number): { v: Variant; id: string } {
  const id = nextId(shelvesOf(v).map((x) => x.id), 'h');
  return { v: { ...v, shelves: [...shelvesOf(v), { id, wallId, module, side: s, y: shelfHeight(rules, y) }] }, id };
}


/** Shelves by felt (wall, face, module), each lowest first. */
export function shelfStacks(v: Variant): Shelf[][] {
  const by = new Map<string, Shelf[]>();
  for (const f of shelvesOf(v)) {
    const k = `${f.wallId}|${sideOf(v, f)}|${f.module}`;
    by.set(k, [...(by.get(k) ?? []), f]);
  }
  return [...by.values()].map((xs) => xs.sort((a, b) => a.y - b.y));
}

/** The highest a shelf may sit on the wall `wallId` (H4): 2400 on a standard wall, and as far under a lav vegg's own top
 *  (V23), on the step. */
export function shelfTop(v: Pick<Variant, 'walls'>, rules: Rules, wallId: string): number {
  const w = v.walls.find((x) => x.id === wallId);
  const { max, step } = rules.shelf;
  if (!w) return max;
  const under = standardTop(rules) / 1000 - max;
  return r3(Math.min(max, Math.floor((storeyTop(w, rules) - under) / step + EPS) * step));
}

/** A height snapped to the step and kept within lowest and highest (H4; above `high` is allowed, with tooHigh's warning). */
export function shelfHeight(rules: Rules, y: number): number {
  const { min, max, step } = rules.shelf;
  const snapped = Math.round(y / step) * step;
  return r3(Math.max(min, Math.min(max, snapped)));
}

/** Above the soft limit (H4): goods on the shelf show over the top of the stand wall. Allowed, with this warning. */
export const tooHigh = (rules: Rules, y: number) => y > rules.shelf.high + EPS;

export const highWarning = (rules: Rules) =>
  `Over ${Math.round(rules.shelf.high * 1000)} mm: varer kan ikke settes synlig over toppen av standveggen`;

/** Clear height from the top of the lower board to the underside of the upper one, m (H5). */
export const clearBetween = (rules: Rules, lower: number, upper: number) => r3(upper - rules.shelf.board.thickness - lower);

/** The clear height between shelves as said in a reason (H5): «minst 100 mm lysmål». */
/** The clear height shelves keep between them (H5), mm. */
export const gapMm = (rules: Rules) => Math.round(rules.shelf.gap * 1000);

/** Whether two shelves in one felt keep the clear height between them (H5). */
export const apart = (rules: Rules, a: number, b: number) => clearBetween(rules, Math.min(a, b), Math.max(a, b)) >= rules.shelf.gap - EPS;


/**
 * The one order shelves are added in (Byggeregel H4, Bjørn 9.11.2026), for a felt («Hylle til i feltet», Rad til, Shift
 * on the brush) and for a whole face (+ Hylle, + Hyllerad): from height `from` the quick picks above it, then those
 * below, then the lowest (100), so the felt keeps an even ~400 mm; only then the middle of each gap left between
 * `there` (the heights taken) and the ends of the usable height, widest first.
 */
export function fillHeights(rules: Rules, from: number, there: number[]): number[] {
  const sh = rules.shelf;
  const ladder = [...new Set([sh.min, ...sh.heights])].sort((a, b) => a - b);
  const ys = [sh.min - sh.gap - sh.board.thickness, ...[...there].sort((a, b) => a - b), sh.high + sh.gap + sh.board.thickness];
  const gaps = ys
    .slice(1)
    .map((y, i) => ({ mid: (y + ys[i]) / 2, size: y - ys[i] }))
    .sort((a, b) => b.size - a.size);
  return [
    ...ladder.filter((h) => h > from + EPS),
    ...ladder.filter((h) => h < from - EPS).reverse(),
    ...gaps.map((g) => shelfHeight(rules, g.mid)),
  ];
}

/** Whether a shelf fits in the felt at height `y` beside the shelves already there (H5), and in a corner beside those
 *  on the other wall's felt there: at the same height they meet, else they keep the clear height (H9). */
export const fitsIn = (v: Variant, rules: Rules, wallId: string, module: number, s: FaceSide, y: number, skipId?: string) =>
  y <= shelfTop(v, rules, wallId) + EPS &&
  shelvesIn(v, wallId, module, s, skipId).every((o) => apart(rules, o.y, y)) &&
  acrossCorner(v, wallId, module, s, skipId).every((o) => Math.abs(o.y - y) < EPS || apart(rules, o.y, y));

/**
 * The one check for a shelf at height `y` in a felt (H1, H5, H6, H9), the reason it cannot stand there or null: the felt
 * can take a shelf (shelfBlocked), and it keeps the clear height to the shelves in the felt and, in a corner, to those
 * on the other wall's felt there, unless at the same height (they meet). Every edit that places a shelf asks this, and
 * fitShelves keeps the shelves to it after any edit. `y` is taken as given (snap it with shelfHeight first, H4).
 */
export function shelfFits(v: Variant, rules: Rules, wallId: string, module: number, s: FaceSide, y: number, skipId?: string): Feil | null {
  const why = shelfBlocked(v, wallId, module, s);
  if (why) return why;
  const own = shelvesIn(v, wallId, module, s, skipId);
  if (y > shelfTop(v, rules, wallId) + EPS) return feil('hylle-over-topp', { høyst: Math.round(shelfTop(v, rules, wallId) * 1000) });
  if (own.some((o) => Math.abs(o.y - y) <= rules.shelf.gap / 2 + EPS)) return feil('hylle-finnes');
  if (!own.every((o) => apart(rules, o.y, y))) return feil('hylle-for-nær', { lysmål: gapMm(rules) });
  if (!acrossCorner(v, wallId, module, s, skipId).every((o) => Math.abs(o.y - y) < EPS || apart(rules, o.y, y)))
    return feil('hylle-for-nær-hjørne', { lysmål: gapMm(rules) });
  return null;
}

/**
 * The row `id` stands in (H2): it and the shelves beside it, module by module, on the same face at the same height, in
 * module order. A shelf with no such neighbour is a row of one.
 */
export function shelfRow(v: Variant, id: string): Shelf[] {
  const f = shelvesOf(v).find((x) => x.id === id);
  if (!f) return [];
  const s = sideOf(v, f);
  const at = (m: number) => shelvesOn(v, f.wallId, s).find((x) => x.module === m && Math.abs(x.y - f.y) < EPS);
  const row = [f];
  for (let m = f.module - 1, x = at(m); x; x = at(--m)) row.unshift(x);
  for (let m = f.module + 1, x = at(m); x; x = at(++m)) row.push(x);
  return row;
}

/** Close to a row but not in it: how near another height beside it must be to count as a break, m. */
const NEAR_ROW = 0.2;

/** Whether a shelf beside it on its face stands near its height but not at it (within 200 mm): most likely meant to be
 *  one row, which is the normal (Bjørn 9.11.2026). A lower shelf under a row is not a break. */
export function offRow(v: Variant, id: string): boolean {
  const f = shelvesOf(v).find((x) => x.id === id);
  if (!f) return false;
  const s = sideOf(v, f);
  const beside = shelvesOn(v, f.wallId, s).filter((x) => Math.abs(x.module - f.module) === 1);
  return !beside.some((x) => Math.abs(x.y - f.y) < EPS) && beside.some((x) => Math.abs(x.y - f.y) <= NEAR_ROW + EPS);
}

/** A shelf's board in the plan, an axis-aligned box in metres: along the wall as shelfSpan says (between its posts, or
 *  cut for a corner), from its front edge 300 mm in front of the wall's face (half a post out from the line) back by its
 *  depth. Null when its wall is gone. Pass the corner layout when drawing many. */
export function shelfBox(v: Variant, rules: Rules, f: Shelf, layout?: CornerLayout): { x0: number; y0: number; x1: number; y1: number } | null {
  const w = v.walls.find((x) => x.id === f.wallId);
  if (!w) return null;
  const n = faceNormal(w, sideOf(v, f));
  const span = shelfSpan(v, rules, f, layout);
  const far = rules.wall.post / 2 + rules.shelf.board.depth;
  const near = far - span.depth;
  const ps = [pointAlong(w, span.a), pointAlong(w, span.b)].flatMap((p) => [near, far].map((o) => [p[0] + n[0] * o, p[1] + n[1] * o]));
  const xs = ps.map((p) => p[0]);
  const ys = ps.map((p) => p[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

/** The wall faces that carry shelves, or a 01 rail for a corner shelf on the other wall, in the order the walls are
 *  drawn, each with its shelves (the work order's «Veggriss med hyller», H8). */
export function shelfFaces(v: Variant, rules?: Rules): { wallId: string; s: FaceSide; shelves: Shelf[] }[] {
  const layout = rules ? cornerLayout(v, rules) : { rails: [] };
  return v.walls.flatMap((w) => ([1, -1] as const).flatMap((s) => {
    const on = shelvesOn(v, w.id, s);
    return on.length || railsOn(layout, w.id, s).length ? [{ wallId: w.id, s, shelves: on }] : [];
  }));
}
