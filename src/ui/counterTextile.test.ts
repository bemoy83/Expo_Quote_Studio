// Byggeregel K24: «Løsne» on a frame on a counter is an edit the app takes: the frame stands free against the counter,
// as a free-standing frame may (F1), and the counter goes up on inserts over its foot plates (K23).
import { describe, expect, it } from 'vitest';
import { createVariant } from '../domain/variant';
import type { PlacedObject, Variant } from '../domain/types';
import { counterSides } from '../domain/flexFaces';
import { addCounterTextile, loosenCounterTextile } from '../domain/textile/onCounter';
import { counterTextiles, freeTextiles } from '../domain/textile/mounts';
import { guarded, refused } from './edits';

const one: PlacedObject = { id: 'c1', product: '6571', x: 2, y: 2, rot: 0, sections: [{ x: [-500, 500], z: [-250, 250], h: 1000 }] };
const base: Variant = { ...createVariant('A', { width: 6, depth: 4, type: 'island' }), objects: [one] };
const ratio = () => 0;

describe('a frame let go of its counter (K24)', () => {
  it('stands free where it was, against the counter', () => {
    const r = addCounterTextile(base, 'c1', counterSides(one).find((s) => s.axis === 'z' && s.out === 1)!);
    if ('error' in r) throw new Error(r.error);
    const loose = (x: Variant) => loosenCounterTextile(x, r.id);
    expect(refused(r.v, loose, ratio)).toBeNull();
    const after = guarded(r.v, loose, ratio);
    expect(counterTextiles(after)).toEqual([]);
    expect(freeTextiles(after).map((t) => t.id)).toEqual([r.id]);
  });
});
