// Byggeregel V18: the height is chosen per wall, a room's sides too (a wall is a wall).
import { describe, expect, it } from 'vitest';
import { paintWalls } from './edit';
import { raiseFor, raiseUnder, setWallTop } from './raise';
import { RULES } from '../rules/rules';
import { DOOR } from '../catalog/defaultCatalog';
import type { Variant } from './types';
import { addTextile, updateTextile } from './textile/inFrame';
import { wallTextiles } from './textile/mounts';
import { addRoom, RECT_SIDE } from './rooms';
import { moveRoom, moveRoomSides } from './roomSides';
import { createVariant } from './variant';

const v = paintWalls(createVariant('A', { width: 6, depth: 6, type: 'island' }), [1, 2], [4, 2]);
const id = v.walls[0].id;

describe('V18 raising a wall', () => {
  it('stores the top, and back to standard without it', () => {
    const up = setWallTop(v, id, 3580, RULES);
    expect(up.walls[0].top).toBe(3580);
    expect('top' in setWallTop(up, id, undefined, RULES).walls[0]).toBe(false);
  });

  it('the same height again changes nothing', () => {
    const up = setWallTop(v, id, 3080, RULES);
    expect(setWallTop(up, id, 3080, RULES)).toBe(up);
  });

  // A room 3 × 2 on an island, its door in the front; its right side the wall at x = 4
  const room = () => addRoom(createVariant('B', { width: 6, depth: 6, type: 'island' }), { x: 1, y: 1, w: 3, d: 2 }, { side: RECT_SIDE.front, product: DOOR })!;
  const right = (v: Variant) => v.walls.find((w) => w.from[0] === w.to[0] && w.from[0] === 4)!;

  it('a wall round a room is raised like any other wall (R1)', () => {
    const v = room();
    const side = right(v);
    const up = setWallTop(v, side.id, 3580, RULES);
    expect(up.walls.find((w) => w.id === side.id)!.top).toBe(3580);
    expect(up.walls.filter((w) => w.id !== side.id).every((w) => !w.top)).toBe(true);
    const down = setWallTop(up, side.id, undefined, RULES);
    expect(down.walls.some((w) => w.top)).toBe(false);
  });

  it('a raised wall round a room stays raised when the room is moved or resized', () => {
    const up = setWallTop(room(), right(room()).id, 3080, RULES);
    const moved = moveRoom(up, RULES, up.rooms[0].id, 1, 0)!;
    expect(right(moved)).toBeUndefined();
    expect(moved.walls.find((w) => w.from[0] === w.to[0] && w.from[0] === 5)!.top).toBe(3080);
    const wider = moveRoomSides(up, RULES, up.rooms[0].id, [{ side: RECT_SIDE.back, k: -1 }])!;
    expect(right(wider).top).toBe(3080);
  });
});

describe('X15 offering to raise the wall under a tall textile', () => {
  const tall = (h: number) => {
    const r = addTextile(createVariant('C', { width: 6, depth: 3, type: 'row' }), RULES, 'side-back', 1, 1)!;
    return { v: updateTextile(r.v, RULES, r.id, { height: h }), id: r.id };
  };

  it('the top of the lowest raise that takes the frame in', () => {
    const { v, id } = tall(3.04);
    expect(raiseFor(v, RULES, id)).toBe(3080);
    expect(raiseFor(tall(3.2).v, RULES, id)).toBe(3580);
    // Inside the wall: nothing to offer
    expect(raiseFor(tall(2.54).v, RULES, id)).toBeNull();
    // The tallest textile (X14, 5040) stands 10 over the highest raise (5030), which it gets
    expect(raiseFor(tall(RULES.textile.maxHeight).v, RULES, id)).toBe(5030);
  });

  it('raises the wall and keeps the frame as it was', () => {
    const { v, id } = tall(3.54);
    const up = raiseUnder(v, RULES, id);
    expect(up.walls.find((w) => w.id === 'side-back')!.top).toBe(3580);
    expect(wallTextiles(up)[0].height).toBe(3.54);
    expect(raiseFor(up, RULES, id)).toBeNull();
  });
});
