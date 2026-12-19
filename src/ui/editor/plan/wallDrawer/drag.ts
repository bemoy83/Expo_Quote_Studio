// Dragging in the wall drawer's drawing: move a textile frame or a decal, or drag the edge or corner of a decal; move a
// shelf. A frame's ends and height have their grips (elevationGrips.tsx).
import { moduleMovedBy } from '../../../../domain/grid';
import type { PointerEvent as RPointerEvent, RefObject } from 'react';
import { moveFoilBy, updateFoil } from '../../../../domain/decor';
import type { FaceSide } from '../../../../domain/faces';
import { moveTextileBy } from '../../../../domain/textile/inFrame';
import { dragShelves, placeShelves } from '../../../../domain/shelves/edit';
import { shelfHeight } from '../../../../domain/shelves/model';
import type { Foil, Shelf, TextileWall, Variant } from '../../../../domain/types';
import { useGrunnlag } from '../../../grunnlag';
import type { Edge } from '../drawerParts';
import { type PlanSelection } from '../selection';

/** What a drag in the drawing changes: move a frame or decal, or the edge or corner of a decal. */
export type DragKind = 'tmove' | 'fmove' | { edge: Edge };

export interface DragDeps {
  svg: RefObject<SVGSVGElement | null>;
  s: FaceSide;
  select: (x: Partial<PlanSelection>) => void;
  ratioOf: (id?: string) => number;
  onEdit: (fn: (v: Variant) => Variant, history?: boolean) => void;
  onCheckpoint: () => void;
}

/** The pointer-down handler that starts a drag of a frame or decal (as `drag(e, kind, item)`). Holds no React state; named as a hook so it is called once per render of the drawing. */
export function useDecorDrag({ svg, s, select, ratioOf, onEdit, onCheckpoint }: DragDeps) {
  const { rules } = useGrunnlag();
  const dir = s === 1 ? 1 : -1;
  const drag = (e: RPointerEvent, kind: DragKind, item: TextileWall | Foil) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    const scale = svg.current?.getScreenCTM()?.a ?? 1;
    const x0 = e.clientX;
    const y0 = e.clientY;
    let moved = false;
    if ('from' in item) select({ textileId: item.id });
    else select({ foilId: item.id });
    const onMove = (ev: PointerEvent) => {
      const du = (ev.clientX - x0) / scale;
      const dz = -(ev.clientY - y0) / scale;
      if (!moved) {
        if (Math.hypot(du, dz) * scale < 3) return;
        moved = true;
        onCheckpoint();
      }
      onEdit((x) => applyDrag(x, kind, item, du, dz), false);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const applyDrag = (x: Variant, kind: DragKind, item: TextileWall | Foil, du: number, dz: number): Variant => {
    if ('from' in item) {
      // Its ends and height have grips of their own (elevationGrips.tsx)
      return kind === 'tmove' ? moveTextileBy(x, rules, item, du * dir) : x;
    }
    const r = ratioOf(item.motif);
    if (kind === 'fmove') return moveFoilBy(x, rules, item, du * dir, dz, r);
    // A decal keeps its motif's shape and its centre: a corner on the right grows it dragged right, on the left dragged left
    if (kind === 'tmove') return x;
    return updateFoil(x, rules, item.id, { width: item.width + 2 * (kind.edge.includes('l') ? -du : du) }, r);
  };

  return drag;
}

/**
 * Drag a shelf in the drawing: up and down in steps of 50 mm (H4; the shelves beside it stand on the same steps, so it
 * meets their height), and sideways felt by felt. A step it may not take (too close to another shelf, a felt that cannot
 * take one) is left out and the shelf stays where it last could stand.
 */
export function useShelfDrag({ svg, s, select, onEdit, onCheckpoint }: Pick<DragDeps, 'svg' | 's' | 'select' | 'onEdit' | 'onCheckpoint'>) {
  const { rules } = useGrunnlag();
  const dir = s === 1 ? 1 : -1;
  /** Drag `f` and the shelves `ids` with it (its row, or only it). With Alt (Option) held, copies go and they stay (`v` is
   *  the sketch at the press). */
  return (e: RPointerEvent, f: Shelf, ids: string[], shelfOnly: boolean | undefined, v: Variant) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    const scale = svg.current?.getScreenCTM()?.a ?? 1;
    const x0 = e.clientX;
    const y0 = e.clientY;
    let moved = false;
    const copy = e.altKey;
    select({ shelfId: f.id, shelfOnly });
    const onMove = (ev: PointerEvent) => {
      const du = (ev.clientX - x0) / scale;
      const dz = -(ev.clientY - y0) / scale;
      if (!moved) {
        if (Math.hypot(du, dz) * scale < 3) return;
        moved = true;
        onCheckpoint();
      }
      const w = v.walls.find((x) => x.id === f.wallId);
      const module = w ? moduleMovedBy(w, f.module, du * dir) : f.module + Math.round(du * dir);
      const y = shelfHeight(rules, f.y + dz);
      if (!copy) return onEdit((x) => dragShelves(x, rules, f.id, ids, module, y), false);
      // A copy where it goes; where it cannot stand, the last copy that could (or none)
      const r = placeShelves(v, rules, ids, f.id, { wallId: f.wallId, s, module, dy: y - f.y }, true);
      if (!r) return;
      onEdit(() => r.v, false);
      select({ shelfId: r.ids[ids.indexOf(f.id)], shelfOnly });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };
}
