// Grips on a chosen room (Byggeregel R8): the shared area grips (areaGrips.ts) on its outline, a side or the box's
// corner moved by moving what stands on it (roomSides.ts), in the steps of its door's profile (R5, X22). Pure, plan m.
import { areaGrips, gripArea, type AreaGrip } from './areaGrips';
import { CELL } from './outline';
import { roomById, roomProfile, type RoomAt } from './areas';
import { moveRoomSides } from './roomSides';
import type { Rules } from '../rules/rules';
import type { Point, Variant } from './types';

/** A grip of a room (areaGrips.ts). */
export type RoomGrip = AreaGrip;

/** Each grip of the room and where it stands. */
export const roomGrips = (at: RoomAt) => areaGrips(at.area.outline);

/** Textile walls are free lengths: «Fri» steps 10 mm (X22). */
const FREE = 0.01;

/** The step a room grip moves in (R5): whole metres, 250 with Shift or Fin; a room with a textile door 10 mm with Fri
 *  too (its walls are free lengths, X22). */
const roomGripStep = (at: RoomAt, fine: boolean, free: boolean) => (free && roomProfile(at) === 'textile' ? FREE : fine ? CELL : 1);

export const ROOM_NO_ROOM = 'Rommet får ikke plass slik';

/** The room `id` with `grip` dragged from p0 to q: the sketch after, `still` when not moved at all, or null when it
 *  cannot go even a step. */
export function gripRoom(v: Variant, rules: Rules, id: string, grip: RoomGrip, p0: Point, q: Point, fine: boolean, free: boolean): Variant | 'still' | null {
  const at = roomById(v, id);
  if (!at) return null;
  const found = gripArea(at.area.outline, grip, p0, q, roomGripStep(at, fine, free), (moves) => moveRoomSides(v, rules, id, moves));
  return found === 'still' ? 'still' : found && found.value;
}
