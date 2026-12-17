// Byggeregel X21/X23: a textile door standing on its own, its walls drawn to it later (Bjørn 6.12.2026: any order).
import { describe, expect, it } from 'vitest';
import { createVariant } from '../../domain/variant';
import { flipTextileHinge, placeTextileDoor, removeTextileDoor, textileDoorFloor, textileDoors } from '../../domain/textile/door';
import { addFreeTextile } from '../../domain/textile/free';
import { removeTextile } from '../../domain/textile/edit';
import { doorSide } from '../../domain/textile/door';
import type { Variant } from '../../domain/types';
import { RULES } from '../../rules/rules';
import { calc } from '../calc';
import { STANDARD } from '../grunnlag';

const run = (v: Variant) => calc(v, STANDARD, { payer: 'utstiller', ral: '9010' });
const base = createVariant('A', { width: 6, depth: 5, type: 'island' });

function put(v: Variant, x: number, y: number, aim?: [number, number]) {
  const t = textileDoorFloor(v, RULES, { x, y })!;
  const r = placeTextileDoor(v, RULES, t.id, [x, y], 'metre', aim);
  if ('error' in r) throw new Error(r.error.kode);
  return r;
}
function draw(v: Variant, a: [number, number], b: [number, number]) {
  const r = addFreeTextile(v, RULES, a, b);
  if ('error' in r) throw new Error(r.error.kode);
  return r.v;
}

describe('Byggeregel X21: tekstildør som står alene', () => {
  it('on open floor: the module on the grid line nearest the press, a 194 on a foot plate at each point', () => {
    const t = textileDoorFloor(base, RULES, { x: 2.4, y: 2.1 })!;
    expect(t.id).toBe('floor:2:2:h');
    expect(t.a).toEqual([2.02, 2]);
    expect(t.b).toEqual([2.98, 2]);
    // Nearer a line across: along it
    expect(textileDoorFloor(base, RULES, { x: 3.05, y: 2.4 })!.id).toBe('floor:3:2:v');
    const r = put(base, 2.4, 2.1);
    const [d] = textileDoors(r.v);
    expect(d.jambs).toEqual([]);
    expect(d.own).toEqual([
      [2, 2],
      [3, 2],
    ]);
    const res = run(r.v);
    expect(res.production.doors).toHaveLength(1);
    expect(res.production.doors[0]).toMatchObject({ pos: 'TD1', top: 2540 });
    expect(res.production.textilePosts).toEqual([
      { p: [2, 2], H: 2540 },
      { p: [3, 2], H: 2540 },
    ]);
    expect(res.bom.lines.find((l) => l.artnr === '873 074 22')).toMatchObject({ qty: 2 });
  });
  it('not off the stand, and not over a textile wall', () => {
    expect(textileDoorFloor(base, RULES, { x: 6.2, y: 2 })).toBeUndefined();
    const v: Variant = { ...base, textiles: [{ id: 'w', from: [2.5, 1], to: [2.5, 3] }] };
    expect(textileDoorFloor(v, RULES, { x: 2.4, y: 2.1 })).toBeUndefined();
  });
  it('a wall drawn to its point is its jamb from then on; the door stays a section of its own, as it was', () => {
    // Swing toward +y (left of from → to), hinge at x = 3
    const r = put(base, 2.5, 2, [2.9, 2.8]);
    const [d0] = textileDoors(r.v);
    expect(doorSide(d0)).toBe(1);
    expect(d0.door.hinge).toBe(-1);
    const v1 = draw(r.v, [3, 2], [5, 2]);
    const [d1] = textileDoors(v1);
    expect(d1.door).toEqual(d0.door);
    expect(d1.jambs.map((j) => [j.run.id, j.corner])).toEqual([[v1.textiles[0].id, false]]);
    // Its other jamb a 194 of its own still; a wall at a right angle at (2, 2) is the jamb
    expect(d1.own).toEqual([[2, 2]]);
    const v2 = draw(v1, [2, 2], [2, 0.5]);
    const [d2] = textileDoors(v2);
    expect(d2.jambs).toHaveLength(2);
    expect(d2.own).toEqual([]);
    const n = (x: Variant) => run(x).production.doors[0].pose.normal.map((k) => k + 0);
    expect(n(v2)).toEqual(n(r.v));
  });
  it('its wall taken away, the door stays on its own; flip and remove work on it', () => {
    const r = put(base, 2.5, 2);
    const v1 = draw(r.v, [3, 2], [5, 2]);
    const id = textileDoors(v1)[0].jambs[0].run.id;
    const v2 = removeTextile(v1, id);
    expect(v2.textiles).toHaveLength(0);
    expect(v2.textileDoors).toHaveLength(1);
    const [d] = textileDoors(v2);
    expect([d.a, d.b].sort()).toEqual([
      [2.02, 2],
      [2.98, 2],
    ]);
    expect(flipTextileHinge(v2, d.id).textileDoors?.[0].hinge).not.toBe(v2.textileDoors?.[0].hinge);
    expect(removeTextileDoor(v2, d.id).textileDoors).toBeUndefined();
  });
});
