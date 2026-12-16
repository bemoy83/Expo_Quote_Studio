// Byggeregler S9, S10 (Bjørn 27.11.2026): ceiling wires on raised walls, by the foot plates' rule, instead of plates.
import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG } from '../catalog/defaultCatalog';
import { paintWalls } from '../domain/edit';
import { addRoom } from '../domain/rooms';
import type { Variant } from '../domain/types';
import { createVariant } from '../domain/variant';
import { bom } from '../foga/engine';
import { bomSizes } from '../foga/fromVariant';
import { RECIPES } from '../foga/recipes';
import { RULES } from '../rules/rules';
import { calc } from './calc';

const EXHIBITOR = { payer: 'utstiller', ral: '9010' } as const;
const raise = (v: Variant, ids: string[], len: number): Variant => ({ ...v, walls: v.walls.map((w) => (ids.includes(w.id) ? { ...w, top: 2540 + len } : w)) });
const run = (v: Variant) => calc(v, RULES, DEFAULT_CATALOG, EXHIBITOR);
const wireLine = (v: Variant) => run(v).groups.flatMap((g) => g.lines).find((l) => l.artnr === '4300');

// An island without takdrager, an inner wall of 3 m
const island = paintWalls(createVariant('A', { width: 6, depth: 6, type: 'island' }), [1, 2], [4, 2]);
const wall = island.walls[0].id;
// A corner stand 4 × 3 with its takdrager: back wall 4 m, left wall 3 m, meeting in the corner
const corner = createVariant('A', { width: 4, depth: 3, type: 'corner' });
const back = corner.walls.find((w) => w.from[1] === 0 && w.to[1] === 0)!.id;
const left = corner.walls.find((w) => w.from[0] === 0 && w.to[0] === 0)!.id;

describe('S9 where the wires go', () => {
  it('without takdrager every raised wall gets them, by the foot plates’ rule, and no plates', () => {
    const plain = run(island);
    expect(plain.foga.wallFeet).toBe(2);
    const up = run(raise(island, [wall], 540));
    expect(wireLine(raise(island, [wall], 540))).toMatchObject({ qty: 2, price: 1570, payer: 'utstiller' });
    expect(up.foga.wallFeet ?? 0).toBe(0);
  });

  it('with takdrager only a wall over 3 m, 3080 counting as 3 m', () => {
    expect(wireLine(raise(corner, [back], 540))).toBeUndefined();
    // Over 3 m the corner with the left wall holds it, raised or not (Bjørn 16.12.2026): a wire where the foot plate
    // rule puts a plate, at the free end
    expect(wireLine(raise(corner, [back], 1040))!.qty).toBe(1);
  });

  it('a loose inner wall stands on foot plates: wires anyway, also on a stand with takdrager', () => {
    const inner = paintWalls(corner, [1, 1], [2, 1]);
    const id = inner.walls.find((w) => w.from[1] === 1 && w.to[1] === 1)!.id;
    const res = run(raise(inner, [id], 540));
    expect(res.beams.segments.length).toBeGreaterThan(0);
    expect(wireLine(raise(inner, [id], 540))!.qty).toBe(2);
    // The back wall, where the takdrager end, still needs none at 3080
    expect(wireLine(raise(inner, [back], 540))).toBeUndefined();
  });

  it('a wall held at the top without foot plates holds 3080: a room side in a T, the back wall of a row stand', () => {
    // A 2 × 2 room in the back left corner: its free right side is held by the T against the back wall and the corner
    const room = addRoom(corner, { x: 0, y: 0, w: 2, d: 2 }, undefined, 'r')!;
    const right = room.walls.find((w) => w.from[0] === 2 && w.to[0] === 2)!.id;
    const up = (len: number) => raise(room, [right], len);
    expect(wireLine(up(540))).toBeUndefined();
    // Over 3 m too: held by the T and the corner, raised or not (Bjørn 16.12.2026), it needs no plate, so no wire
    expect(wireLine(up(1040))).toBeUndefined();
    // A row stand: the takdrager hold the side walls, the side walls hold the back wall in the corners
    const row = createVariant('A', { width: 6, depth: 4, type: 'row' });
    const rowBack = row.walls.find((w) => w.from[1] === 0 && w.to[1] === 0)!.id;
    expect(wireLine(raise(row, [rowBack], 540))).toBeUndefined();
  });

  it('a wall standing on foot plates gets wires however low the raise', () => {
    // A 4 m inner wall in a T against the left stand wall, its free end on a foot plate (S3, S4)
    const tee = paintWalls(createVariant('A', { width: 5, depth: 3, type: 'corner' }), [0, 1], [4, 1]);
    const id = tee.walls.find((w) => w.from[1] === 1 && w.to[1] === 1)!.id;
    expect(run(tee).foga.wallFeet).toBe(1);
    expect(wireLine(raise(tee, [id], 540))!.qty).toBeGreaterThan(0);
    expect(run(raise(tee, [id], 540)).foga.wallFeet ?? 0).toBe(0);
  });

  it('every corner holds, raised or not (Bjørn 16.12.2026, as textile, X14); takdrager never do over 3 m', () => {
    // Back and left raised over 3 m: the corner holds each, a wire at each free end
    expect(wireLine(raise(corner, [back, left], 1040))!.qty).toBe(2);
    expect(run(raise(corner, [back, left], 1040)).foga.wires).toBe(2);
  });
});

describe('S10 what is picked', () => {
  it('the V and an eyebolt M5 with its 503 for each wire', () => {
    const b = bom(run(raise(island, [wall], 540)).foga, RECIPES, bomSizes(RULES));
    expect(b.lines.find((l) => l.name === 'Vaieroppheng, V til taket')!.qty).toBe(2);
    expect(b.lines.find((l) => l.name === 'Øyebolt M5 med 503')).toMatchObject({ qty: 2, detail: expect.stringContaining('876 503 95') });
  });
});
