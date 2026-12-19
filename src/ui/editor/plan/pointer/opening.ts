// The door and curtain pen: a door or curtain in the wall module under the pointer; on an empty edge it draws its own
// wall (the Tekstildør pen of Fabric puts its door in a free textile wall, textileDoorRun). A door also turns the way the pointer is dragged before release (place.ts, domain/doors.ts placeOpening).
import { openingsOf, withOpenings } from '../../../../domain/doorList';
import { moduleKey, offsetAlong, pointAlong, wallLength, type Module } from '../../../../domain/grid';
// The drawing grid, 250 (Byggeregel D8); domain/grid's CELL is the floor's 500
import { CELL } from '../../../../domain/outline';
import { doorBlocked } from '../../../../domain/walls';
import {
  clearSwing,
  clearTextileSwing,
  flipHinge,
  flipSwing,
  openingById,
  openingPose,
  placeOpening,
  removeOpening,
  swingBlocked,
} from '../../../../domain/doors';
import { builtModules } from '../../../../domain/walls';
import { distToSegment } from '../geometry';
import { current, floorBoxes, productOf } from '../../../grunnlag';
import { freeTextileAt } from '../../../../domain/textile/free';
import { flipsToKeep } from '../../../../domain/doorPose';
import {
  textileDoorPose,
  flipTextileDoor,
  flipTextileHinge,
  placeTextileDoor,
  removeTextileDoor,
  setTextileDoorHeight,
  textileDoorEnd,
  textileDoorFloor,
  textileDoorGap,
  textileDoors,
} from '../../../../domain/textile/door';
import type { Point, TextileDoor, Variant } from '../../../../domain/types';
import type { TextileStep } from '../../../../domain/textile/limits';
import { nearestEdge } from '../geometry';
import { dot } from '../../../../domain/geom';
import type { P, PointerCtx } from './types';
import { feilTekst } from '../../../feilTekster';
import { feil } from '../../../../domain/result';

/** The wall module or empty stand edge the pen would act on. With `fine` (Shift or «Fin») on a wall: the 1000 module
 *  centred on the pointer in 250 steps along the wall, off its modules too (Byggeregel D8). */
export function openingEdge(c: Pick<PointerCtx, 'v' | 'hits'>, q: P, fine = false): Module | null {
  const m = c.hits.moduleAt(q, DOOR_PICK);
  if (m && fine) {
    const w = c.v.walls.find((x) => x.id === m.wallId);
    const L = w ? wallLength(w) : 0;
    if (w && L >= 1) {
      const t = Math.max(0, Math.min(L - 1, Math.round((offsetAlong(w, q) - 0.5) / CELL) * CELL));
      const a = pointAlong(w, t);
      const b = pointAlong(w, t + 1);
      return { key: moduleKey(a, b), a, b, orientation: a[1] === b[1] ? 'h' : 'v', cc: 1 };
    }
  }
  return m ?? (c.hits.onStand(q) ? nearestEdge(c.v.stand, q) : null);
}

/** openingEdge read from the sketch alone (no plan hits): the wall module within DOOR_PICK of q, else the stand's edge
 *  nearest q when q is on the stand. */
function edgeOf(v: Variant, q: P, fine: boolean): Module | null {
  const mods = builtModules(v);
  const moduleAt = (p: P, within = 0.3) => {
    let best: (typeof mods)[number] | null = null;
    let bd = within;
    for (const m of mods) {
      const d = distToSegment(p, m.a, m.b);
      if (d < bd) {
        bd = d;
        best = m;
      }
    }
    return best;
  };
  const onStand = (p: P) => p.x > -0.4 && p.y > -0.4 && p.x < v.stand.width + 0.4 && p.y < v.stand.depth + 0.4;
  return openingEdge({ v, hits: { moduleAt, onStand } as unknown as PointerCtx['hits'] }, q, fine);
}

/**
 * Byggeregel D8 (Bjørn 6.12.2026: as the textile door): Flex door or curtain `id` moved so its middle is at q. It is taken
 * out (its module is wall again, as Delete leaves it) and put where q is as the Dør pen would put it there: in the wall
 * module there, 250 along a wall with Fin, or on an empty stand edge with its own wall module. It keeps its id (and so its
 * leaf colour), the side it swings to and the end it hangs on, then D7 as when it is put. Its opening, or why not.
 */
export function moveFlexDoor(v: Variant, id: string, q: P, fine: boolean): { v: Variant; a: Point; b: Point } | { error: string } {
  const o = openingById(v, id);
  const w = o && v.walls.find((x) => x.id === o.wallId);
  if (!o || !w) return { error: NO_FLEX_DOOR };
  const door = isDoor(o.product);
  const was = openingPose(v.stand, w, o, current().rules);
  const rest = removeOpening(v, id);
  const e = edgeOf(rest, q, fine);
  if (!e) return { error: NO_FLEX_DOOR };
  const placed = placeOpening(rest, e.a, e.b, o.product, false, null);
  const mod = builtModules(placed).find((m) => m.key === e.key && m.opening);
  if (!mod?.opening) return { error: NO_FLEX_DOOR };
  // The same opening again, by its id, where it now stands
  const { swing: _s, hinge: _h, ...look } = o;
  const { id: newId, wallId, module, swing, hinge } = mod.opening;
  let out: Variant = withOpenings(
    placed,
    openingsOf(placed).map((x) => (x.id === newId ? { ...look, wallId, module, ...(swing ? { swing } : {}), ...(hinge ? { hinge } : {}) } : x)),
  );
  if (!door) return { v: out, a: e.a, b: e.b };
  const pose = () => {
    const x = openingById(out, id)!;
    return openingPose(
      out.stand,
      out.walls.find((y) => y.id === x.wallId)!,
      x,
      current().rules,
    );
  };
  const flip = flipsToKeep(was, pose());
  if (flip.side) out = flipSwing(out, id);
  if (flip.hinge) out = flipHinge(out, id);
  const clear = clearSwing(out, e.key, floorBoxes);
  return clear ? { v: clear, a: e.a, b: e.b } : { error: feilTekst(feil('dør-slagrom')) };
}

const NO_FLEX_DOOR = 'Døren kan ikke stå der';

/** How far from a wall or gap the door pens find it, m (openingEdge's moduleAt). */
const DOOR_PICK = 0.4;

/** A door, not a curtain: it has a swing side and a hinge end. */
export const isDoor = (product: string) => productOf(product)?.opening === 'door';

/** Byggeregel X21: the free-standing textile wall the Tekstildør pen of Fabric is over, or the open gap between two
 *  of them, found within 40 cm as a Flex door finds its module. The door is put where the pointer is, in whole metres,
 *  Fin 250, Fri 10 mm. */
export function textileDoorRun(c: Pick<PointerCtx, 'v' | 'brush'>, q: P, step: TextileStep = 'metre'): { id: string } | undefined {
  if (c.brush?.kind !== 'textileDoor') return undefined;
  // Right over a free-standing textile wall, else an open gap between two of them (textileDoorGap), else open floor
  // out from a free end, the door on its own 194 (X23), else a wall near, else open floor: the door on its own, its
  // walls drawn to it later (Bjørn 6.12.2026: in any order), as a Flex door on an empty edge
  return (
    freeTextileAt(c.v, q, 0.15) ??
    textileDoorGap(c.v, current().rules, q, DOOR_PICK) ??
    textileDoorEnd(c.v, current().rules, q, DOOR_PICK) ??
    freeTextileAt(c.v, q, DOOR_PICK) ??
    textileDoorFloor(c.v, current().rules, q, step)
  );
}

/**
 * Byggeregel X21 (Bjørn 6.12.2026: the door must be movable): textile door `id` moved so its middle is at q. It is
 * taken out (its opening filled again, as Delete does) and put where q is as the pen would put it there: in a textile
 * wall, a gap, out from a free end or on open floor (textileDoorRun), its start on `step`. It keeps the side it swings to
 * and the end it hangs on, then D7 as when it is put. Its id after, its opening, or why it cannot go there.
 */
export function moveTextileDoor(v: Variant, id: string, q: P, step: TextileStep): { v: Variant; door: string; a: Point; b: Point } | { error: string } {
  const d = textileDoors(v).find((x) => x.id === id);
  if (!d) return { error: 'Døren finnes ikke' };
  const rest = removeTextileDoor(v, id);
  const t = textileDoorRun({ v: rest, brush: { kind: 'textileDoor' } }, q, step);
  if (!t) return { error: NO_TEXTILE_DOOR };
  const r = placeTextileDoor(rest, current().rules, t.id, [q.x, q.y], step);
  if ('error' in r) return { error: feilTekst(r.error) };
  const n = textileDoors(r.v).find((x) => x.id === r.door);
  if (!n) return { error: NO_TEXTILE_DOOR };
  // The same side and hinge end in the plan as before
  const flip = flipsToKeep(textileDoorPose(d), textileDoorPose(n));
  let out = r.v;
  if (flip.side) out = flipTextileDoor(out, r.door);
  if (flip.hinge) out = flipTextileHinge(out, r.door);
  // A section of its own (Bjørn 8.12.2026): it keeps its id and its decor, side A where it was in the plan
  const back = dot(d.dir, n.dir) < 0;
  const { a: _a, b: _b, height: _ht, header: _hd, ...rec } = out.textileDoors!.find((x) => x.id === r.door)!;
  // and its own height (Bjørn 16.12.2026); turned round, its sides swap
  const { from: _f, to: _t, swing: _s, hinge: _h, id: _i, ...own } = keptLook(d.door, back);
  const kept = { ...rec, ...own, id };
  out = { ...out, textileDoors: out.textileDoors!.map((x) => (x.id === r.door ? kept : x)) };
  const clear = clearTextileSwing(out, id, floorBoxes);
  return clear ? { v: clear, door: id, a: r.a, b: r.b } : { error: feilTekst(feil('dør-slagrom')) };
}

const NO_TEXTILE_DOOR = 'Døren kan ikke stå der';

/** The height the Tekstildør pen puts a door alone at, the Fabric pen's (X14), if one is chosen. */
export const doorPenHeight = (b: PointerCtx['brush']) => (b?.kind === 'textileDoor' ? b.height : undefined);

/** Door d's decor (its sides, the header's own) as seen after a move, A and B swapped when it runs the other way. */
function keptLook(d: TextileDoor, back: boolean): TextileDoor {
  if (!back) return d;
  const { a, b, header, ...rest } = d;
  const h = header && { ...(header.b ? { a: header.b } : {}), ...(header.a ? { b: header.a } : {}) };
  return { ...rest, ...(b ? { a: b } : {}), ...(a ? { b: a } : {}), ...(h ? { header: h } : {}) };
}

/** Put a door in textile wall `id` at q, turned toward `aim` (the pointer at release, as a Flex door), or say why it
 *  cannot go there. */
export function textileDoorAt(c: PointerCtx, id: string, q: P, step: TextileStep, aim: P | null = null) {
  const r = placeTextileDoorClear(c.v, id, q, step, aim, doorPenHeight(c.brush));
  if ('error' in r) return c.onToast(r.error);
  c.onEdit(() => r.v);
}

/** Byggeregel X21 with D7: the textile door put in run `id` at q, turned toward `aim`, then to the side with 1 m² free
 *  floor if its own has none (the same rule as a Flex door, placeOpening); refused when neither side has. */
export function placeTextileDoorClear(
  v: Variant,
  id: string,
  q: P,
  step: TextileStep,
  aim: P | null,
  height?: number,
): { v: Variant; door: string; a: Point; b: Point } | { error: string } {
  const r = placeTextileDoor(v, current().rules, id, [q.x, q.y], step, aim && [aim.x, aim.y]);
  if ('error' in r) return { error: feilTekst(r.error) };
  // Alone on the floor it takes the pen's height (Bjørn 16.12.2026); in or out from a wall it took the wall's
  const alone = height !== undefined && !textileDoors(r.v).find((x) => x.id === r.door)?.jambs.length;
  const clear = clearTextileSwing(alone ? setTextileDoorHeight(r.v, current().rules, r.door, height) : r.v, r.door, floorBoxes);
  return clear ? { ...r, v: clear } : { error: feilTekst(feil('dør-slagrom')) };
}

/** Put the pen's door or curtain in module e, a door turned toward the pointer at q (null: the defaults). */
export function openingAt(c: PointerCtx, e: Module, q: P | null) {
  const { brush } = c;
  if (brush?.kind !== 'opening') return;
  const { product, ral, fabric } = brush;
  // A door also needs 1 m² free floor on a side it can swing to (Byggeregel D7)
  const why = doorBlocked(c.v, e.a, e.b) ?? (isDoor(product) ? swingBlocked(c.v, e.a, e.b, floorBoxes) : null);
  if (why) return c.onToast(feilTekst(why));
  c.onEdit((x) => placeOpening(x, e.a, e.b, product, isDoor(product), q, { ral, fabric, floor: floorBoxes }));
}
