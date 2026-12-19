// A textile door is chosen as a door in a wall (Byggeregel X21): its own pill, Delete fills the opening again.
import { describe, expect, it } from 'vitest';
import { RULES } from '../../../rules/rules';
import { placeTextileDoor } from '../../../domain/textile/door';
import { createVariant } from '../../../domain/variant';
import { chosen, hasDrawer, kindOf } from './selection';
import { deleteSelection } from './selected';

describe('a chosen textile door', () => {
  const base = createVariant('A', { width: 6, depth: 5, type: 'island' });
  const r = placeTextileDoor({ ...base, textiles: [{ id: 'f1', from: [1, 2], to: [5, 2] }] }, RULES, 'f1', [2.5, 2]);
  if ('error' in r) throw new Error(r.error.kode);
  const sel = { textileDoorId: r.door };
  it('is its own kind, with its own drawer, on side A unless a side is chosen', () => {
    expect(kindOf(sel)).toEqual({ kind: 'textileDoor', id: 'td1' });
    expect(chosen(r.v, sel)).toMatchObject({ kind: 'textileDoor', door: { a: [2.02, 2], b: [2.98, 2] }, face: 'a' });
    expect(chosen(r.v, { ...sel, face: 'b' })).toMatchObject({ face: 'b' });
    expect(hasDrawer(sel)).toBe(true);
  });
  it('Delete takes the door away and joins the wall again', () => {
    const d = deleteSelection(r.v, sel)!;
    expect(d.edit(r.v).textiles.map((t) => [t.from, t.to])).toEqual([
      [
        [1, 2],
        [5, 2],
      ],
    ]);
    expect(d.select).toEqual({});
  });
});
