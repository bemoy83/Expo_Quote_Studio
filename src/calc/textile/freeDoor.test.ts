// Byggeregel X21/X23: a textile door standing on its own, its walls drawn to it later (Bjørn 6.12.2026: any order).
import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG } from '../../catalog/defaultCatalog';
import { createVariant } from '../../domain/variant';
import { adoptDoors, flipTextileHinge, placeTextileDoor, removeTextileDoor, textileDoorFloor, textileDoors } from '../../domain/textile/door';
import { addFreeTextile } from '../../domain/textile/free';
import { removeTextile } from '../../domain/textile/edit';
import { doorSide } from '../../domain/textile/door';
import type { Variant } from '../../domain/types';
import { RULES } from '../../rules/rules';
import { calc } from '../calc';

const run = (v: Variant) => calc(v, RULES, DEFAULT_CATALOG, { payer: 'utstiller', ral: '9010' });
const base = createVariant('A', { width: 6, depth: 5, type: 'island' });

function put(v: Variant, x: number, y: number, aim?: [number, number]) {
  const t = textileDoorFloor(v, { x, y })!;
  const r = placeTextileDoor(v, RULES, t.id, [x, y], 'metre', aim);
  if ('error' in r) throw new Error(r.error);
  return r;
}
function draw(v: Variant, a: [number, number], b: [number, number]) {
  const r = addFreeTextile(v, RULES, a, b);
  if ('error' in r) throw new Error(r.error);
  return adoptDoors(r.v);
}

describe('Byggeregel X21: tekstildør som står alene', () => {
  it('on open floor: the module on the grid line nearest the press, a 194 on a foot plate at each point', () => {
    const t = textileDoorFloor(base, { x: 2.4, y: 2.1 })!;
    expect(t.id).toBe('floor:2:2:h');
    expect(t.a).toEqual([2.02, 2]);
    expect(t.b).toEqual([2.98, 2]);
    // Nearer a line across: along it
    expect(textileDoorFloor(base, { x: 3.05, y: 2.4 })!.id).toBe('floor:3:2:v');
    const r = put(base, 2.4, 2.1);
    const [d] = textileDoors(r.v);
    expect(d.owner).toBeUndefined();
    expect(d.own).toEqual([[2, 2], [3, 2]]);
    const res = run(r.v);
    expect(res.production.doors).toHaveLength(1);
    expect(res.production.doors[0]).toMatchObject({ pos: 'TD1', top: 2540 });
    expect(res.production.textilePosts).toEqual([{ p: [2, 2], H: 2540 }, { p: [3, 2], H: 2540 }]);
    expect(res.bom.lines.find((l) => l.artnr === '873 074 22')).toMatchObject({ qty: 2 });
  });
  it('not off the stand, and not over a textile wall', () => {
    expect(textileDoorFloor(base, { x: 6.2, y: 2 })).toBeUndefined();
    const v: Variant = { ...base, textiles: [{ id: 'w', from: [2.5, 1], to: [2.5, 3] }] };
    expect(textileDoorFloor(v, { x: 2.4, y: 2.1 })).toBeUndefined();
  });
  it('a wall drawn to its point takes it over, the side and hinge where they were; the far one is its jamb too', () => {
    // Swing toward +y (left of from → to), hinge at x = 3
    const r = put(base, 2.5, 2, [2.9, 2.8]);
    const [d0] = textileDoors(r.v);
    expect(doorSide(d0)).toBe(1);
    expect(d0.door.hinge).toBe(-1);
    const v1 = draw(r.v, [3, 2], [5, 2]);
    expect(v1.freeDoors).toBeUndefined();
    const [d1] = textileDoors(v1);
    expect(d1.owner?.id).toBeDefined();
    // Same opening, same swing side and hinge end in the plan
    expect([d1.a, d1.b].sort()).toEqual([d0.a, d0.b].sort());
    const n = (x: Variant) => run(x).production.doors[0].pose.normal.map((k) => k + 0);
    expect(n(v1)).toEqual(n(r.v));
    expect(run(v1).production.doors[0].pose.hinge.a).toEqual(run(r.v).production.doors[0].pose.hinge.a);
    // Its other jamb a 194 of its own still; a wall at a right angle at (2, 2) is the jamb
    expect(d1.own).toEqual([[2, 2]]);
    const v2 = draw(v1, [2, 2], [2, 0.5]);
    const [d2] = textileDoors(v2);
    expect(d2.other).toBeDefined();
    expect(d2.own).toBeUndefined();
  });
  it('its wall taken away, the door stays on its own; flip and remove work on it', () => {
    const r = put(base, 2.5, 2);
    const v1 = draw(r.v, [3, 2], [5, 2]);
    const id = textileDoors(v1)[0].owner!.id;
    const v2 = adoptDoors(removeTextile(v1, id));
    expect(v2.textiles).toHaveLength(0);
    expect(v2.freeDoors).toHaveLength(1);
    const [d] = textileDoors(v2);
    expect([d.a, d.b].sort()).toEqual([[2.02, 2], [2.98, 2]]);
    expect(flipTextileHinge(v2, d.id).freeDoors?.[0].hinge).not.toBe(v2.freeDoors?.[0].hinge);
    expect(removeTextileDoor(v2, d.id).freeDoors).toBeUndefined();
  });
});
