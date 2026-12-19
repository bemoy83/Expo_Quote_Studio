// Velg on a room's floor: it moves the room with its walls (R4), settled on release. A side or corner resizes it through
// the room's grips (grip.ts, plan/grips.ts, R5).
import { dragRoom, dropRoom, roomDrag } from '../../drag';
import type { PlanSelection } from '../selection';
import type { DragHandlers, Drag, P, PointerCtx } from './types';

export function startRoom(c: PointerCtx, id: string, q: P, select: PlanSelection): Extract<Drag, { kind: 'room' }> {
  // «Fin» on (ui/editor/fine.tsx): 250 steps (R5)
  return { kind: 'room', ...roomDrag(id, q, c.v, c.fine), select };
}

export const room: DragHandlers<'room'> = {
  move(c, d, q) {
    dragRoom(d, q, c.onEdit, c.onCheckpoint);
  },
  up(c, d) {
    dropRoom(d, c.onEdit);
    // A room moved by its floor stays selected; a click goes by the click rules
    if (!d.moved) return d.grip ? undefined : c.clickSelect(d.select);
    else c.onSelect(d.select);
  },
};
