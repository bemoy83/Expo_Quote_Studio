// Byggeregel X21 (Bjørn 8.12.2026): a textile wall drawn off a frame on a stand wall. The frame on the system wall is
// not a jamb yet (ikke-bygget), so the door pen refuses the corner instead of turning the wall back on itself or
// standing its own 194 in that frame, and never lays a door along the frame.
import { describe, expect, it } from 'vitest';
import { RULES } from '../../rules/rules';
import { createVariant } from '../variant';
import { drawTextile } from './brush';
import { placeTextileDoor, textileDoorEnd, textileDoorFloor, textileDoors } from './door';
import { textileAreas } from './rooms';
import { cornerJamb } from './posts';
import { nodeEnds } from './mounts';
import { settle } from '../../ui/edits';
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

describe('a lager in the corner: door from the arm\'s end to its own 194 against the back wall (Bjørn 8.12.2026)', () => {
  /** The L above with a frame on the back stand wall from 1 m to the right, as in Bjørn's sketch. */
  function lager(): Variant {
    const r = drawTextile(lShape(1), RULES, [1, 0], [4, 0], { x: 1, y: 0.05 }, 'metre');
    if ('error' in r) throw new Error(r.error);
    return r.v;
  }
  it('the pen finds the door out from the arm\'s end toward the back wall', () => {
    expect(textileDoorEnd(lager(), { x: 1, y: 0.5 })?.id).toBe('end:ft1:to:-1');
  });
  it('the arm steps 25 mm out so the 194 stands with its face against the wall: the lager is 1040 deep', () => {
    const r = placeTextileDoor(lager(), RULES, 'end:ft1:to:-1', [1, 0.5]);
    if ('error' in r) throw new Error(r.error);
    const byId = Object.fromEntries(r.v.textiles.map((t) => [t.id, [t.from, t.to]]));
    // Drawn from the left wall's line, where it stays
    expect(byId.ft1).toEqual([[0, 1.04], [1, 1.04]]);
    // The frame on the left stand wall follows the corner: its span from the arm, joined there on a 194
    expect(nodeEnds(r.v).get('t1')).toEqual({ from: [0.04, 1.04], to: [0.04, 3] });
    expect(nodeEnds(r.v).get('ft1')!.from).toEqual([0.04, 1.04]);
    const d = textileDoors(r.v)[0];
    expect(d.own).toEqual([[1, 0.04]]);
    expect([d.a, d.b]).toEqual([[1, 1.02], [1, 0.06]]);
  });
  it('the frame on the back wall ends at the 194\'s side: its length from the free span, never into the post', () => {
    const r = placeTextileDoor(lager(), RULES, 'end:ft1:to:-1', [1, 0.5]);
    if ('error' in r) throw new Error(r.error);
    const s = settle(r.v, () => 0);
    const post = textileDoors(s)[0].own![0];
    const back = s.textiles.find((t) => t.id === 't2')!;
    expect(back.from[0]).toBeCloseTo(post[0] + cornerJamb(), 6);
  });
  it('no 194 in the middle of a frame on the wall', () => {
    const r = drawTextile(lager(), RULES, [2.5, 2], [2.5, 1.04], { x: 2.5, y: 2 }, 'free');
    if ('error' in r) throw new Error(r.error);
    const id = 'free' in r ? r.free.id : '';
    expect(id).not.toBe('');
    expect(placeTextileDoor(r.v, RULES, `end:${id}:to:0`, [2.5, 0.5])).toHaveProperty('error');
  });
  it('is read as a room with the stand walls as sides', () => {
    const r = placeTextileDoor(lager(), RULES, 'end:ft1:to:-1', [1, 0.5]);
    if ('error' in r) throw new Error(r.error);
    expect(textileAreas(r.v).map((a) => a.outline)).toEqual([[[0, 0], [1, 0], [1, 1.04], [0, 1.04]]]);
  });
  it('an arm much nearer the wall than a door does not give way', () => {
    const r = drawTextile(lager(), RULES, [2, 0.5], [3, 0.5], { x: 2, y: 0.5 }, 'free');
    if ('error' in r) throw new Error(r.error);
    expect(textileDoorEnd(r.v, { x: 3, y: 0.3 })?.id).not.toMatch(/^end:ft2:to:-1/);
  });
});
