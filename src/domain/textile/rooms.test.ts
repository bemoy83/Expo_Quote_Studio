import { describe, expect, it } from 'vitest';
import { createVariant } from '../variant';
import { placeTextileDoor } from './door';
import { closeTextileRooms, nameTextileRoom, removeTextileRoom, textileAreas, textileRoomAt, textileRooms } from './rooms';
import type { FreeTextile, Variant } from '../types';
import { RULES } from '../../rules/rules';
import { moveTextileGroup } from '../joints';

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
  if ('error' in r) throw new Error(r.error);
  return r.v;
};

describe('Byggeregel X22: rom av tekstilvegger', () => {
  it('textile walls round an area are only walls until a door is in one', () => {
    expect(textileAreas(box(1, 1, 2, 2))).toEqual([]);
    const v = door(box(1, 1, 2, 2), 'fr', [2, 3]);
    const [a] = textileAreas(v);
    expect(a.outline).toEqual([[1, 1], [3, 1], [3, 3], [1, 3]]);
    expect(a.doors).toHaveLength(1);
    expect(a.walls).toBe(false);
  });
  it('the door made last closes it into a room, its textile turned in set to none, and the name is Lager', () => {
    const before = box(1, 1, 2, 2);
    const after = door(before, 'fr', [2, 3]);
    const made = closeTextileRooms(before, after)!;
    expect(made.made).toHaveLength(1);
    const [r] = textileRooms(made.v);
    expect(r.area.outline).toEqual([[1, 1], [3, 1], [3, 3], [1, 3]]);
    // Inside: the face turned toward the middle of the room on every wall, the outside stays printed
    for (const x of made.v.textiles as FreeTextile[]) {
      const inFace = r.area.runs.find((y) => y.id === x.id)!.face;
      expect(x[inFace]?.fill).toBe('none');
      expect(x[inFace === 'a' ? 'b' : 'a']?.fill).toBeUndefined();
    }
    // The door, a section of its own, too: its face toward the room
    const [d] = made.v.textileDoors!;
    expect(d[r.room.side === 1 ? 'a' : 'b']?.fill).toBe('none');
    expect(d[r.room.side === 1 ? 'b' : 'a']?.fill).not.toBe('none');
    // Once: the same edit again makes no new room
    expect(closeTextileRooms(made.v, made.v)).toBeNull();
    expect(textileRoomAt(made.v, 2, 2)?.room.id).toBe(r.room.id);
    expect(textileRoomAt(made.v, 5, 5)).toBeUndefined();
    const named = nameTextileRoom(made.v, r.room.id, 'Møterom');
    expect(named.textileRooms?.[0].label).toBe('Møterom');
    const gone = removeTextileRoom(made.v, r.room.id);
    expect(gone.textiles).toEqual([]);
    expect(gone.textileRooms).toBeUndefined();
  });
  it('a 1 × 1 lager with the door on its whole front, and one against the stand walls', () => {
    const lager = door(box(1, 1, 1, 1), 'fr', [1.5, 2]);
    expect(textileAreas(lager).map((a) => a.outline)).toEqual([[[1, 1], [2, 1], [2, 2], [1, 2]]]);
    const corner = createVariant('A', { width: 6, depth: 4, type: 'corner', cornerSide: 'right' });
    // In the back-left corner of a corner stand: two textile walls, the door in the front one
    const v: Variant = {
      ...corner,
      textiles: [
        { id: 'r', from: [2, 0], to: [2, 2] },
        { id: 'f', from: [2, 2], to: [0, 2] },
      ],
    };
    const d = door(v, 'f', [1, 2]);
    const [a] = textileAreas(d);
    expect(a.walls).toBe(true);
    expect(a.outline).toEqual([[0, 0], [2, 0], [2, 2], [0, 2]]);
  });
  it('a drag of one of its walls moves the room with what stands in it', () => {
    const before = box(1, 1, 2, 2);
    const made = closeTextileRooms(before, door(before, 'fr', [2, 3]))!.v;
    const v: Variant = { ...made, objects: [{ id: 'o1', product: 'x', x: 2, y: 2, rot: 0 }, { id: 'o2', product: 'x', x: 6, y: 6, rot: 0 }] };
    const moved = moveTextileGroup(v, RULES, 'bk', 1, 0)!;
    expect(moved.objects.map((o) => [o.x, o.y])).toEqual([[3, 2], [6, 6]]);
    expect(textileRooms(moved)[0].area.outline[0]).toEqual([2, 1]);
  });
});
