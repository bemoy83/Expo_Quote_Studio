// The shared door block (Bjørn 6.12.2026): a Flex door and a textile door lie in the plan as one pose.
import { describe, expect, it } from 'vitest';
import { calc } from '../calc/calc';
import { RULES } from '../rules/rules';
import { aimAt, inSwingArea, leafPivot, poseOf } from './doorPose';
import { openingPose } from './doors';
import { placeTextileDoor } from './textile/door';
import { createVariant } from './variant';
import type { Point, Variant } from './types';
import { STANDARD } from '../calc/grunnlag';

describe('door pose', () => {
  it('hangs on a or b, swings left or right of a → b, the leaf centred in the opening', () => {
    const a: Point = [1, 2];
    const b: Point = [2, 2];
    const q = poseOf(a, b, 1, 1, 0.95);
    expect(q).toMatchObject({ ends: [a, b], hinge: { a, dir: [1, 0] }, normal: [-0, 1], leaf: 0.95 });
    expect(q.inset).toBeCloseTo(0.025);
    const p = poseOf(a, b, -1, -1, 0.95);
    expect(p.hinge).toEqual({ a: b, dir: [-1, -0] });
    expect(p.normal).toEqual([0, -1]);
    expect(leafPivot(p)[0]).toBeCloseTo(1.975);
  });
  it('aims by the side and the half the pointer is in; near the line the defaults', () => {
    expect(aimAt([1, 2], [2, 2], { x: 1.2, y: 2.1 })).toBeNull();
    expect(aimAt([1, 2], [2, 2], { x: 1.2, y: 2.5 })).toEqual({ side: 1, hinge: 1 });
    expect(aimAt([1, 2], [2, 2], { x: 1.8, y: 1.5 })).toEqual({ side: -1, hinge: -1 });
    expect(inSwingArea([1, 2], [2, 2], { x: 1.5, y: 2.9 }, 0.95)).toBe(true);
    expect(inSwingArea([1, 2], [2, 2], { x: 2.2, y: 2.5 }, 0.95)).toBe(false);
  });
  it('a Flex door and a textile door give the same kind of pose', () => {
    const v = createVariant('A', { width: 6, depth: 5, type: 'island' });
    const w = { id: 'w', from: [1, 2] as Point, to: [4, 2] as Point };
    const flex = openingPose(v.stand, w, { id: 'o', wallId: 'w', module: 1, product: '6130', hinge: -1, swing: -1 }, RULES);
    expect(flex.ends).toEqual([
      [2, 2],
      [3, 2],
    ]);
    expect(flex.hinge.a).toEqual([3, 2]);
    expect(flex.normal).toEqual([0, -1]);
    const t: Variant = { ...v, textiles: [{ id: 'f1', from: [1, 2], to: [5, 2] }] };
    const r = placeTextileDoor(t, RULES, 'f1', [2.5, 2], 'metre', [2.8, 1.4]);
    if ('error' in r) throw new Error(r.error.kode);
    const [d] = calc(r.v, STANDARD, { payer: 'utstiller', ral: '9010' }).production.doors;
    expect(d.pose.hinge.a).toEqual([2.98, 2]);
    expect(d.pose.normal).toEqual([0, -1]);
    expect(d.pose.leaf).toBe(0.95);
  });
});
