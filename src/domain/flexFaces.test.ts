// Byggeregel X13: a frame is mounted on a Flex face when its run stands against it, read from where it stands.
import { describe, expect, it } from 'vitest';
import { RULES } from '../rules/rules';
import { mountOffset, onFace, wallFaces } from './flexFaces';
import type { Wall } from './types';

const wall: Wall = { id: 'w', from: [0, 0], to: [4, 0] };

describe('Flex faces (X13)', () => {
  it('a system wall has a face on each side, half a post out from its line', () => {
    const [a, b] = wallFaces(wall);
    expect(a.out).toBeCloseTo(RULES.wall.post / 2, 9);
    expect(a.normal).toEqual([-0, 1]);
    expect(b.normal).toEqual([0, -1]);
    expect(mountOffset(a)).toBeCloseTo(RULES.wall.post / 2 + RULES.textile.depth / 2, 9);
  });

  it('a run parallel at the mount offset stands on the face; anywhere else it does not', () => {
    const [a, b] = wallFaces(wall);
    const off = mountOffset(a);
    expect(onFace(a, { from: [1, off], to: [3, off] })).toMatchObject({ t0: 1, t1: 3 });
    expect(onFace(b, { from: [1, off], to: [3, off] })).toBeNull();
    expect(onFace(b, { from: [3, -off], to: [1, -off] })).toMatchObject({ t0: 1, t1: 3 });
    expect(onFace(a, { from: [1, off + 0.01], to: [3, off + 0.01] })).toBeNull();
    expect(onFace(a, { from: [5, off], to: [6, off] })).toBeNull();
  });
});
