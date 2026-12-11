// Byggeregel X22, R8: grips on a room of textile walls, its sides moved with what stands on them.
import { describe, expect, it } from 'vitest';
import { createVariant } from '../variant';
import { placeTextileDoor } from './door';
import { closeTextileRooms, textileRooms } from './rooms';
import { moveTextileRoomSides } from './roomSides';
import { freeTextiles } from './mounts';
import { teeAt } from './free';
import { freeCorners } from './cornerJoin';
import { loosenCorner } from '../../calc/textile/loosen';
import type { Point, Variant } from '../types';
import { RULES } from '../../rules/rules';

const base = createVariant('A', { width: 10, depth: 8, type: 'island' });
const box = (x: number, y: number, w: number, d: number): Variant => ({
  ...base,
  textiles: [
    { id: 'bk', from: [x, y], to: [x + w, y] },
    { id: 'rt', from: [x + w, y], to: [x + w, y + d] },
    { id: 'fr', from: [x + w, y + d], to: [x, y + d] },
    { id: 'lt', from: [x, y + d], to: [x, y] },
  ],
});
/** The box made a room by a door in its front at q. */
const room = (v: Variant, q: Point): Variant => {
  const r = placeTextileDoor(v, RULES, 'fr', q);
  if ('error' in r) throw new Error(r.error);
  return closeTextileRooms(v, r.v)!.v;
};
const runs = (v: Variant) => Object.fromEntries(freeTextiles(v).map((t) => [t.id, [t.from, t.to]]));
const outline = (v: Variant) => textileRooms(v)[0].area.outline;
const id = (v: Variant) => v.textileRooms![0].id;
// Sides of a rectangle, clockwise from the back: 0 back, 1 right, 2 front, 3 left
const [BACK, RIGHT, FRONT, LEFT] = [0, 1, 2, 3];

describe('Byggeregel X22, R8: grep på rom av tekstilvegger', () => {
  const v = room(box(1, 1, 3, 2), [2.5, 3]);
  it('the right side moved out: the wall on it moves whole, the back and front grow', () => {
    const n = moveTextileRoomSides(v, RULES, id(v), [{ side: RIGHT, k: 1 }])!;
    expect(outline(n)).toEqual([[1, 1], [5, 1], [5, 3], [1, 3]]);
    expect(runs(n).rt).toEqual([[5, 1], [5, 3]]);
    expect(runs(n).bk).toEqual([[1, 1], [5, 1]]);
    // The front is split by the door: only the piece ending on the side grows, the door keeps its place (R5)
    expect(v.textileDoors).toEqual(n.textileDoors);
    expect(textileRooms(n)[0].room.id).toBe(id(v));
  });
  it('the front with the door moved: the door goes along, whole', () => {
    const n = moveTextileRoomSides(v, RULES, id(v), [{ side: FRONT, k: 0.25 }])!;
    expect(outline(n)).toEqual([[1, 1], [4, 1], [4, 3.25], [1, 3.25]]);
    const [d0] = v.textileDoors!;
    const [d1] = n.textileDoors!;
    expect(d1.from).toEqual([d0.from[0], d0.from[1] + 0.25]);
    expect(d1.to).toEqual([d0.to[0], d0.to[1] + 0.25]);
    expect(runs(n).lt).toEqual([[1, 3.25], [1, 1]]);
  });
  it('free steps (Fri, 10 mm) too', () => {
    const n = moveTextileRoomSides(v, RULES, id(v), [{ side: LEFT, k: -0.37 }])!;
    expect(outline(n)[0]).toEqual([0.63, 1]);
  });
  it('a corner of the box moves two sides at once', () => {
    const n = moveTextileRoomSides(v, RULES, id(v), [{ side: BACK, k: -0.5 }, { side: LEFT, k: -1 }])!;
    expect(outline(n)).toEqual([[0, 0.5], [4, 0.5], [4, 3], [0, 3]]);
  });
  it('not past the opposite side, not off the stand, not shorter than a wall may be', () => {
    expect(moveTextileRoomSides(v, RULES, id(v), [{ side: RIGHT, k: -3 }])).toBeNull();
    expect(moveTextileRoomSides(v, RULES, id(v), [{ side: LEFT, k: -2 }])).toBeNull();
    // The front piece right of the door is 1 long: the door's side jamb wall would go under its least
    expect(moveTextileRoomSides(v, RULES, id(v), [{ side: RIGHT, k: -1 }])).toBeNull();
  });
  it('a wall from outside ending on the side (a T) grows with it (M3)', () => {
    const t = teeAt({ ...v, textiles: [...v.textiles, { id: 'arm', from: [6, 2], to: [4, 2] }] }, [4, 2]);
    const n = moveTextileRoomSides(t, RULES, id(t), [{ side: RIGHT, k: 0.5 }])!;
    expect(runs(n).arm).toEqual([[6, 2], [4.5, 2]]);
    expect(runs(n).rt).toEqual([[4.5, 1], [4.5, 2]]);
  });
  it('a wall running on past the corner (a T) moves whole, what ends on it along', () => {
    const t = teeAt({ ...v, textiles: [...v.textiles.map((x) => (x.id === 'rt' ? { ...x, from: [4, 0] as Point } : x)), { id: 'top', from: [3, 0], to: [4, 0] }] }, [4, 1]);
    const n = moveTextileRoomSides(t, RULES, id(t), [{ side: RIGHT, k: 0.5 }])!;
    expect(Object.values(runs(n)).filter((r) => r[0][0] === 4.5 && r[1][0] === 4.5).flat()).toEqual([[4.5, 0], [4.5, 1], [4.5, 1], [4.5, 3]]);
    expect(runs(n).top).toEqual([[3, 0], [4.5, 0]]);
    // The back ends on it in a T: it grows too
    expect(runs(n).bk).toEqual([[1, 1], [4.5, 1]]);
  });
  it('a side that is a stand wall, dragged off it, becomes a textile wall; back on the wall it goes again', () => {
    const corner = createVariant('A', { width: 6, depth: 4, type: 'corner', cornerSide: 'right' });
    const c: Variant = { ...corner, textiles: [{ id: 'r', from: [2, 0], to: [2, 2] }, { id: 'f', from: [2, 2], to: [0, 2] }] };
    const r = placeTextileDoor(c, RULES, 'f', [1, 2]);
    if ('error' in r) throw new Error(r.error);
    const made = closeTextileRooms(c, r.v)!.v;
    const rid = made.textileRooms![0].id;
    // Out past the stand wall: off the stand
    expect(moveTextileRoomSides(made, RULES, rid, [{ side: BACK, k: -1 }])).toBeNull();
    const off = moveTextileRoomSides(made, RULES, rid, [{ side: BACK, k: 1 }])!;
    expect(textileRooms(off)[0].area.outline).toEqual([[0, 1], [2, 1], [2, 2], [0, 2]]);
    expect(runs(off).r).toEqual([[2, 1], [2, 2]]);
    const fresh = freeTextiles(off).find((t) => !freeTextiles(made).some((o) => o.id === t.id))!;
    expect([fresh.from, fresh.to]).toEqual([[0, 1], [2, 1]]);
    // The face toward the room without textile, as the room's own
    expect(fresh.a).toEqual({ fill: 'none' });
    // Dragged back onto the stand wall: the textile wall goes, the room closes against the wall
    const back = moveTextileRoomSides(off, RULES, rid, [{ side: BACK, k: -1 }])!;
    expect(freeTextiles(back).map((t) => t.id).sort()).toEqual(freeTextiles(made).map((t) => t.id).sort());
    expect(runs(back).r).toEqual([[2, 0], [2, 2]]);
    expect(textileRooms(back)[0].area.outline).toEqual([[0, 0], [2, 0], [2, 2], [0, 2]]);
    // The side across from it moves, its walls still against the stand wall
    const n = moveTextileRoomSides(made, RULES, rid, [{ side: RIGHT, k: 1 }])!;
    expect(runs(n).r).toEqual([[3, 0], [3, 2]]);
  });
  it('an end standing with its face up to 40 mm off the stand wall goes out to the new side', () => {
    const corner = createVariant('A', { width: 6, depth: 4, type: 'corner', cornerSide: 'right' });
    const c: Variant = { ...corner, textiles: [{ id: 'r', from: [2, 0.04], to: [2, 2] }, { id: 'f', from: [2, 2], to: [0, 2] }] };
    const r = placeTextileDoor(c, RULES, 'f', [1, 2]);
    if ('error' in r) throw new Error(r.error);
    const made = closeTextileRooms(c, r.v)!.v;
    expect(textileRooms(made)).toHaveLength(1);
    const off = moveTextileRoomSides(made, RULES, made.textileRooms![0].id, [{ side: BACK, k: 0.5 }])!;
    expect(runs(off).r).toEqual([[2, 0.5], [2, 2]]);
  });
  it('a corner let go (X24) stays a room, and its ends go with the side', () => {
    const c = freeCorners(v).find((x) => x.at[0] === 1 && x.at[1] === 1)!;
    const l = loosenCorner(v, RULES, c);
    expect(textileRooms(l)).toHaveLength(1);
    const n = moveTextileRoomSides(l, RULES, id(l), [{ side: BACK, k: -0.5 }])!;
    expect(runs(n).lt).toEqual([[1, 3], [1, 0.5]]);
    expect(freeTextiles(n).find((t) => t.id === 'lt')!.loose).toEqual(freeTextiles(l).find((t) => t.id === 'lt')!.loose);
  });
});
