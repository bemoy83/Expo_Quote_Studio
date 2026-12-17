// Byggeregel D7 for a textile door (X21), from the shared door block: 1 m² free floor on the side it swings to.
import { describe, expect, it } from 'vitest';
import { RULES } from '../rules/rules';
import { canFlipTextileDoor, clearTextileSwing, doorFloors, settleSwings } from './doors';
import { placeTextileDoor, textileDoors } from './textile/door';
import { createVariant } from './variant';
import type { Point, Variant } from './types';

const base = createVariant('A', { width: 6, depth: 5, type: 'island' });
const run = (y: number): Variant => ({ ...base, textiles: [{ id: 'f1', from: [1, y], to: [5, y] }] });
const put = (v: Variant, aim: Point) => {
  const r = placeTextileDoor(v, RULES, 'f1', [2.5, v.textiles[0].from[1]], 'metre', aim);
  if ('error' in r) throw new Error(r.error.kode);
  return r;
};

describe('D7 for a textile door', () => {
  it('turns to the side with free floor, as a Flex door', () => {
    // 0,5 m from the stand's edge: the side toward the edge has no 1 m²
    const r = put(run(0.5), [2.8, 0.1]);
    expect(textileDoors(r.v)[0].door.swing).toBe(-1);
    expect(canFlipTextileDoor(r.v, r.door)).toBe(true);
    const clear = clearTextileSwing(r.v, r.door)!;
    expect(textileDoors(clear)[0].door.swing).toBe(1);
    expect(canFlipTextileDoor(clear, r.door)).toBe(false);
  });
  it('is refused where neither side has free floor', () => {
    const r = put(run(2), [2.8, 2.6]);
    // A textile wall across the opening, into the floor on both sides
    const shut: Variant = { ...r.v, textiles: [...r.v.textiles, { id: 'x', from: [2.5, 1.2], to: [2.5, 2.8] }] };
    expect(clearTextileSwing(shut, r.door)).toBeNull();
  });
  it('its free floor counts for other doors, and an edit that takes it turns it', () => {
    const r = put(run(2), [2.8, 2.6]);
    expect(doorFloors(r.v, () => true)).toHaveLength(1);
    const blocked: Variant = { ...r.v, textiles: [...r.v.textiles, { id: 'x', from: [2.5, 2.3], to: [2.5, 2.9] }] };
    expect(textileDoors(settleSwings(blocked, () => true))[0].door.swing).toBe(-1);
  });
});
