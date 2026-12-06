// Checks Byggeregel R3 (docs/byggeregler.md).
import { openingsOf } from './doorList';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG, DOOR } from '../catalog/defaultCatalog';
import { calc } from '../calc/calc';
import { RULES } from '../rules/rules';
import { addTextile } from './textile/inFrame';
import { moveWall, paintWalls } from './edit';
import { enclosures, newlyClosedRooms, wallsToRoom } from './enclosures';
import { moduleKey } from './grid';
import { bounds, rectOutline } from './outline';
import { dissolveRoom, moveRoom, RECT_SIDE, roomOpenings } from './rooms';
import { roomWallId } from './roomKeys';
import type { Point, Variant } from './types';
import { createVariant } from './variant';
import { builtModules, defaultSwing } from './walls';
import { drawOpening, setOpening } from './doors';
import { freeTextiles, wallTextiles } from './textile/mounts';
import { addFreeTextile } from './textile/free';

const row = (w = 6, d = 4) => createVariant('A', { width: w, depth: d, type: 'row' });
const kf = (v: Variant) => calc(v, RULES, DEFAULT_CATALOG).keyFigures;
const walls = (v: Variant, ...runs: [Point, Point][]) => runs.reduce((x, [a, b]) => paintWalls(x, a, b), v);
/** Draw a run of points as walls. */
const path = (v: Variant, ...pts: Point[]) => pts.slice(1).reduce((x, p, i) => paintWalls(x, pts[i], p), v);
const door = (v: Variant, a: Point, b: Point) => setOpening(v, moduleKey(a, b), DOOR);
const sq = rectOutline({ x: 0, y: 0, w: 2, d: 2 });
/** 3 m along the back wall, 1 m deep, and 2 m deep for its first 2 m. */
const ell: Point[] = [[0, 0], [3, 0], [3, 1], [2, 1], [2, 2], [0, 2]];

describe('enclosures', () => {
  it('an open stand has no closed area', () => {
    expect(enclosures(row())).toEqual([]);
  });
  it('walls closing a corner of the stand make a closed rectangle', () => {
    const v = path(row(), [2, 0], [2, 2], [0, 2]);
    const [e] = enclosures(v);
    expect(e.outline).toEqual(sq);
  });
  it('a door still closes the area; a missing module does not', () => {
    const v = path(row(), [2, 0], [2, 2], [0, 2]);
    expect(enclosures(door(v, [0, 2], [1, 2]))).toHaveLength(1);
    const gap = walls(row(), [[2, 0], [2, 2]], [[1, 2], [0, 2]]);
    expect(enclosures(gap)).toEqual([]);
  });
  it('an L-shaped area gets its six-cornered outline', () => {
    const v = path(row(), [3, 0], [3, 1], [2, 1], [2, 2], [0, 2]);
    const [e] = enclosures(v);
    expect(e.cells).toHaveLength(5 * 16);
    expect(e.outline).toEqual(ell);
  });
  it('an area round another area has a hole and no outline', () => {
    // A 4 × 3 box with a 1 × 1 box inside it
    const box = path(path(row(6, 4), [0, 3], [4, 3], [4, 0]), [1, 1], [2, 1], [2, 2], [1, 2], [1, 1]);
    const areas = enclosures(box);
    expect(areas.map((e) => e.cells.length / 16).sort((a, b) => a - b)).toEqual([1, 11]);
    expect(areas.find((e) => e.cells.length === 11 * 16)!.outline).toBeNull();
  });
  it('a stand closed all round is not an area of its own', () => {
    const v = paintWalls(row(), [0, 4], [6, 4]);
    expect(enclosures(v)).toEqual([]);
  });
});

describe('newlyClosedRooms', () => {
  const corner = () => path(row(), [2, 0], [2, 2], [0, 2]);
  it('the wall that closes an area with a door makes it a room candidate', () => {
    const open = door(walls(row(), [[2, 0], [2, 2]], [[2, 2], [1, 2]]), [1, 2], [2, 2]);
    const closed = paintWalls(open, [1, 2], [0, 2]);
    expect(newlyClosedRooms(open, closed)).toEqual([sq]);
  });
  it('the door that comes last also makes it a candidate', () => {
    const v = corner();
    expect(newlyClosedRooms(v, door(v, [0, 2], [1, 2]))).toEqual([sq]);
  });
  it('a door drawn on the open fourth side closes the area itself', () => {
    const v = path(row(), [2, 0], [2, 2], [1, 2]);
    expect(newlyClosedRooms(v, drawOpening(v, [0, 2], [1, 2], DOOR))).toEqual([sq]);
  });
  it('no door, no room; an L with a door is a room too', () => {
    expect(newlyClosedRooms(row(), corner())).toEqual([]);
    const l = path(row(), [3, 0], [3, 1], [2, 1], [2, 2], [0, 2]);
    expect(newlyClosedRooms(l, door(l, [0, 2], [1, 2]))).toEqual([ell]);
  });
  it('a room turned into plain walls stays plain walls', () => {
    const v = wallsToRoom(door(corner(), [0, 2], [1, 2]), sq)!;
    const plain = dissolveRoom(v, v.rooms[0].id);
    expect(newlyClosedRooms(v, plain)).toEqual([]);
  });
  // A drag stores its steps without history; on release App compares the sketch with the one the drag began on
  const idAt = (v: Variant, a: Point) => v.walls.find((w) => w.from[0] === a[0] && w.from[1] === a[1])!.id;
  it('a wall dragged into the gap closes the area, as if it were drawn there', () => {
    const v = paintWalls(door(paintWalls(row(), [0, 2], [2, 2]), [0, 2], [1, 2]), [3, 0], [3, 2]);
    expect(newlyClosedRooms(v, v)).toEqual([]);
    expect(newlyClosedRooms(v, moveWall(v, idAt(v, [3, 0]), -1))).toEqual([sq]);
  });
  it('a wall with the door dragged up to the others closes it too, also off the metre lines', () => {
    const v = paintWalls(door(paintWalls(row(), [0, 3], [2, 3]), [0, 3], [1, 3]), [2, 0], [2, 2]);
    expect(newlyClosedRooms(v, moveWall(v, idAt(v, [0, 3]), -1))).toEqual([sq]);
    const half = paintWalls(v, [2, 2], [2, 2.5]);
    expect(newlyClosedRooms(half, moveWall(half, idAt(half, [0, 3]), -0.5))).toEqual([rectOutline({ x: 0, y: 0, w: 2, d: 2.5 })]);
  });
  it('a drag that opens an area and closes it again leaves it as it was', () => {
    const room = wallsToRoom(door(corner(), [0, 2], [1, 2]), sq)!;
    const plain = dissolveRoom(room, room.rooms[0].id);
    const id = idAt(plain, [2, 0]);
    const away = moveWall(plain, id, 1);
    expect(newlyClosedRooms(plain, moveWall(away, id, -1))).toEqual([]);
  });
});

describe('wallsToRoom', () => {
  const closed = () => door(path(row(), [2, 0], [2, 2], [0, 2]), [0, 2], [1, 2]);
  it('the drawn walls become the room; calc is unchanged', () => {
    const v = closed();
    const r = wallsToRoom(v, sq)!;
    expect(r.rooms).toHaveLength(1);
    expect(r.rooms[0]).toMatchObject({ outline: sq, label: 'Rom' });
    expect(r.walls.filter((w) => !w.room).map((w) => w.id)).toEqual(v.walls.filter((w) => w.id.startsWith('side-')).map((w) => w.id));
    expect(kf(r).modules).toBe(kf(v).modules);
    expect(kf(r).wallLm).toBe(kf(v).wallLm);
  });
  it('the door keeps its place and swing, now on the room side', () => {
    const v = closed();
    const before = builtModules(v).find((m) => m.opening)!;
    const r = wallsToRoom(v, sq)!;
    const after = builtModules(r).find((m) => m.opening)!;
    expect(after.key).toBe(before.key);
    expect(after.wallId).toBe(roomWallId(r.rooms[0].id, RECT_SIDE.front));
    // Same world side: the door swings the way it did on the drawn wall
    const swingNormal = (x: Variant) => {
      const o = openingsOf(x)[0];
      const w = x.walls.find((y) => y.id === o.wallId)!;
      const s = o.swing ?? defaultSwing(x.stand, w);
      return [-Math.sign(w.to[1] - w.from[1]) * s, Math.sign(w.to[0] - w.from[0]) * s].map((n) => n + 0);
    };
    expect(swingNormal(r)).toEqual(swingNormal(v));
  });
  it('a wall running past the corner keeps its outer part', () => {
    const v = door(walls(row(), [[2, 0], [2, 3]], [[0, 2], [2, 2]]), [0, 2], [1, 2]);
    const r = wallsToRoom(v, sq)!;
    const rest = r.walls.filter((w) => !w.room && !w.id.startsWith('side-'));
    expect(rest).toHaveLength(1);
    expect([rest[0].from, rest[0].to]).toEqual([[2, 2], [2, 3]]);
  });
  it('the room moves with its door and the furniture inside', () => {
    const r = wallsToRoom(closed(), sq)!;
    const moved = moveRoom(r, r.rooms[0].id, 2, 0);
    expect(bounds(moved.rooms[0].outline).x).toBe(2);
    expect(builtModules(moved).find((m) => m.opening)!.key).toBe(moduleKey([2, 2], [3, 2]));
  });
  it('a textile on a room side follows the room', () => {
    const v = closed();
    const t = addTextile(v, RULES, 'w1', 1, 1)!.v;
    const r = wallsToRoom(t, sq)!;
    expect(wallTextiles(r)).toHaveLength(1);
    expect(wallTextiles(r)[0].wallId).toBe(roomWallId(r.rooms[0].id, RECT_SIDE.right));
  });
  it('a free-standing textile wall stays when the walls round it become a room (R3)', () => {
    const free = (a: Point, b: Point) => {
      const r = addFreeTextile(closed(), RULES, a, b);
      if (!('v' in r)) throw new Error(r.error);
      return r.v;
    };
    const out = free([4, 3], [5, 3]);
    const r = wallsToRoom(out, sq)!;
    expect(freeTextiles(r)).toEqual(freeTextiles(out));
    const inside = free([0.5, 1], [1.5, 1]);
    expect(freeTextiles(wallsToRoom(inside, sq)!)).toEqual(freeTextiles(inside));
  });
  it('a door can not go in the stand wall, so that closes no room', () => {
    const v = path(row(), [2, 0], [2, 2], [0, 2]);
    expect(newlyClosedRooms(v, door(v, [0, 0], [1, 0]))).toEqual([]);
  });
  it('the door in a room side counts as the room\u2019s door', () => {
    const r = wallsToRoom(closed(), sq)!;
    expect(roomOpenings(r, r.rooms[0])).toHaveLength(1);
  });
  it('the room takes the drawn walls’ colour', () => {
    const v = door(path(row(), [2, 0], [2, 2], [0, 2]), [0, 2], [1, 2]);
    const red = { ...v, walls: v.walls.map((w) => (w.id.startsWith('w') ? { ...w, plate: '3020' } : w)) };
    expect(wallsToRoom(red, sq)!.rooms[0].plate).toBe('3020');
  });
});

describe('L-shaped frihåndsrom', () => {
  const lShape = () => door(path(row(), [3, 0], [3, 1], [2, 1], [2, 2], [0, 2]), [0, 2], [1, 2]);
  it('walls drawn round an L with a door become a six-sided room; calc and door are unchanged', () => {
    const v = lShape();
    const before = builtModules(v).find((m) => m.opening)!;
    const [outline] = newlyClosedRooms(path(row(), [3, 0], [3, 1], [2, 1], [2, 2], [0, 2]), v);
    const r = wallsToRoom(v, outline)!;
    expect(r.rooms[0].outline).toEqual(ell);
    expect(r.walls.filter((w) => w.room)).toHaveLength(6);
    expect(builtModules(r).find((m) => m.opening)!.key).toBe(before.key);
    expect(kf(r).modules).toBe(kf(v).modules);
    // Right 1, step 1 + 1, front 2, less the door
    expect(kf(r).roomWallLm).toBe(4);
  });
  it('an area with a hole never becomes a room', () => {
    const box = path(path(row(6, 4), [0, 3], [4, 3], [4, 0]), [1, 1], [2, 1], [2, 2], [1, 2], [1, 1]);
    const withDoor = door(box, [4, 1], [4, 2]);
    expect(newlyClosedRooms(box, withDoor)).toEqual([]);
  });
});
