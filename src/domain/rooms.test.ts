// Byggeregler R1, R2, R3, R4, R6, X22: a room is read from walls and a door, of either profile (Bjørn 11.12.2026:
// «messe-LEGO»).
import { describe, expect, it } from 'vitest';
import { createVariant } from './variant';
import { placeTextileDoor } from './textile/door';
import { addDefaultRoom, addRoom, closeRooms, nameRoom, RECT_SIDE, removeRoom, roomName } from './rooms';
import { roomAreas, roomAt, roomProfile, rooms } from './areas';
import { builtModules } from './walls';
import { openingsOf } from './doorList';
import { moveTextileGroup } from './joints';
import { DOOR } from '../catalog/defaultCatalog';
import type { FreeTextile, Variant } from './types';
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
const door = (v: Variant, id: string, q: [number, number]) => {
  const r = placeTextileDoor(v, RULES, id, q);
  if ('error' in r) throw new Error(r.error.kode);
  return r.v;
};

describe('Byggeregel R1, X22: rom av tekstilvegger', () => {
  it('textile walls round an area are only walls until a door is in one', () => {
    expect(roomAreas(box(1, 1, 2, 2))).toEqual([]);
    const v = door(box(1, 1, 2, 2), 'fr', [2, 3]);
    const [a] = roomAreas(v);
    expect(a.outline).toEqual([
      [1, 1],
      [3, 1],
      [3, 3],
      [1, 3],
    ]);
    expect(a.doors).toHaveLength(1);
    expect(a.doors[0].profile).toBe('textile');
    expect(a.walls).toEqual([]);
  });
  it('the door made last closes it into a room, its textile turned in set to none, and the name is Bakrom', () => {
    const before = box(1, 1, 2, 2);
    const made = closeRooms(before, door(before, 'fr', [2, 3]))!;
    expect(made.made).toHaveLength(1);
    const [r] = rooms(made.v);
    expect(roomName(r.room)).toBe('Bakrom');
    expect(roomProfile(r)).toBe('textile');
    for (const x of made.v.textiles as FreeTextile[]) {
      const inFace = r.area.runs.find((y) => y.id === x.id)!.face;
      expect(x[inFace]?.fill).toBe('none');
      expect(x[inFace === 'a' ? 'b' : 'a']?.fill).toBeUndefined();
    }
    const [d] = made.v.textileDoors!;
    expect(d[r.room.side === 1 ? 'a' : 'b']?.fill).toBe('none');
    expect(closeRooms(made.v, made.v)).toBeNull();
    expect(roomAt(made.v, 2, 2)?.room.id).toBe(r.room.id);
    expect(roomAt(made.v, 5, 5)).toBeUndefined();
    expect(nameRoom(made.v, r.room.id, 'Møterom').rooms[0].label).toBe('Møterom');
    // Bakrom is the default: not stored
    expect(nameRoom(made.v, r.room.id, 'Bakrom').rooms[0].label).toBeUndefined();
    const gone = removeRoom(made.v, r.room.id);
    expect(gone.textiles).toEqual([]);
    expect(gone.rooms).toEqual([]);
  });
  it('a 1 × 1 lager against the stand walls has them on its rim', () => {
    const corner = createVariant('A', { width: 6, depth: 4, type: 'corner', cornerSide: 'right' });
    const v: Variant = {
      ...corner,
      textiles: [
        { id: 'r', from: [2, 0], to: [2, 2] },
        { id: 'f', from: [2, 2], to: [0, 2] },
      ],
    };
    const [a] = roomAreas(door(v, 'f', [1, 2]));
    expect(a.walls.every((w) => w.stand)).toBe(true);
    expect(a.walls.length).toBeGreaterThan(0);
    expect(a.outline).toEqual([
      [0, 0],
      [2, 0],
      [2, 2],
      [0, 2],
    ]);
  });
  it('a drag of one of its walls moves the room with what stands in it', () => {
    const before = box(1, 1, 2, 2);
    const made = closeRooms(before, door(before, 'fr', [2, 3]))!.v;
    const v: Variant = {
      ...made,
      objects: [
        { kind: 'furniture' as const, id: 'o1', product: 'x', x: 2, y: 2, rot: 0 },
        { kind: 'furniture' as const, id: 'o2', product: 'x', x: 6, y: 6, rot: 0 },
      ],
    };
    const moved = moveTextileGroup(v, RULES, 'bk', 1, 0)!;
    expect(moved.objects.map((o) => [o.x, o.y])).toEqual([
      [3, 2],
      [6, 6],
    ]);
    expect(rooms(moved)[0].area.outline[0]).toEqual([2, 1]);
  });
});

describe('Byggeregel R1–R4: rom av systemvegger', () => {
  const island = createVariant('A', { width: 8, depth: 6, type: 'island' });
  it('closed walls without a door are only walls (R1, Bjørn 11.12.2026)', () => {
    const v = addRoom(island, { x: 1, y: 1, w: 3, d: 2 })!;
    expect(v.walls).toHaveLength(4);
    expect(v.rooms).toEqual([]);
    expect(rooms(v)).toEqual([]);
  });
  it('a Flex door put in closes them into a room, swinging out of it, named Bakrom', () => {
    const walled = addRoom(island, { x: 1, y: 1, w: 3, d: 2 })!;
    const withDoor: Variant = { ...walled, doors: [{ id: 'o1', from: [4, 3], to: [3, 3], product: DOOR }] };
    const made = closeRooms(walled, withDoor)!;
    const [r] = rooms(made.v);
    expect(r.area.outline).toEqual([
      [1, 1],
      [4, 1],
      [4, 3],
      [1, 3],
    ]);
    expect(roomProfile(r)).toBe('flex');
    expect(roomName(r.room)).toBe('Bakrom');
    // Out of the room: the room lies on side r.room.side of the door, the leaf on the other
    expect(made.v.doors[0].swing).toBe(r.room.side === 1 ? -1 : 1);
  });
  it('the Bakrom button draws only the walls a corner does not have (Bjørn 11.12.2026)', () => {
    const corner = createVariant('A', { width: 4, depth: 3, type: 'corner', cornerSide: 'right' });
    const v = addDefaultRoom(corner, DOOR)!;
    expect(v.walls.filter((w) => !w.id.startsWith('side-'))).toHaveLength(2);
    expect(openingsOf(v)).toHaveLength(1);
    expect(rooms(v)[0].area.outline).toEqual([
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]);
  });
  it('Delete takes the walls only the room has and its door; a shared wall and the stand walls stay (R4)', () => {
    const a = addRoom(island, { x: 1, y: 1, w: 3, d: 2 }, { side: RECT_SIDE.front, product: DOOR })!;
    const two = addRoom(a, { x: 4, y: 1, w: 2, d: 2 }, { side: RECT_SIDE.front, product: DOOR })!;
    const gone = removeRoom(two, two.rooms[0].id);
    expect(gone.rooms.map((r) => r.id)).toEqual([two.rooms[1].id]);
    expect(gone.doors).toHaveLength(1);
    expect(rooms(gone)[0].area.outline).toEqual([
      [4, 1],
      [6, 1],
      [6, 3],
      [4, 3],
    ]);
    expect(gone.walls.some((w) => w.from[0] === 1 || w.to[0] === 1)).toBe(false);
    const corner = createVariant('A', { width: 4, depth: 3, type: 'corner', cornerSide: 'right' });
    const b = addDefaultRoom(corner, DOOR)!;
    expect(removeRoom(b, b.rooms[0].id).walls).toEqual(corner.walls);
  });
});

describe('Byggeregel R6: vegg langs en vegg', () => {
  it('a wall along another with other module lines builds only the stretch missing', () => {
    const island = createVariant('A', { width: 8, depth: 6, type: 'island' });
    const v: Variant = {
      ...island,
      walls: [
        { id: 'w1', from: [0, 1], to: [2, 1] },
        { id: 'w2', from: [1.5, 1], to: [3.5, 1] },
      ],
    };
    const of = (id: string) => builtModules(v).filter((m) => m.wallId === id);
    expect(of('w1').reduce((s, m) => s + Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]), 0)).toBeCloseTo(2);
    expect(of('w2').reduce((s, m) => s + Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]), 0)).toBeCloseTo(1.5);
  });
  it('a closed area that is the whole stand is no room (R2)', () => {
    const row = createVariant('A', { width: 3, depth: 3, type: 'row' });
    const v: Variant = {
      ...row,
      walls: [...row.walls, { id: 'w1', from: [0, 3], to: [3, 3] }],
      doors: [{ id: 'o1', from: [1, 3], to: [2, 3], product: DOOR }],
    };
    expect(roomAreas(v)).toEqual([]);
  });
});
