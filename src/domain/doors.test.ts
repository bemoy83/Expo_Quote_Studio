// Checks Byggeregler D1, D4 og D6 (docs/byggeregler.md).
import { openingsOf } from './doorList';
import { leafRal } from './plateDecor';
import { describe, expect, it } from 'vitest';
import { CURTAIN, DEFAULT_CATALOG, DOOR } from '../catalog/defaultCatalog';
import { calc } from '../calc/calc';
import { RULES, wallHeight } from '../rules/rules';
import { r2 } from '../calc/referenceStands';
import {
  doorHinge,
  doorLevels,
  doorWindows,
  doorSpots,
  doorSwing,
  flipHinge,
  moveOpening,
  openingRoom,
  paintAllCurtains,
  placeOpening,
  removeOpening,
  setDoorRal,
  setOpening,
  setOpeningProduct,
} from './doors';
import { inSwingArea } from './doorPose';
import { paintWalls } from './edit';
import { replaceWalls } from './replaceWalls';
import { moduleKey } from './grid';
import { addRoom, closeRooms, RECT_SIDE } from './rooms';
import { moveRoom, moveRoomSides } from './roomSides';
import type { Variant } from './types';
import { createVariant } from './variant';
import { builtModules } from './walls';
import { STANDARD } from '../calc/grunnlag';

const row = (w = 6, d = 4) => createVariant('A', { width: w, depth: d, type: 'row' });
const doorKey = (v: Variant) => builtModules(v).find((m) => m.opening)!.key;

describe('moving a door', () => {
  it('moves along its wall and around the corner of its room, never into a stand wall', () => {
    const v = r2();
    const id = openingsOf(v)[0].id;
    // R2: 2 × 2 room in the back left corner, door in its front at x 1–2
    const along = moveOpening(v, id, moduleKey([0, 2], [1, 2]));
    expect(doorKey(along)).toBe(moduleKey([0, 2], [1, 2]));
    const corner = moveOpening(v, id, moduleKey([2, 0], [2, 1]));
    expect(doorKey(corner)).toBe(moduleKey([2, 0], [2, 1]));
    // The back of the room is the stand wall
    expect(moveOpening(v, id, moduleKey([0, 0], [1, 0]))).toBe(v);
  });
  it('keeps its swing out of the room on another side of the same room', () => {
    const v = r2();
    const o = openingsOf(v)[0];
    const moved = moveOpening(v, o.id, moduleKey([2, 0], [2, 1]));
    const m = openingsOf(moved)[0];
    const w = moved.walls.find((x) => x.id === m.wallId)!;
    // The right side runs top → bottom: out of the room (+x) is the right normal, swing −1
    expect(doorSwing(moved.stand, w, m)).toBe(-1);
  });
  it('does not land on another door', () => {
    let v = r2();
    v = setOpening(v, moduleKey([2, 0], [2, 1]), DOOR);
    expect(openingsOf(v)).toHaveLength(2);
    expect(moveOpening(v, openingsOf(v)[0].id, moduleKey([2, 0], [2, 1]))).toBe(v);
  });
});

describe('mini plan targets', () => {
  it('a room door can go to every own module of the room, not the stand walls', () => {
    const v = r2();
    const spots = doorSpots(v, openingsOf(v)[0].id);
    // R2's room: front 2 + right 2 own modules; back and left are stand walls
    expect(spots).toHaveLength(4);
    expect(spots.filter((s) => s.current)).toHaveLength(1);
    // Each target lies out of the room
    for (const s of spots) expect(s.out[0] + s.out[1]).toBe(1);
  });
  it('a door in an inner wall stays on that wall', () => {
    let v = paintWalls(row(), [1, 2], [4, 2]);
    v = setOpening(v, moduleKey([2, 2], [3, 2]), DOOR);
    expect(doorSpots(v, openingsOf(v)[0].id)).toHaveLength(3);
  });
});

describe('door settings', () => {
  it('hinge flips and survives a wall rewritten the other way', () => {
    let v = paintWalls(row(), [1, 2], [4, 2]);
    v = setOpening(v, moduleKey([2, 2], [3, 2]), DOOR);
    const id = openingsOf(v)[0].id;
    v = flipHinge(v, id);
    const w = v.walls.find((x) => x.id === openingsOf(v)[0].wallId)!;
    expect(doorHinge(w, openingsOf(v)[0]).a).toEqual([3, 2]);
    const rev = replaceWalls(
      v,
      v.walls.map((x) => (x.id === w.id ? { ...x, from: x.to, to: x.from } : x)),
    );
    const w2 = rev.walls.find((x) => x.id === openingsOf(rev)[0].wallId)!;
    expect(doorHinge(w2, openingsOf(rev)[0]).a).toEqual([3, 2]);
    expect(openingsOf(flipHinge(v, id))[0].hinge).toBeUndefined();
  });
  it('colour follows the stand until chosen, and the stand colour clears it', () => {
    const v = r2();
    const id = openingsOf(v)[0].id;
    const red = setDoorRal(v, id, '3020');
    expect(leafRal(red, openingsOf(red)[0].id)).toBe('3020');
    expect(setDoorRal(red, id, v.defaultPlate).decor).toBeUndefined();
  });
  it('the calc has a door line per leaf colour', () => {
    let v = r2();
    v = setOpening(v, moduleKey([2, 0], [2, 1]), DOOR);
    v = setDoorRal(v, openingsOf(v)[1].id, '9005');
    const doors = calc(v, STANDARD)
      .groups.flatMap((g) => g.lines)
      .filter((l) => l.artnr === DOOR);
    expect(doors.map((l) => [l.qty, l.meta]).sort()).toEqual([
      [1, 'RAL 9005'],
      [1, `RAL ${v.defaultPlate}`],
    ]);
  });
  it('door ↔ curtain and back to wall', () => {
    const v = r2();
    const id = openingsOf(v)[0].id;
    expect(setOpeningProduct(v, id, '6131').doors[0].product).toBe('6131');
    expect(removeOpening(v, id).doors).toHaveLength(0);
  });
});

describe('a room moved or resized takes its door along (R4, R5)', () => {
  it('a door would land in a stand wall: the room does not go there (V6)', () => {
    // Door in the back of a 2 × 2 room 1 m in front of the back stand wall
    const v = addRoom(row(), { x: 2, y: 1, w: 2, d: 2 }, { side: RECT_SIDE.back, product: DOOR })!;
    expect(moveRoom(v, RULES, 'rom1', 0, -1)).toBeNull();
    expect(moveRoomSides(v, RULES, 'rom1', [{ side: RECT_SIDE.back, k: -1 }])).toBeNull();
    // Moved the other way the door goes along with its side
    const down = moveRoom(v, RULES, 'rom1', 0, 1)!;
    expect(builtModules(down).find((x) => x.opening)!.a[1]).toBe(2);
  });
  it('a room in the corner moved out draws its own walls where the stand walls were', () => {
    const moved = moveRoom(r2(), RULES, 'bk', 0, 1)!;
    expect(moved).not.toBeNull();
    expect(moved.walls.some((w) => !w.id.startsWith('side-') && w.from[1] === 1 && w.to[1] === 1)).toBe(true);
  });
});

describe('placing a door with the pointer (press shows, release stores)', () => {
  const inner = () => paintWalls(row(), [3, 1], [3, 3]);
  const a: [number, number] = [3, 1];
  const b: [number, number] = [3, 2];
  const door = (v: Variant) => {
    const o = openingsOf(v)[0];
    return { o, w: v.walls.find((w) => w.id === o.wallId)! };
  };

  it('a plain click keeps the defaults, as setOpening', () => {
    const v = inner();
    expect(placeOpening(v, a, b, DOOR, true, { x: 3.05, y: 1.5 })).toEqual(setOpening(v, moduleKey(a, b), DOOR));
  });

  it('swings to the side of the wall the pointer is on and hangs on the end it is nearest', () => {
    const v = inner();
    // The wall runs down (+y): its left normal points to −x
    const left = door(placeOpening(v, a, b, DOOR, true, { x: 2.5, y: 1.3 }));
    expect(doorSwing(v.stand, left.w, left.o)).toBe(1);
    expect(left.o.hinge).toBeUndefined();
    const right = door(placeOpening(v, a, b, DOOR, true, { x: 3.5, y: 1.8 }));
    expect(doorSwing(v.stand, right.w, right.o)).toBe(-1);
    expect(right.o.swing).toBe(-1);
    expect(right.o.hinge).toBe(-1);
    expect(doorHinge(right.w, right.o).a).toEqual([3, 2]);
  });

  it("the door pen's colour goes on the leaf, also over a door already there; a curtain its fabric", () => {
    const v = inner();
    const red = placeOpening(v, a, b, DOOR, true, null, { ral: '3020' });
    expect(leafRal(red, openingsOf(red)[0].id)).toBe('3020');
    expect(leafRal(placeOpening(red, a, b, DOOR, true, null, { ral: '7012' }), openingsOf(red)[0].id)).toBe('7012');
    expect(placeOpening(v, a, b, DOOR, true, null, { ral: v.defaultPlate }).decor).toBeUndefined();
    const blue = placeOpening(v, a, b, CURTAIN, false, null, { ral: '3020', fabric: 'bla' });
    expect([blue.decor, openingsOf(blue)[0].fabric]).toEqual([undefined, 'bla']);
  });

  it('the bucket with a curtain in hand gives every curtain its fabric, not doors', () => {
    const v = placeOpening(placeOpening(inner(), a, b, DOOR, true, null), [3, 2], [3, 3], CURTAIN, false, null);
    const y = paintAllCurtains(v, 'gra', (p) => p === CURTAIN);
    expect(openingsOf(y).map((o) => [o.product, o.fabric])).toEqual([
      [DOOR, undefined],
      [CURTAIN, 'gra'],
    ]);
  });

  it('on the stand edge always swings into the stand, the pointer only picks the hinge', () => {
    const v = row();
    const e: [[number, number], [number, number]] = [
      [2, 4],
      [3, 4],
    ];
    const outside = door(placeOpening(v, e[0], e[1], DOOR, true, { x: 2.8, y: 4.5 }));
    const inside = door(placeOpening(v, e[0], e[1], DOOR, true, { x: 2.8, y: 3.5 }));
    const into = doorSwing(v.stand, inside.w, inside.o);
    expect(doorSwing(v.stand, outside.w, outside.o)).toBe(into);
    expect(doorHinge(inside.w, inside.o).a[0]).toBe(3);
  });

  it('leaves a curtain as setOpening places it', () => {
    const v = inner();
    const curtain = DEFAULT_CATALOG.products.find((p) => p.opening === 'curtain')!.id;
    expect(placeOpening(v, a, b, curtain, false, { x: 3.5, y: 1.8 })).toEqual(setOpening(v, moduleKey(a, b), curtain));
  });

  it('the swing area is the module length and the leaf width to each side', () => {
    expect(inSwingArea(a, b, { x: 3.9, y: 1.5 }, 0.95)).toBe(true);
    expect(inSwingArea(a, b, { x: 4.3, y: 1.5 }, 0.95)).toBe(false);
    expect(inSwingArea(a, b, { x: 3, y: 2.2 }, 0.95)).toBe(false);
  });
});

describe('doorLevels (Byggeregel D2)', () => {
  it('leaf 20 mm over the post end (on its 50 mm foot), 2000 high, header 10 mm above it, 460 up to the wall top', () => {
    const lv = doorLevels(RULES);
    expect(lv.leaf).toBeCloseTo(0.07);
    expect(lv.top).toBeCloseTo(2.07);
    expect(lv.header).toBeCloseTo(2.08);
    expect(wallHeight() - lv.header).toBeCloseTo(0.46);
  });
});

describe('doorWindows (Byggeregler D2, D5)', () => {
  it('print shows through the header between 91 and 92 (960 × 390) and the leaf inside its 292 frame (790 × 1840)', () => {
    const { header, leaf, frame } = doorWindows(RULES);
    expect(frame).toBeCloseTo(0.08);
    expect(header.w).toBeCloseTo(0.96);
    expect(header.y1 - header.y0).toBeCloseTo(0.39);
    expect(leaf.w).toBeCloseTo(0.79);
    expect(leaf.y1 - leaf.y0).toBeCloseTo(1.84);
    expect(leaf.y0).toBeCloseTo(0.15);
  });
});

describe('a door taken away (Bjørn 6.12.2026: as the textile door)', () => {
  const walls = (v: Variant) => v.walls.filter((w) => !w.id.startsWith('side')).map((w) => [w.from, w.to]);
  const put = (v: Variant, a: [number, number], b: [number, number]) => placeOpening(v, a, b, DOOR, true, null);
  const idOf = (v: Variant) => openingsOf(v)[0].id;

  it('in the middle of a wall: the wall closes', () => {
    const v = put(paintWalls(row(), [1, 2], [4, 2]), [2, 2], [3, 2]);
    expect(walls(removeOpening(v, idOf(v)))).toEqual([
      [
        [1, 2],
        [4, 2],
      ],
    ]);
  });
  it('at a free end of its wall: it leaves nothing, the wall ends where the door began', () => {
    const v = put(paintWalls(row(), [1, 2], [4, 2]), [3, 2], [4, 2]);
    expect(walls(removeOpening(v, idOf(v)))).toEqual([
      [
        [1, 2],
        [3, 2],
      ],
    ]);
  });
  it('at an end where another wall meets it (a corner): the wall closes', () => {
    const v = put(paintWalls(paintWalls(row(), [1, 2], [4, 2]), [4, 2], [4, 3]), [3, 2], [4, 2]);
    expect(walls(removeOpening(v, idOf(v)))).toEqual([
      [
        [1, 2],
        [4, 2],
      ],
      [
        [4, 2],
        [4, 3],
      ],
    ]);
  });
  it('standing on its own: nothing is left', () => {
    const v = put(row(), [2, 2], [3, 2]);
    expect(walls(v)).toEqual([
      [
        [2, 2],
        [3, 2],
      ],
    ]);
    expect(walls(removeOpening(v, idOf(v)))).toEqual([]);
  });
});

describe('the room a door belongs to is read where it stands', () => {
  it('a door in a module a drawn wall shares with a room side belongs to the room', () => {
    let v = paintWalls(row(), [3, 0], [3, 3]);
    v = addRoom(v, { x: 1, y: 0, w: 2, d: 2 })!;
    const walled = v;
    v = placeOpening(v, [3, 0], [3, 1], DOOR, true, null);
    v = closeRooms(walled, v)!.v;
    const o = openingsOf(v)[0];
    expect(openingRoom(v, o)?.room.id).toBe(v.rooms[0].id);
  });
});
