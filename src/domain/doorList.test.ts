// Flex doors stored where they stand (Variant.doors, Bjørn 6.12.2026): read on their walls as openings.
import { describe, expect, it } from 'vitest';
import { createVariant } from './variant';
import { doorOf, openingsOf, withOpenings } from './doorList';
import { replaceWalls } from './replaceWalls';
import type { Variant } from './types';

const DOOR = '6130';
const base = (): Variant => ({ ...createVariant('A', { width: 6, depth: 4, type: 'row' }), walls: [{ id: 'w', from: [1, 2], to: [5, 2] }] });

describe('doors stored where they stand', () => {
  it('an opening is stored as its module and read back the same', () => {
    const v = withOpenings(base(), [{ id: 'o1', wallId: 'w', module: 1, product: DOOR, swing: -1, hinge: -1 }]);
    expect(v.doors).toEqual([{ id: 'o1', product: DOOR, swing: -1, hinge: -1, from: [2, 2], to: [3, 2] }]);
    expect(openingsOf(v)).toEqual([{ id: 'o1', product: DOOR, swing: -1, hinge: -1, wallId: 'w', module: 1 }]);
  });

  it('a wall redrawn the other way keeps the door where it stands, swinging and hanging the same way in the world', () => {
    const v = withOpenings(base(), [{ id: 'o1', wallId: 'w', module: 1, product: DOOR, swing: -1 }]);
    const r = replaceWalls(v, [{ id: 'r', from: [5, 2], to: [1, 2] }]);
    expect(r.doors).toEqual(v.doors);
    expect(openingsOf(r)).toEqual([{ id: 'o1', product: DOOR, swing: 1, hinge: -1, wallId: 'r', module: 2 }]);
  });

  it('a door no wall stands under is not read as an opening, and is dropped when the walls are replaced', () => {
    const v = withOpenings(base(), [{ id: 'o1', wallId: 'w', module: 0, product: DOOR }]);
    const gone = { ...v, walls: [] };
    expect(openingsOf(gone)).toEqual([]);
    expect(replaceWalls(v, []).doors).toEqual([]);
  });

  it('an opening on a wall that is not there has no door', () => {
    expect(doorOf([], { id: 'o', wallId: 'x', module: 0, product: DOOR })).toBeNull();
  });
});
