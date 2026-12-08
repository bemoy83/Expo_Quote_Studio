// Byggeregel X21 (Bjørn 8.12.2026): a textile wall drawn off a frame on a stand wall. The frame on the system wall is
// not a jamb yet (ikke-bygget), so the door pen refuses the corner instead of turning the wall back on itself or
// standing its own 194 in that frame, and never lays a door along the frame.
import { describe, expect, it } from 'vitest';
import { RULES } from '../../rules/rules';
import { createVariant } from '../variant';
import { drawTextile } from './brush';
import { placeTextileDoor, textileDoorEnd, textileDoorFloor } from './door';
import type { Variant } from '../types';

/** 4 × 3 corner stand: a frame on the left stand wall from the front to 1 m, and a textile wall `arm` m to the right. */
function lShape(arm: number): Variant {
  const v = createVariant('A', { width: 4, depth: 3, type: 'corner' });
  const r1 = drawTextile(v, RULES, [0, 3], [0, 1], { x: 0.05, y: 3 }, 'metre');
  if ('error' in r1) throw new Error(r1.error);
  const r2 = drawTextile(r1.v, RULES, [0, 1], [arm, 1], { x: 0, y: 1 }, 'metre');
  if ('error' in r2) throw new Error(r2.error);
  return r2.v;
}

describe('a textile door in the corner of a frame on a stand wall', () => {
  it('is refused in a 1 m arm, never turning the arm back on itself', () => {
    const v = lShape(1);
    const arm = v.textiles.find((t) => t.id === 'ft1')!;
    expect(placeTextileDoor(v, RULES, 'ft1', [0.5, 1])).toEqual({ error: 'Dør med karm i en tekstilramme på systemvegg er ikke bygget ennå' });
    expect(arm.to[0]).toBeGreaterThan(arm.from[0]);
  });
  it('is refused at the corner of a longer arm, no own 194 in the frame', () => {
    expect(placeTextileDoor(lShape(3), RULES, 'ft1', [0.5, 1])).toHaveProperty('error');
  });
  it('still stands in the middle of a longer arm', () => {
    expect(placeTextileDoor(lShape(3), RULES, 'ft1', [1.8, 1])).not.toHaveProperty('error');
  });
  it('is never laid out from the corner along the frame', () => {
    const v = lShape(1);
    expect(textileDoorEnd(v, { x: 0.05, y: 1.5 })?.id).toBeUndefined();
    expect(textileDoorEnd(v, { x: 1.5, y: 1 })?.id).toBe('end:ft1:to:0');
  });
  it('is not put on open floor through the frame', () => {
    expect(textileDoorFloor(lShape(1), { x: 0.5, y: 2 })).toBeUndefined();
  });
});
