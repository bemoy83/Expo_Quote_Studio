// Grips on a chosen Flex room (Byggeregel R8, steps R5): the shared room grips (areaGrips.ts) on its outline, a side
// or the box's corner moved in whole metres, 250 with Shift or «Fin», as the outline moved (moveRoomSides). Pure, plan m.
import { areaGrips, gripArea, type AreaGrip } from './areaGrips';
import { CELL } from './outline';
import { moveRoomSides } from './rooms';
import type { Point, Room, Variant } from './types';

/** A grip of a room (areaGrips.ts). */
export type RoomGrip = AreaGrip;

/** Each grip of the room and where it stands. */
export const roomGrips = (r: Room) => areaGrips(r.outline);

/** The step a room grip moves in (R5): whole metres, 250 with Shift or Fin. */
export const roomGripStep = (fine: boolean) => (fine ? CELL : 1);

export type RoomGripDraw = { v: Variant; room: Room; doorsMoved: boolean } | { error: string };

export const ROOM_NO_ROOM = 'Rommet får ikke plass slik';

/** The room `id` with `grip` dragged from p0 to q: the sketch after, or why not. Not moved at all: the sketch as it is. */
export function gripRoom(v: Variant, id: string, grip: RoomGrip, p0: Point, q: Point, fine: boolean): RoomGripDraw {
  const r = v.rooms.find((x) => x.id === id);
  if (!r) return { error: ROOM_NO_ROOM };
  const found = gripArea(r.outline, grip, p0, q, roomGripStep(fine), (moves) => moveRoomSides(v, id, moves));
  if (found === 'still') return { v, room: r, doorsMoved: false };
  if (!found) return { error: ROOM_NO_ROOM };
  const room = found.value.v.rooms.find((x) => x.id === id)!;
  return { v: found.value.v, room, doorsMoved: found.value.doorsMoved };
}
