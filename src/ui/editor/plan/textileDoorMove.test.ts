// Byggeregel X21 (Bjørn 6.12.2026): a textile door is moved with its grip, put where it is dragged as the pen puts it.
import { openingsOf } from '../../../domain/doorList';
import { describe, expect, it } from 'vitest';
import { RULES } from '../../../rules/rules';
import { doorSide, placeTextileDoor, textileDoorFloor, textileDoors } from '../../../domain/textile/door';
import { createVariant } from '../../../domain/variant';
import type { Variant } from '../../../domain/types';
import { dragGrip, gripsOf, gripWith } from './grips';
import { DOOR } from '../../../catalog/defaultCatalog';
import { setOpening } from '../../../domain/doors';
import { paintWalls } from '../../../domain/edit';
import { moduleKey } from '../../../domain/grid';

const base = createVariant('A', { width: 6, depth: 5, type: 'island' });
const placed = (v: Variant, id: string, q: [number, number], aim?: [number, number]) => {
  const r = placeTextileDoor(v, RULES, id, q, 'metre', aim);
  if ('error' in r) throw new Error(r.error.kode);
  return r;
};

describe('a textile door moved with its grip', () => {
  it('along its wall: the wall joins and splits again, the door keeps its side and hinge, and stays chosen', () => {
    const r = placed({ ...base, textiles: [{ id: 'f1', from: [0, 2], to: [6, 2] }] }, 'f1', [2.5, 2], [2.9, 2.6]);
    const [g] = gripsOf(r.v, { textileDoorId: r.door });
    expect(g).toMatchObject({ on: { type: 'door', door: 'textile' }, at: [2.5, 2] });
    const m = dragGrip(r.v, g.on, [2.5, 2], [3.6, 2.05], false)!;
    if ('error' in m) throw new Error(m.error);
    const [d] = textileDoors(m.v);
    expect([d.a, d.b]).toEqual([
      [3.02, 2],
      [3.98, 2],
    ]);
    expect(m.v.textiles.map((t) => [t.from, t.to])).toEqual([
      [
        [0, 2],
        [3, 2],
      ],
      [
        [4, 2],
        [6, 2],
      ],
    ]);
    const [d0] = textileDoors(r.v);
    expect(doorSide(d)).toBe(doorSide(d0));
    expect(d.door.hinge).toBe(d0.door.hinge);
    expect(m.select).toEqual({ textileDoorId: d.id });
    expect(m.pill.text).toMatch(/^flyttet 1.000$/);
  });
  it('a door on its own moves on the floor; into a wall it goes into the wall', () => {
    const t = textileDoorFloor(base, RULES, { x: 2.5, y: 2 })!;
    const r = placed(base, t.id, [2.5, 2]);
    const m = dragGrip(r.v, { type: 'door', door: 'textile', id: r.door }, [2.5, 2], [3.5, 3], false)!;
    if ('error' in m) throw new Error(m.error);
    expect(m.v.textileDoors?.map((f) => [f.from, f.to])).toEqual([
      [
        [3, 3],
        [4, 3],
      ],
    ]);
    const w: Variant = { ...r.v, textiles: [{ id: 'w', from: [0, 4], to: [6, 4] }] };
    const n = dragGrip(w, { type: 'door', door: 'textile', id: r.door }, [2.5, 2], [2.5, 4], false)!;
    if ('error' in n) throw new Error(n.error);
    expect(textileDoors(n.v)[0].jambs.map((j) => j.run.id)).toEqual(['w', n.v.textiles[1].id]);
    expect(n.v.textileDoors?.[0].id).toBe(r.door);
  });
  it('turns as a wall: alone round its middle, in a wall with the wall (Bjørn 6.12.2026)', () => {
    const t = textileDoorFloor(base, RULES, { x: 2.5, y: 2 })!;
    const r = placed(base, t.id, [2.5, 2]);
    const grips = gripsOf(r.v, { textileDoorId: r.door });
    const turn = grips.find((g) => g.on.type === 'turnDoor')!;
    expect(gripWith(turn.on, 'select', null)).toBe(true);
    // In Velg the door itself is dragged: no move grip
    expect(grips.filter((g) => gripWith(g.on, 'select', null)).map((g) => g.on.type)).toEqual(['turnDoor']);
    const m = dragGrip(r.v, turn.on, [3.25, 2.75], [2.0, 3.25], false)!;
    if ('error' in m) throw new Error(m.error);
    expect(m.v.textileDoors?.map((f) => [f.from, f.to])).toEqual([
      [
        [2.5, 1.5],
        [2.5, 2.5],
      ],
    ]);
    // A Flex door in a free inner wall: the wall's turn grip
    const w = setOpening(paintWalls(base, [1, 2], [4, 2]), moduleKey([2, 2], [3, 2]), DOOR);
    expect(gripsOf(w, { openingId: openingsOf(w)[0].id }).map((g) => g.on.type)).toEqual(['door', 'turn']);
  });
});

describe('a textile door moved keeps what is its own (Bjørn 16.12.2026)', () => {
  it('its height and its header’s own textile go with it', () => {
    const r = placed({ ...base, textiles: [{ id: 'f1', from: [0, 2], to: [6, 2] }] }, 'f1', [2.5, 2]);
    const own: Variant = { ...r.v, textileDoors: r.v.textileDoors!.map((d) => ({ ...d, height: 3.04, header: { a: { fill: 'white' as const } } })) };
    const [g] = gripsOf(own, { textileDoorId: r.door });
    const m = dragGrip(own, g.on, [2.5, 2], [3.6, 2.05], false)!;
    if ('error' in m) throw new Error(m.error);
    expect(m.v.textileDoors![0]).toMatchObject({ height: 3.04, header: { a: { fill: 'white' } } });
  });
});
