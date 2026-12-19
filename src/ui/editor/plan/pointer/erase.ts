// Tøm: erase whatever lies on top under the pointer, no pen needed. The smallest thing goes first: a shelf or graphics
// before the wall or textile wall they sit on, a door before its wall, furniture before the floor. A room goes as a whole. Stand
// walls are locked. A drag erases more of the same kind as the first thing it touched: walls and drawn beams along a
// straight line on the grid (stroke.ts), anything else as the pointer passes over it. The hover (PC) or the press
// (touch) marks what a click takes, by dimming and hatching it in its own layer (layers/erasing.ts); the release takes it.
import { removeOpening } from '../../../../domain/doors';
import { foilAt, removeFoil } from '../../../../domain/decor';
import { CELL } from '../../../../domain/grid';
import { removeInnerBeam } from '../../../../domain/innerBeams';
import { removeObject } from '../../../../domain/objects';
import { removeRoom } from '../../../../domain/rooms';
import { roomAt } from '../../../../domain/areas';
import { removeShelves } from '../../../../domain/shelves/edit';
import { faceOfPoint, freeTextileAt } from '../../../../domain/textile/free';
import { textileAt, updateTextile } from '../../../../domain/textile/inFrame';
import { tileAt } from '../../../../domain/floor/tiles';
import type { Variant } from '../../../../domain/types';
import { current } from '../../../grunnlag';
import type { PlanHits } from './hits';
import { startStroke } from './stroke';
import type { Drag, DragHandlers, P, PointerCtx } from './types';
import { goneFrom } from './moved';
import { removeTextile, updateFace } from '../../../../domain/textile/edit';
import { removeTextileDoor, textileDoorAt } from '../../../../domain/textile/door';

/** What lies on top under the pointer. `group` is what a drag goes on erasing; `id` tells the things apart. */
export interface EraseTarget {
  group: 'object' | 'shelf' | 'graphic' | 'textile' | 'door' | 'room' | 'floor' | 'wall' | 'beam' | 'locked';
  id: string;
  erase: (v: Variant) => Variant;
}

/** What the plan shows as about to go: a graphic's id is the foil's, or `<textile id>.<face>` / `<textile id>.motif`. */
export type Erasing = Pick<EraseTarget, 'group' | 'id'>;

export function eraseTargetAt(v: Variant, hits: PlanHits, standKeys: ReadonlySet<string>, q: P): EraseTarget | null {
  // Furniture: exact footprint, so it wins over a wall it stands against
  const o = hits.objectAt(q);
  if (o) return { group: 'object', id: o.id, erase: (x) => removeObject(x, o.id) };
  // A shelf, before the wall and the print behind it
  const sh = hits.shelfAt(q);
  if (sh) return { group: 'shelf', id: sh.id, erase: (x) => removeShelves(x, [sh.id]) };
  // Byggeregel X21: a door in a textile wall; the opening fills with textile again
  const td = textileDoorAt(v, q, 0.15);
  if (td) return { group: 'door', id: td.id, erase: (x) => removeTextileDoor(x, td.id) };
  // Free-standing textile wall: the motif on the face clicked first, then the wall
  const ft = freeTextileAt(v, q, 0.15);
  if (ft) {
    const face = faceOfPoint(ft, q);
    if (ft[face]?.motif && !ft[face]?.fill) return { group: 'graphic', id: `${ft.id}.${face}`, erase: (x) => updateFace(x, ft.id, face, { motif: null }) };
    return { group: 'textile', id: ft.id, erase: (x) => removeTextile(x, ft.id) };
  }
  // Drawn takdrager (not where a wall is closer)
  const ib = hits.beamAt(q);
  if (ib) return { group: 'beam', id: ib.id, erase: (x) => removeInnerBeam(x, ib.id) };
  // On a wall: graphics, the textile wall on the face, the door, the room the wall belongs to, the wall
  const m = hits.moduleAt(q);
  if (m) {
    const h = hits.faceHit(q, 0.3);
    if (h) {
      const tx = textileAt(v, h.w.id, h.s, h.t);
      const f = foilAt(v, current().rules, h.w.id, h.s, h.t);
      if (f) return { group: 'graphic', id: f.id, erase: (x) => removeFoil(x, f.id) };
      if (tx) {
        if (tx.motif) return { group: 'graphic', id: `${tx.id}.motif`, erase: (x) => updateTextile(x, current().rules, tx.id, { motif: null }) };
        return { group: 'textile', id: tx.id, erase: (x) => removeTextile(x, tx.id) };
      }
    }
    if (m.opening) {
      const id = m.opening.id;
      return { group: 'door', id, erase: (x) => removeOpening(x, id) };
    }
    if (standKeys.has(m.whole ?? m.key)) return { group: 'locked', id: m.key, erase: (x) => x };
    return { group: 'wall', id: m.key, erase: (x) => x };
  }
  // A room's floor: the room with the walls only it has (R4)
  const room = roomAt(v, q.x, q.y);
  if (room) return { group: 'room', id: room.room.id, erase: (x) => removeRoom(x, room.room.id) };
  // Floor: the whole tile or lane of engangsteppe under the pointer
  if (q.x < 0 || q.y < 0 || q.x >= v.stand.width || q.y >= v.stand.depth) return null;
  const t = tileAt(v.floor.tiles, Math.floor(q.x / CELL), Math.floor(q.y / CELL));
  if (!t) return null;
  const same = (x: typeof t) => x.i === t.i && x.j === t.j && x.w === t.w && x.h === t.h;
  return {
    group: 'floor',
    id: `${t.i},${t.j},${t.w},${t.h}`,
    erase: (x) => ({ ...x, floor: { ...x.floor, tiles: x.floor.tiles.filter((y) => !same(y)) } }),
  };
}

const targetOf = (c: PointerCtx, q: P) => eraseTargetAt(c.v, c.hits, c.standKeys, q);

/** A press with Tøm. Walls and drawn beams go along a straight stroke on the grid; the rest is marked and erased. */
export function startErase(c: PointerCtx, q: P): Drag | undefined {
  const t = targetOf(c, q);
  if (!t) return;
  if (t.group === 'wall' || t.group === 'locked') return startStroke(c, q);
  if (t.group === 'beam') return startStroke(c, q, t.id);
  c.setErasing({ group: t.group, id: t.id });
  return { kind: 'erase', first: t, p0: q, moved: false, done: new Set() };
}

export const erase: DragHandlers<'erase'> = {
  move(c, d, q) {
    const first = !d.moved;
    if (!goneFrom(d, q, 0.2)) return;
    if (first) {
      c.setErasing(null);
      c.onCheckpoint();
      take(c, d, d.first);
    }
    const t = targetOf(c, q);
    if (t && t.group === d.first.group) take(c, d, t);
  },
  up(c, d) {
    c.setErasing(null);
    if (!d.moved) c.onEdit(d.first.erase);
  },
};

/** Erase one more thing in a drag: once each, all in the drag's one undo step. */
function take(c: PointerCtx, d: Extract<Drag, { kind: 'erase' }>, t: EraseTarget) {
  if (d.done.has(t.id)) return;
  d.done.add(t.id);
  c.onEdit(t.erase, false);
}
