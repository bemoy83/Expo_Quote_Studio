import { describe, expect, it } from 'vitest';
import { paintWalls } from '../../domain/edit';
import type { Variant } from '../../domain/types';
import { createVariant } from '../../domain/variant';
import { dragRoom, dragWall, roomDrag, type WallDrag } from './drag';
import { moveRoom } from '../../domain/roomSides';
import { rooms } from '../../domain/areas';
import { RULES } from '../../rules/rules';

describe('dragging an inner wall', () => {
  // Island 6 × 4, a free-standing wall (1,2)–(3,2)
  const v0 = paintWalls(createVariant('A', { width: 6, depth: 4, type: 'island' }), [1, 2], [3, 2]);
  const id = v0.walls[v0.walls.length - 1].id;
  const run = (...qs: [number, number][]) => {
    const d: WallDrag = { id, p0: { x: 2, y: 2 }, v0, delta: '0,0', horizontal: true };
    let v: Variant = v0;
    for (const [x, y] of qs)
      dragWall(
        d,
        { x, y },
        (fn) => (v = fn(v)),
        () => {},
      );
    return v.walls.find((w) => w.id === id)!;
  };
  it('stops at the stand edge however far the pointer goes, and stays there', () => {
    expect(run([3, 2], [4, 2], [9, 2])).toMatchObject({ from: [4, 2], to: [6, 2] });
    expect(run([-5, 2])).toMatchObject({ from: [0, 2], to: [2, 2] });
    expect(run([9, 9])).toMatchObject({ from: [4, 4], to: [6, 4] });
  });
  it('with Shift or Fin it moves in 250 (Byggeregel V7, V9), both ways while it stands free', () => {
    const d: WallDrag = { id, p0: { x: 2, y: 2 }, v0, delta: '0,0', horizontal: true, fine: true };
    let v: Variant = v0;
    dragWall(
      d,
      { x: 2.3, y: 2.6 },
      (fn) => (v = fn(v)),
      () => {},
    );
    expect(v.walls.find((w) => w.id === id)).toMatchObject({ from: [1.25, 2.5], to: [3.25, 2.5] });
  });
});

describe('dragging a room', () => {
  // Island 4 × 3, textile walls along the back and the left, a 1 × 1 room in the corner on textile door td1
  const island = createVariant('A', { width: 4, depth: 3, type: 'island' });
  const base: Variant = {
    ...island,
    textiles: [
      { id: 'tl', from: [0, 0], to: [1, 0] },
      { id: 'top', from: [1, 0], to: [4, 0] },
      { id: 'l1', from: [0, 0], to: [0, 1] },
      { id: 'l2', from: [0, 1], to: [0, 3] },
      { id: 'bot', from: [0, 1], to: [1, 1] },
    ],
    textileDoors: [{ id: 'td1', from: [1, 0], to: [1, 1] }],
  };
  const corner = [1, -1].map((side): Variant => ({ ...base, rooms: [{ id: 'r1', door: 'td1', side: side as 1 | -1 }] })).find((v) => rooms(v).length)!;
  it('moved off the metres with Fin, it lands on them again without: up against the back wall (Bjørn 13.12.2026)', () => {
    const off = moveRoom(corner, RULES, 'r1', 1, 0.25)!;
    expect(rooms(off)[0].area.outline[0]).toEqual([1, 0.25]);
    let v = off;
    dragRoom(
      roomDrag('r1', { x: 1.5, y: 0.75 }, off),
      { x: 1.5, y: 0.45 },
      (fn) => (v = fn(v)),
      () => {},
    );
    expect(rooms(v)[0].area.outline).toEqual([
      [1, 0],
      [2, 0],
      [2, 1],
      [1, 1],
    ]);
  });
});
