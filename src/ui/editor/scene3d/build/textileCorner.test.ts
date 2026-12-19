// 3D stands the 92LTX where the calc builds it (Byggeregel X7, X23): a door built 40 mm back from a wall moves its
// arm and the corner at the arm's far end, and 3D reads that, never the drawn points (docs/beslutninger/kalkylen-bygger-en-gang.md).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { calc } from '../../../../calc/calc';
import { cornerPosts } from '../../../../calc/textile/free';
import { rooms } from '../../../../domain/areas';
import { moveRoom } from '../../../../domain/roomSides';
import { placeTextileDoor, textileDoorEnd } from '../../../../domain/textile/door';
import { addFreeTextile } from '../../../../domain/textile/free';
import { withOnWall } from '../../../../domain/textile/mounts';
import type { Variant } from '../../../../domain/types';
import { createVariant } from '../../../../domain/variant';
import { RULES } from '../../../../rules/rules';
import { fullHeight } from '../../../../calc/textile/common';
import { settle } from '../../edits';
import { build } from '../build';
import { STANDARD } from '../../../../calc/grunnlag';

function bakrom(): Variant {
  let v = withOnWall(createVariant('A', { width: 4, depth: 3, type: 'corner', cornerSide: 'right' }), [
    { id: 'b', wallId: 'side-back', from: 0, width: 4 },
    { id: 'l', wallId: 'side-left', from: 0, width: 3 },
  ]);
  const r = addFreeTextile(v, RULES, [0, 1], [1, 1]);
  if ('error' in r) throw new Error(r.error.kode);
  v = settle(r.v, () => 0);
  const d = placeTextileDoor(v, RULES, textileDoorEnd(v, RULES, { x: 1, y: 0.4 })!.id, [1, 0.4], 'metre');
  if ('error' in d) throw new Error(d.error.kode);
  v = settle(d.v, () => 0);
  const side = ([1, -1] as const).find((s) => rooms({ ...v, rooms: [{ id: 'r1', door: 'td1', side: s }] }).length)!;
  return { ...v, rooms: [{ id: 'r1', door: 'td1', side }] };
}

describe('92LTX in 3D', () => {
  it('a bakrom moved out along the back wall: one 92LTX in its outer corner, where the calc has it', () => {
    const v = settle(moveRoom(bakrom(), RULES, 'r1', 2, 0)!, () => 0);
    const res = calc(v, STANDARD);
    const meshes: THREE.Mesh[] = [];
    const g = build(v, res);
    g.updateMatrixWorld(true);
    g.traverse((o) => meshes.push(o as THREE.Mesh));
    const posts = meshes.filter((m) => m.geometry?.name?.startsWith('92LTX-post'));
    const want = cornerPosts(v, fullHeight(RULES.textile.inFrame));
    expect(want.map((c) => c.p)).toEqual([[2, 1.04]]);
    expect(posts).toHaveLength(1);
    // Over the 194 at the T on the back wall (2, 0.04), 1 m into the stand: plan x is world x, plan y world z
    const p = posts[0].getWorldPosition(new THREE.Vector3());
    const tees = meshes.filter((m) => m.geometry?.name === 'foga-194').map((m) => m.getWorldPosition(new THREE.Vector3()));
    expect(tees.some((q) => Math.abs(p.x - q.x) < 1e-3 && Math.abs(Math.abs(p.z - q.z) - 1) < 1e-3)).toBe(true);
  });
});
