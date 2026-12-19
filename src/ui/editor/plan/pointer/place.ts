// Doors, decals and furniture: release stores (docs/forhandsvisning.md). The plan already shows the result dimmed while
// hovering and pressed (plan/next.ts); the release stores it if the pointer still hits the same target (module, panel
// field or textile face, or a spot for the furniture; a door may be dragged out to where its leaf swings, which turns
// it); dragging away or Esc cancels. The store itself is the click each pen had before (opening.ts, decor.ts,
// object.ts), so a release on an invalid target still gives its toast as a fallback.
import { addObject } from '../../../../domain/objects';
import { faceOfPoint, freeTextileAt } from '../../../../domain/textile/free';
import { textileAt } from '../../../../domain/textile/inFrame';
import { inSwingArea } from '../../../../domain/doorPose';
import { current } from '../../../grunnlag';
import { placedBy } from '../../tools';
import { decorClick } from './decor';
import { objectClick } from './object';
import { isDoor, openingAt, openingEdge, textileDoorAt, textileDoorRun } from './opening';
import { textileStepOf } from '../../../../domain/textile/limits';
import { placeTextileDoor } from '../../../../domain/textile/door';
import type { DragHandlers, Drag, P, PointerCtx } from './types';

export type PlaceWhat = 'opening' | 'textileDoor' | 'decor' | 'object';

const CLICK: Record<Exclude<PlaceWhat, 'opening' | 'textileDoor'>, (c: PointerCtx, q: P) => void> = { decor: decorClick, object: objectClick };

/** What the pen would act on at q, as a key: a release stores only on the same key as the press. */
export function placeKey(c: Pick<PointerCtx, 'v' | 'hits' | 'brush'> & { fine?: boolean; free?: boolean }, what: PlaceWhat, q: P): string {
  const { v, hits, brush } = c;
  if (what === 'textileDoor') {
    const t = textileDoorRun(c, q, textileStepOf(!!c.fine, !!c.free));
    return t ? `tdoor:${t.id}` : 'none';
  }
  if (what === 'opening') return openingEdge(c, q, c.fine)?.key ?? 'none';
  if (what === 'decor') {
    const ft = freeTextileAt(v, q, 0.15);
    if (ft) return `ft:${ft.id}:${faceOfPoint(ft, q)}`;
    const h = hits.faceHit(q);
    if (!h) return 'none';
    const tx = textileAt(v, h.w.id, h.s, h.t);
    return tx ? `tx:${tx.id}` : `felt:${h.w.id}:${h.s}:${h.module}`;
  }
  // Furniture follows the pointer while pressed: the same as long as it stays on the stand and has a spot
  if (!hits.onStand(q)) return 'off';
  const pen = placedBy(brush);
  return pen && addObject(v, current().place, pen.product, q.x, q.y) ? 'spot' : 'none';
}

export function startPlace(c: PointerCtx, what: PlaceWhat, q: P): Drag {
  const module = what === 'opening' ? (openingEdge(c, q, c.fine) ?? undefined) : undefined;
  const door = what === 'opening' && c.brush?.kind === 'opening' && isDoor(c.brush.product);
  const fine = c.fine && what !== 'decor' && what !== 'object';
  return {
    kind: 'place',
    what,
    key: placeKey(c, what, q),
    module,
    door,
    ...(fine && { fine: true }),
    ...(what === 'textileDoor' && { tdoor: pressedTextileDoor(c, q, !!fine) }),
  };
}

/** A textile door pressed (X21): where a release puts it, so dragging out turns it without moving it (as a Flex door). */
function pressedTextileDoor(c: PointerCtx, q: P, fine: boolean): Extract<Drag, { kind: 'place' }>['tdoor'] {
  const run = textileDoorRun(c, q, textileStepOf(fine, c.free));
  if (!run) return undefined;
  const r = placeTextileDoor(c.v, current().rules, run.id, [q.x, q.y], textileStepOf(fine, c.free));
  return 'error' in r ? undefined : { id: run.id, at: q, a: r.a, b: r.b };
}

/**
 * Still on the press's target at q. A door may be dragged out to either side to pick its swing and hinge: it holds
 * while the pointer is in the area its leaf can swing in. Anything else holds while the key is the same.
 */
export function placeHolds(c: Pick<PointerCtx, 'v' | 'hits' | 'brush'>, d: Extract<Drag, { kind: 'place' }>, q: P): boolean {
  // A door, Flex or textile: while the pointer is where its leaf can swing (the shared door block, doorPose.ts)
  const opening = d.door && d.module ? d.module : d.tdoor;
  if (opening) return inSwingArea(opening.a, opening.b, q, current().rules.door.swing);
  return placeKey({ ...c, fine: d.fine }, d.what, q) === d.key;
}

export const placeDrag: DragHandlers<'place'> = {
  up(c, d, q) {
    if (!placeHolds(c, d, q)) return;
    if (d.what === 'textileDoor') return textileDoorAt(c, d.key.slice('tdoor:'.length), d.tdoor?.at ?? q, textileStepOf(!!d.fine, c.free), d.tdoor ? q : null);
    if (d.what === 'opening') return d.module && openingAt(c, d.module, d.door ? q : null);
    CLICK[d.what](c, q);
  },
};
