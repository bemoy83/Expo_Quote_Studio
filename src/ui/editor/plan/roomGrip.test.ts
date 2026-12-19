// Byggeregler R5, R8, X22: a chosen room has the same grips whatever its walls (Bjørn 11.12.2026), through one grip engine.
import { describe, expect, it } from 'vitest';
import { createVariant } from '../../../domain/variant';
import { placeTextileDoor } from '../../../domain/textile/door';
import { addRoom, closeRooms, RECT_SIDE } from '../../../domain/rooms';
import { rooms } from '../../../domain/areas';
import { DOOR } from '../../../catalog/defaultCatalog';
import type { Variant } from '../../../domain/types';
import { current } from '../../grunnlag';
import { mm } from './dims';
import { dragGrip, gripsOf, gripWith, keptFor } from './grips';

function lager(): { v: Variant; id: string } {
  const b: Variant = {
    ...createVariant('A', { width: 10, depth: 8, type: 'island' }),
    textiles: [
      { id: 'bk', from: [1, 1], to: [4, 1] },
      { id: 'rt', from: [4, 1], to: [4, 3] },
      { id: 'fr', from: [4, 3], to: [1, 3] },
      { id: 'lt', from: [1, 3], to: [1, 1] },
    ],
  };
  const r = placeTextileDoor(b, current().rules, 'fr', [2.5, 3]);
  if ('error' in r) throw new Error(r.error.kode);
  const v = closeRooms(b, r.v)!.v;
  return { v, id: v.rooms[0].id };
}

describe('grips on a room of textile walls (R8, X22)', () => {
  it('one on each side and each box corner, and a move grip shown with the textile pen', () => {
    const { v, id } = lager();
    const gs = gripsOf(v, { roomId: id });
    expect(gs.filter((g) => g.kind === 'side').map((g) => g.at)).toEqual([
      [2.5, 1],
      [4, 2],
      [2.5, 3],
      [1, 2],
    ]);
    expect(gs.filter((g) => g.kind === 'corner')).toHaveLength(4);
    const move = gs.find((g) => g.kind === 'move')!;
    expect(move.on).toEqual({ type: 'move', what: 'room', id });
    expect(gripWith(gs[0].on, 'select', null)).toBe(true);
    expect(gripWith(gs[0].on, 'brush', { kind: 'textile' })).toBe(true);
    // The wall pen too: a room is the same whatever its walls
    expect(gripWith(gs[0].on, 'brush', { kind: 'wall' } as never)).toBe(true);
    expect(gripWith(move.on, 'brush', { kind: 'textile' })).toBe(true);
    expect(keptFor({ roomId: id }, { kind: 'textile' }, v)).toEqual({ roomId: id });
  });
  it('a side dragged: whole metres, 250 with Fin, 10 mm with Fri; still chosen', () => {
    const { v, id } = lager();
    const on = gripsOf(v, { roomId: id }).find((g) => g.kind === 'side' && g.at[0] === 4)!.on;
    const whole = dragGrip(v, on, [4, 2], [5.3, 2.4], false)!;
    if (!('v' in whole)) throw new Error(whole.error);
    expect(rooms(whole.v)[0].area.outline[1]).toEqual([5, 1]);
    expect(whole.pill.text).toBe(`${mm(4)} × ${mm(2)}`);
    expect(whole.select).toEqual({ roomId: id });
    const fin = dragGrip(v, on, [4, 2], [4.3, 2], true)!;
    if (!('v' in fin)) throw new Error(fin.error);
    expect(rooms(fin.v)[0].area.outline[1]).toEqual([4.25, 1]);
    const fri = dragGrip(v, on, [4, 2], [4.123, 2], false, true)!;
    if (!('v' in fri)) throw new Error(fri.error);
    expect(rooms(fri.v)[0].area.outline[1]).toEqual([4.12, 1]);
    // In: what the room gives up is hatched
    const smaller = dragGrip(v, on, [4, 2], [3.5, 2], true)!;
    if (!('v' in smaller)) throw new Error(smaller.error);
    expect(smaller.erased).toEqual([{ x0: 3.5, y0: 1, x1: 4, y1: 3 }]);
  });
  it('stops where the room still fits, else says why', () => {
    const { v, id } = lager();
    const on = gripsOf(v, { roomId: id }).find((g) => g.kind === 'side' && g.at[0] === 1)!.on;
    const out = dragGrip(v, on, [1, 2], [-3, 2], false)!;
    if (!('v' in out)) throw new Error(out.error);
    expect(rooms(out.v)[0].area.outline[0]).toEqual([0, 1]);
  });
});

describe('grips on a room of system walls (R8)', () => {
  const flex = () => {
    const v = addRoom(createVariant('A', { width: 10, depth: 8, type: 'island' }), { x: 1, y: 1, w: 3, d: 2 }, { side: RECT_SIDE.front, product: DOOR })!;
    return { v, id: v.rooms[0].id };
  };
  it('the same grips, with the wall pen; Fri is not a step for system walls', () => {
    const { v, id } = flex();
    const gs = gripsOf(v, { roomId: id });
    expect(gs.filter((g) => g.kind === 'side').map((g) => g.at)).toEqual([
      [2.5, 1],
      [4, 2],
      [2.5, 3],
      [1, 2],
    ]);
    expect(gripWith(gs[0].on, 'brush', { kind: 'wall' } as never)).toBe(true);
    const on = gs.find((g) => g.kind === 'side' && g.at[0] === 4)!.on;
    const fin = dragGrip(v, on, [4, 2], [4.3, 2], true)!;
    if (!('v' in fin)) throw new Error(fin.error);
    expect(rooms(fin.v)[0].area.outline[1]).toEqual([4.25, 1]);
    const fri = dragGrip(v, on, [4, 2], [4.123, 2], false, true)!;
    if (!('v' in fri)) throw new Error(fri.error);
    expect(rooms(fri.v)[0].area.outline[1]).toEqual([4, 1]);
  });
});
