// Bjørn 16.12.2026: frames filling both stand walls («Fyll veggen»), then a bakrom drawn over them in the corner. The
// pieces left inside the room are deleted, and the frames outside do not grow back into it.
import { expect, it } from 'vitest';
import { removeTextile } from '../../domain/textile/edit';
import type { Variant } from '../../domain/types';
import { createVariant } from '../../domain/variant';
import { editResult } from './edits';

const corner = createVariant('A', { width: 4, depth: 3, type: 'corner', cornerSide: 'right' });
// As saved by Bjørn: the frames split at the room's T, every piece still filling its wall
const v: Variant = {
  ...corner,
  rooms: [{ id: 'rom1', door: 'td1', side: -1 }],
  textiles: [
    { id: 't1', from: [0.04, 0.04], to: [0.04, 0.985], fit: true },
    { id: 't3', from: [0.04, 1.015], to: [0.04, 2.985], fit: true },
    { id: 't4', from: [0.04, 0.04], to: [0.985, 0.04], fit: true },
    { id: 't2', from: [1.015, 0.04], to: [3.985, 0.04], fit: true },
    { id: 'ft1', from: [0, 1], to: [1, 1], b: { fill: 'none' } },
  ],
  textileDoors: [{ id: 'td1', from: [1, 1], to: [1, 0], swing: 1, b: { fill: 'none' } }],
};

it.each([
  ['t1', 't3'],
  ['t4', 't2'],
])('deleting %s inside the bakrom leaves %s where it is, no longer filling the wall', (inside, outside) => {
  const after = editResult(v, (x) => removeTextile(x, inside), undefined);
  const was = v.textiles.find((t) => t.id === outside)!;
  expect(after.textiles.map((t) => t.id).sort()).toEqual(
    v.textiles
      .map((t) => t.id)
      .filter((id) => id !== inside)
      .sort(),
  );
  expect(after.textiles.find((t) => t.id === outside)).toEqual({ id: outside, from: was.from, to: was.to });
  expect(after.rooms).toHaveLength(1);
});
