// Byggeregler R4, R8, X22: a room's sides moved with what stands on them, and the room moved, whatever walls it has.
import { describe, expect, it } from 'vitest';
import { createVariant } from './variant';
import { placeTextileDoor } from './textile/door';
import { addDefaultRoom, addRoom, closeRooms, RECT_SIDE } from './rooms';
import { rooms } from './areas';
import { moveRoom, moveRoomSides } from './roomSides';
import { freeTextiles } from './textile/mounts';
import { teeAt } from './textile/tees';
import { cover, type Seg } from './lines';
import { freeCorners } from './textile/cornerJoin';
import { loosenCorner } from '../calc/textile/loosen';
import { openingsOf } from './doorList';
import { DOOR } from '../catalog/defaultCatalog';
import type { Point, Variant } from './types';
import { RULES } from '../rules/rules';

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
  if ('error' in r) throw new Error(r.error.kode);
  return closeRooms(v, r.v)!.v;
};
const runs = (v: Variant) => Object.fromEntries(freeTextiles(v).map((t) => [t.id, [t.from, t.to]]));
const outline = (v: Variant) => rooms(v)[0].area.outline;
const id = (v: Variant) => v.rooms[0].id;
// Sides of a rectangle, clockwise from the back: 0 back, 1 right, 2 front, 3 left
const [BACK, RIGHT, FRONT, LEFT] = [0, 1, 2, 3];

describe('Byggeregel R8, X22: grep på rom av tekstilvegger', () => {
  const v = room(box(1, 1, 3, 2), [2.5, 3]);
  it('the right side moved out: the wall on it moves whole, the back and front grow', () => {
    const n = moveRoomSides(v, RULES, id(v), [{ side: RIGHT, k: 1 }])!;
    expect(outline(n)).toEqual([
      [1, 1],
      [5, 1],
      [5, 3],
      [1, 3],
    ]);
    expect(runs(n).rt).toEqual([
      [5, 1],
      [5, 3],
    ]);
    expect(runs(n).bk).toEqual([
      [1, 1],
      [5, 1],
    ]);
    // The front is split by the door: only the piece ending on the side grows, the door keeps its place (R5)
    expect(v.textileDoors).toEqual(n.textileDoors);
    expect(rooms(n)[0].room.id).toBe(id(v));
  });
  it('the front with the door moved: the door goes along, whole', () => {
    const n = moveRoomSides(v, RULES, id(v), [{ side: FRONT, k: 0.25 }])!;
    expect(outline(n)).toEqual([
      [1, 1],
      [4, 1],
      [4, 3.25],
      [1, 3.25],
    ]);
    const [d0] = v.textileDoors!;
    const [d1] = n.textileDoors!;
    expect(d1.from).toEqual([d0.from[0], d0.from[1] + 0.25]);
    expect(d1.to).toEqual([d0.to[0], d0.to[1] + 0.25]);
    expect(runs(n).lt).toEqual([
      [1, 3.25],
      [1, 1],
    ]);
  });
  it('free steps (Fri, 10 mm) too', () => {
    const n = moveRoomSides(v, RULES, id(v), [{ side: LEFT, k: -0.37 }])!;
    expect(outline(n)[0]).toEqual([0.63, 1]);
  });
  it('a corner of the box moves two sides at once', () => {
    const n = moveRoomSides(v, RULES, id(v), [
      { side: BACK, k: -0.5 },
      { side: LEFT, k: -1 },
    ])!;
    expect(outline(n)).toEqual([
      [0, 0.5],
      [4, 0.5],
      [4, 3],
      [0, 3],
    ]);
  });
  it('not past the opposite side, not off the stand, not shorter than a wall may be', () => {
    expect(moveRoomSides(v, RULES, id(v), [{ side: RIGHT, k: -3 }])).toBeNull();
    expect(moveRoomSides(v, RULES, id(v), [{ side: LEFT, k: -2 }])).toBeNull();
    // The front piece right of the door would go under its least
    expect(moveRoomSides(v, RULES, id(v), [{ side: RIGHT, k: -0.9 }])).toBeNull();
    // Moved up to the door it goes, and the door stands in the corner (Bjørn 12.12.2026)
    const up = moveRoomSides(v, RULES, id(v), [{ side: RIGHT, k: -1 }])!;
    expect(outline(up)).toEqual([
      [1, 1],
      [3, 1],
      [3, 3],
      [1, 3],
    ]);
    expect(up.textileDoors).toEqual(v.textileDoors);
  });
  it('a wall from outside ending on the side (a T) grows with it (M3)', () => {
    const t = teeAt({ ...v, textiles: [...v.textiles, { id: 'arm', from: [6, 2], to: [4, 2] }] }, [4, 2]);
    const n = moveRoomSides(t, RULES, id(t), [{ side: RIGHT, k: 0.5 }])!;
    expect(runs(n).arm).toEqual([
      [6, 2],
      [4.5, 2],
    ]);
    expect(runs(n).rt).toEqual([
      [4.5, 1],
      [4.5, 2],
    ]);
  });
  it("a wall running on past the corner (a T): moved out, the room's own frame goes along, the wall past the corner stays (Bjørn 12.12.2026)", () => {
    const t = teeAt(
      { ...v, textiles: [...v.textiles.map((x) => (x.id === 'rt' ? { ...x, from: [4, 0] as Point } : x)), { id: 'top', from: [3, 0], to: [4, 0] }] },
      [4, 1],
    );
    const n = moveRoomSides(t, RULES, id(t), [{ side: RIGHT, k: 0.5 }])!;
    expect(Object.values(runs(n)).filter((r) => r[0][0] === 4.5 && r[1][0] === 4.5)).toEqual([
      [
        [4.5, 1],
        [4.5, 3],
      ],
    ]);
    expect(runs(n).rt).toEqual([
      [4, 0],
      [4, 1],
    ]);
    expect(runs(n).top).toEqual([
      [3, 0],
      [4, 0],
    ]);
    // The back grows past it: the wall that stays meets it in a T
    expect(
      cover(
        [
          [0, 1],
          [9, 1],
        ],
        Object.values(runs(n)).filter((r) => r[0][1] === 1 && r[1][1] === 1) as Seg[],
      ),
    ).toEqual([[1, 4.5]]);
    // Moved in, the long wall stays whole and the room draws its own
    const m = moveRoomSides(t, RULES, id(t), [{ side: RIGHT, k: -0.5 }]);
    if (m)
      expect(
        cover(
          [
            [4, 0],
            [4, 9],
          ],
          Object.values(runs(m)).filter((r) => r[0][0] === 4 && r[1][0] === 4) as Seg[],
        ),
      ).toEqual([[0, 3]]);
  });
  it('a side that is a stand wall, dragged off it, becomes a textile wall; back on the wall it goes again', () => {
    const corner = createVariant('A', { width: 6, depth: 4, type: 'corner', cornerSide: 'right' });
    const c: Variant = {
      ...corner,
      textiles: [
        { id: 'r', from: [2, 0], to: [2, 2] },
        { id: 'f', from: [2, 2], to: [0, 2] },
      ],
    };
    const r = placeTextileDoor(c, RULES, 'f', [1, 2]);
    if ('error' in r) throw new Error(r.error.kode);
    const made = closeRooms(c, r.v)!.v;
    const rid = made.rooms[0].id;
    // Out past the stand wall: off the stand
    expect(moveRoomSides(made, RULES, rid, [{ side: BACK, k: -1 }])).toBeNull();
    const off = moveRoomSides(made, RULES, rid, [{ side: BACK, k: 1 }])!;
    expect(rooms(off)[0].area.outline).toEqual([
      [0, 1],
      [2, 1],
      [2, 2],
      [0, 2],
    ]);
    expect(runs(off).r).toEqual([
      [2, 1],
      [2, 2],
    ]);
    const fresh = freeTextiles(off).find((t) => !freeTextiles(made).some((o) => o.id === t.id))!;
    expect([fresh.from, fresh.to]).toEqual([
      [0, 1],
      [2, 1],
    ]);
    // The face toward the room without textile, as the room's own
    expect(fresh.a).toEqual({ fill: 'none' });
    // Dragged back onto the stand wall: the textile wall goes, the room closes against the wall
    const back = moveRoomSides(off, RULES, rid, [{ side: BACK, k: -1 }])!;
    expect(
      freeTextiles(back)
        .map((t) => t.id)
        .sort(),
    ).toEqual(
      freeTextiles(made)
        .map((t) => t.id)
        .sort(),
    );
    expect(runs(back).r).toEqual([
      [2, 0],
      [2, 2],
    ]);
    expect(rooms(back)[0].area.outline).toEqual([
      [0, 0],
      [2, 0],
      [2, 2],
      [0, 2],
    ]);
    // The side across from it moves, its walls still against the stand wall
    const n = moveRoomSides(made, RULES, rid, [{ side: RIGHT, k: 1 }])!;
    expect(runs(n).r).toEqual([
      [3, 0],
      [3, 2],
    ]);
  });
  it('an end standing with its face up to 40 mm off the stand wall goes out to the new side', () => {
    const corner = createVariant('A', { width: 6, depth: 4, type: 'corner', cornerSide: 'right' });
    const c: Variant = {
      ...corner,
      textiles: [
        { id: 'r', from: [2, 0.04], to: [2, 2] },
        { id: 'f', from: [2, 2], to: [0, 2] },
      ],
    };
    const r = placeTextileDoor(c, RULES, 'f', [1, 2]);
    if ('error' in r) throw new Error(r.error.kode);
    const made = closeRooms(c, r.v)!.v;
    expect(rooms(made)).toHaveLength(1);
    const off = moveRoomSides(made, RULES, made.rooms[0].id, [{ side: BACK, k: 0.5 }])!;
    expect(runs(off).r).toEqual([
      [2, 0.5],
      [2, 2],
    ]);
  });
  it('a corner let go (X24) stays a room, and its ends go with the side', () => {
    const c = freeCorners(v).find((x) => x.at[0] === 1 && x.at[1] === 1)!;
    const l = loosenCorner(v, RULES, c);
    expect(rooms(l)).toHaveLength(1);
    const n = moveRoomSides(l, RULES, id(l), [{ side: BACK, k: -0.5 }])!;
    expect(runs(n).lt).toEqual([
      [1, 3],
      [1, 0.5],
    ]);
    expect(freeTextiles(n).find((t) => t.id === 'lt')!.loose).toEqual(freeTextiles(l).find((t) => t.id === 'lt')!.loose);
  });
});

describe('Byggeregel R1, R4, R8: rom av systemvegger', () => {
  const island = createVariant('A', { width: 8, depth: 6, type: 'island' });
  // A 3 × 2 room, its door in the front (drawn right to left from the right front corner)
  const v = addRoom(island, { x: 1, y: 1, w: 3, d: 2 }, { side: RECT_SIDE.front, product: DOOR })!;
  const id = v.rooms[0].id;
  const walls = (x: Variant) => x.walls.map((w) => [w.from, w.to]);
  const outline = (x: Variant) => rooms(x)[0].area.outline;

  it('is read from its walls and door, the walls ordinary walls', () => {
    expect(outline(v)).toEqual([
      [1, 1],
      [4, 1],
      [4, 3],
      [1, 3],
    ]);
    expect(walls(v)).toEqual([
      [
        [1, 1],
        [4, 1],
      ],
      [
        [4, 1],
        [4, 3],
      ],
      [
        [4, 3],
        [1, 3],
      ],
      [
        [1, 3],
        [1, 1],
      ],
    ]);
    expect(openingsOf(v)).toHaveLength(1);
  });
  it('a side moved: its wall moves whole, the walls ending on it grow, the door stays (R5)', () => {
    const n = moveRoomSides(v, RULES, id, [{ side: RECT_SIDE.right, k: 1 }])!;
    expect(outline(n)).toEqual([
      [1, 1],
      [5, 1],
      [5, 3],
      [1, 3],
    ]);
    expect(walls(n)).toEqual([
      [
        [1, 1],
        [5, 1],
      ],
      [
        [5, 1],
        [5, 3],
      ],
      [
        [5, 3],
        [1, 3],
      ],
      [
        [1, 3],
        [1, 1],
      ],
    ]);
    expect(n.doors.map((d) => [d.from, d.to])).toEqual(v.doors.map((d) => [d.from, d.to]));
  });
  it('in 250 (R7), never off the 250 grid, and its door goes along with its side', () => {
    const n = moveRoomSides(v, RULES, id, [{ side: RECT_SIDE.front, k: 0.25 }])!;
    expect(outline(n)).toEqual([
      [1, 1],
      [4, 1],
      [4, 3.25],
      [1, 3.25],
    ]);
    expect(n.doors[0].from[1]).toBe(3.25);
    expect(moveRoomSides(v, RULES, id, [{ side: RECT_SIDE.front, k: 0.1 }])).toBeNull();
  });
  it('moved, the furniture in it along (R4)', () => {
    const f: Variant = {
      ...v,
      objects: [
        { kind: 'furniture' as const, id: 'o1', product: 'x', x: 2, y: 2, rot: 0 },
        { kind: 'furniture' as const, id: 'o2', product: 'x', x: 6, y: 5, rot: 0 },
      ],
    };
    const n = moveRoom(f, RULES, id, 2, 1)!;
    expect(outline(n)).toEqual([
      [3, 2],
      [6, 2],
      [6, 4],
      [3, 4],
    ]);
    expect(n.objects.map((o) => [o.x, o.y])).toEqual([
      [4, 3],
      [6, 5],
    ]);
    expect(n.walls).toHaveLength(4);
  });
  it('a bakrom in the corner moved out draws the walls it needs, moved back they go (Bjørn 11.12.2026)', () => {
    const corner = createVariant('A', { width: 4, depth: 3, type: 'corner', cornerSide: 'right' });
    const b = addDefaultRoom(corner, DOOR)!;
    // Only the two walls the corner did not have
    expect(b.walls.filter((w) => !w.id.startsWith('side-'))).toHaveLength(2);
    const rid = b.rooms[0].id;
    const out = moveRoom(b, RULES, rid, 1, 1)!;
    expect(out.walls.filter((w) => !w.id.startsWith('side-'))).toHaveLength(4);
    expect(rooms(out)[0].area.outline).toEqual([
      [1, 1],
      [2, 1],
      [2, 2],
      [1, 2],
    ]);
    const back = moveRoom(out, RULES, rid, -1, -1)!;
    expect(back.walls.filter((w) => !w.id.startsWith('side-'))).toHaveLength(2);
    expect(rooms(back)[0].area.outline).toEqual([
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]);
  });
  it('a side another room has too stays for it, and the room moved draws its own (Bjørn 11.12.2026)', () => {
    // Two rooms side by side sharing the wall at x = 4
    const two = addRoom(v, { x: 4, y: 1, w: 2, d: 2 }, { side: RECT_SIDE.front, product: DOOR })!;
    expect(rooms(two)).toHaveLength(2);
    const n = moveRoom(two, RULES, id, -1, 0)!;
    expect(rooms(n)).toHaveLength(2);
    expect(rooms(n)[0].area.outline).toEqual([
      [0, 1],
      [3, 1],
      [3, 3],
      [0, 3],
    ]);
    expect(rooms(n)[1].area.outline).toEqual([
      [4, 1],
      [6, 1],
      [6, 3],
      [4, 3],
    ]);
    expect(n.walls.some((w) => w.from[0] === 4 && w.to[0] === 4)).toBe(true);
    expect(n.walls.some((w) => w.from[0] === 3 && w.to[0] === 3)).toBe(true);
  });
  it("a room with a textile door draws a textile wall where a stand wall was (its door's profile)", () => {
    const corner = createVariant('A', { width: 6, depth: 4, type: 'corner', cornerSide: 'right' });
    const walled: Variant = { ...corner, walls: [...corner.walls, { id: 'w1', from: [2, 0], to: [2, 2] }], textiles: [{ id: 'f', from: [2, 2], to: [0, 2] }] };
    const r = placeTextileDoor(walled, RULES, 'f', [1, 2]);
    if ('error' in r) throw new Error(r.error.kode);
    const made = closeRooms(walled, r.v)!.v;
    const off = moveRoomSides(made, RULES, made.rooms[0].id, [{ side: BACK, k: 1 }])!;
    const fresh = freeTextiles(off).filter((t) => !freeTextiles(made).some((o) => o.id === t.id));
    expect(fresh.map((t) => [t.from, t.to])).toEqual([
      [
        [0, 1],
        [2, 1],
      ],
    ]);
    expect(off.walls).toHaveLength(made.walls.length);
  });
});

describe('Byggeregel R4, X22: et rom av tekstilvegger flyttet hel (Bjørn 11.12.2026)', () => {
  const corner4x3 = () => createVariant('A', { width: 4, depth: 3, type: 'corner', cornerSide: 'right' });
  const corner = createVariant('A', { width: 6, depth: 4, type: 'corner', cornerSide: 'right' });
  const inCorner = (v: Variant) =>
    room({ ...v, textiles: [...v.textiles, { id: 'r', from: [2, 0], to: [2, 2] }, { id: 'fr', from: [2, 2], to: [0, 2] }] }, [1, 2]);

  it('along the stand wall and out of the corner: its door along, the side it leaves drawn as its own', () => {
    const v = inCorner(corner);
    const along = moveRoom(v, RULES, v.rooms[0].id, 1, 0)!;
    expect(outline(along)).toEqual([
      [1, 0],
      [3, 0],
      [3, 2],
      [1, 2],
    ]);
    expect(along.textileDoors!.map((d) => [d.from, d.to])).toEqual([
      [
        [2.25, 2],
        [1.25, 2],
      ],
    ]);
    expect(Object.values(runs(along))).toContainEqual([
      [1, 2],
      [1, 0],
    ]);
    const out = moveRoom(v, RULES, v.rooms[0].id, 1, 1)!;
    expect(outline(out)).toEqual([
      [1, 1],
      [3, 1],
      [3, 3],
      [1, 3],
    ]);
    expect(Object.values(runs(out))).toContainEqual([
      [1, 1],
      [3, 1],
    ]);
  });
  it('a frame on the stand wall is split where the room meets it, and whole again where it left', async () => {
    const { withOnWall, wallTextiles } = await import('./textile/mounts');
    const { editResult } = await import('../ui/editor/edits');
    const framed = editResult(withOnWall(corner, [{ id: 'm', wallId: 'side-back', from: 0, width: 6 }]), (x) => inCorner(x), undefined);
    const spans = (x: Variant) =>
      wallTextiles(x)
        .map((t) => [t.from, t.width])
        .sort((a, b) => a[0] - b[0]);
    expect(spans(framed)).toEqual([
      [0, 2],
      [2, 4],
    ]);
    const n = editResult(framed, (x) => moveRoom(x, RULES, x.rooms[0].id, 1, 0)!, undefined);
    expect(spans(n)).toEqual([
      [0, 1],
      [1, 2],
      [3, 3],
    ]);
  });
  it('its door moved onto a frame on the stand wall: the frame split there, a 194 for the door (Bjørn 11.12.2026)', async () => {
    const { wallTextiles } = await import('./textile/mounts');
    // Bjørn's sketch: a 1 × 1 bakrom in the corner, its door the whole right side, frames on both stand walls past it
    const v: Variant = {
      ...corner4x3(),
      rooms: [{ id: 'rom1', door: 'td1', side: -1 }],
      textiles: [
        { id: 't1', from: [0.04, 1.015], to: [0.04, 2.985] },
        { id: 't2', from: [1.015, 0.04], to: [3.985, 0.04] },
        { id: 'ft1', from: [0, 1], to: [1, 1], b: { fill: 'none' } },
      ],
      textileDoors: [{ id: 'td1', from: [1, 1], to: [1, 0], swing: 1, b: { fill: 'none' } }],
    };
    for (const dx of [1, 2]) {
      const n = moveRoom(v, RULES, 'rom1', dx, 0)!;
      expect(outline(n)).toEqual([
        [dx, 0],
        [dx + 1, 0],
        [dx + 1, 1],
        [dx, 1],
      ]);
      expect(
        wallTextiles(n)
          .filter((t) => t.wallId === 'side-back')
          .some((t) => Math.abs(t.from + t.width - (dx + 1)) < 0.05),
      ).toBe(true);
    }
  });
  it('slides along a long textile wall, its T moving with it; moved off, the long wall is one again', () => {
    const island = createVariant('A', { width: 10, depth: 8, type: 'island' });
    let v: Variant = {
      ...island,
      textiles: [
        { id: 'L', from: [0, 3], to: [8, 3] },
        { id: 'l', from: [2, 3], to: [2, 1] },
        { id: 'b', from: [2, 1], to: [4, 1] },
        { id: 'rr', from: [4, 1], to: [4, 3] },
      ],
    };
    v = teeAt(teeAt(v, [2, 3]), [4, 3]);
    const r = placeTextileDoor(v, RULES, 'b', [3, 1]);
    if ('error' in r) throw new Error(r.error.kode);
    v = closeRooms(v, r.v)!.v;
    const slid = moveRoom(v, RULES, v.rooms[0].id, 1, 0)!;
    expect(outline(slid)).toEqual([
      [3, 1],
      [5, 1],
      [5, 3],
      [3, 3],
    ]);
    expect(Object.values(runs(slid)).filter((x) => x[0][1] === 3 && x[1][1] === 3)).toEqual([
      [
        [0, 3],
        [3, 3],
      ],
      [
        [3, 3],
        [5, 3],
      ],
      [
        [5, 3],
        [8, 3],
      ],
    ]);
    const off = moveRoom(v, RULES, v.rooms[0].id, 0, -1)!;
    expect(outline(off)).toEqual([
      [2, 0],
      [4, 0],
      [4, 2],
      [2, 2],
    ]);
    expect(runs(off).L).toEqual([
      [0, 3],
      [8, 3],
    ]);
  });
});
