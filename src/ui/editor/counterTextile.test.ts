// Byggeregel K24: «Løsne» on a frame on a counter is an edit the app takes: the frame stands free against the counter,
// as a free-standing frame may (F1), and the counter goes up on inserts over its foot plates (K23).
import { describe, expect, it } from 'vitest';
import { createVariant } from '../../domain/variant';
import type { PlacedObject, Variant } from '../../domain/types';
import { counterSides } from '../../domain/flexFaces';
import { addCounterTextile, loosenCounterTextile } from '../../domain/textile/onCounter';
import { counterTextiles, freeTextiles } from '../../domain/textile/mounts';
import { guarded, refused } from './edits';
import { moveTextileGroup } from '../../domain/joints';
import { addFreeTextile } from '../../domain/textile/free';
import { RULES } from '../../rules/rules';
import { moveWall, slideWall } from '../../domain/edit';
import { counterMountDrag } from '../../domain/textile/mount';
import { moveObject } from '../../domain/objects';
import { current } from '../grunnlag';
import { counterSizes } from './drag';

const one: PlacedObject = { kind: 'podium' as const, id: 'c1', product: '6571', x: 2, y: 2, rot: 0, sections: [{ x: [-500, 500], z: [-250, 250], h: 1000 }] };
const base: Variant = { ...createVariant('A', { width: 6, depth: 4, type: 'island' }), objects: [one] };
const ratio = () => 0;

describe('a frame let go of its counter (K24)', () => {
  it('stands free where it was, against the counter', () => {
    const r = addCounterTextile(
      base,
      'c1',
      counterSides(one).find((s) => s.axis === 'z' && s.out === 1)!,
    );
    if ('error' in r) throw new Error(r.error.kode);
    const loose = (x: Variant) => loosenCounterTextile(x, r.id);
    expect(refused(r.v, loose, ratio)).toBeNull();
    const after = guarded(r.v, loose, ratio);
    expect(counterTextiles(after)).toEqual([]);
    expect(freeTextiles(after).map((t) => t.id)).toEqual([r.id]);
  });
});

describe('frames on a counter stay when something else is edited (K24)', () => {
  const withFrames = () => {
    let v = base;
    for (const side of counterSides(one)) {
      const r = addCounterTextile(v, 'c1', side);
      if ('error' in r) throw new Error(r.error.kode);
      v = r.v;
    }
    return v;
  };
  it('has frames on all four sides', () => expect(counterTextiles(withFrames())).toHaveLength(4));

  it('drawing a free-standing textile wall, against the counter or away from it', () => {
    const v = withFrames();
    for (const [a, b] of [
      [
        [0.5, 3.5],
        [1.5, 3.5],
      ],
      [
        [1.5, 2.31],
        [2.5, 2.31],
      ],
    ] as [number, number][][]) {
      const r = addFreeTextile(v, RULES, a, b);
      if ('error' in r) continue;
      expect(counterTextiles(r.v)).toHaveLength(4);
    }
  });

  it('moving a free-standing textile wall that stands against the counter (Bjørn 5.12.2026)', () => {
    const v0 = withFrames();
    const r = addFreeTextile(v0, RULES, [1, 3.5], [3, 3.5]);
    if ('error' in r) throw new Error(r.error.kode);
    const moved = guarded(r.v, (x) => moveTextileGroup(x, RULES, r.id, 0, -0.5) ?? x, ratio);
    expect(freeTextiles(moved).find((t) => t.id === r.id)?.from[1]).toBeCloseTo(3, 9);
    expect(counterTextiles(moved)).toHaveLength(4);
    const away = guarded(moved, (x) => moveTextileGroup(x, RULES, r.id, 0, 0.5) ?? x, ratio);
    expect(counterTextiles(away)).toHaveLength(4);
  });

  it('moving an inner wall', () => {
    const v = { ...withFrames(), walls: [...withFrames().walls, { id: 'w9', from: [4, 1], to: [4, 3] as [number, number] }] } as Variant;
    const moved = guarded(v, (x) => moveWall(x, 'w9', 1, 0, RULES), ratio);
    expect(moved.walls.find((w) => w.id === 'w9')?.from[0]).toBe(5);
    expect(counterTextiles(moved)).toHaveLength(4);
    // Held by a wall that stands still, it slides on its own (M3)
    const slid = guarded(v, (x) => slideWall(x, 'w9', 1, 0, RULES), ratio);
    expect(slid.walls.find((w) => w.id === 'w9')?.from[0]).toBe(5);
    expect(counterTextiles(slid)).toHaveLength(4);
  });
});

describe("the magnet onto a counter is the textile wall's drag, never the counter's (K24, X13)", () => {
  // A free-standing textile wall 2 m long, 300 mm out from the counter's front
  const v: Variant = { ...base, textiles: [{ id: 't1', from: [1, 2.55], to: [3, 2.55] }] };
  it('a free-standing textile wall dragged up to the counter is mounted on it, as the app stores it', () => {
    const fn = (x: Variant) => counterMountDrag(x, RULES, 't1', 0, -0.25)?.v ?? x;
    expect(refused(v, fn, ratio)).toBeNull();
    const after = guarded(v, fn, ratio);
    expect(counterTextiles(after).map((t) => t.id)).toEqual(['t1']);
  });
  it('a counter moved up to it leaves it free', () => {
    const after = guarded(v, (x) => moveObject(x, current().place, 'c1', 2, 2.2), ratio);
    expect(after.objects[0].y).toBeGreaterThan(2.1);
    expect(freeTextiles(after).map((t) => t.id)).toEqual(['t1']);
  });
});

describe('what the message says when a textile wall goes onto a counter (K24)', () => {
  // The app's own number format (format.ts): a narrow space before the thousands
  const plain = (x: string) => x.replace(/\s/g, ' ');
  it('the new sizes and the old, or nothing when they are the same', () => {
    expect(plain(counterSizes({ was: { length: 1.5, height: 2.54 }, now: { length: 1.02, height: 1.04 }, more: 0 }))).toBe(
      ': 1 020 × 1 040, var 1 500 × 2 540',
    );
    expect(counterSizes({ was: { length: 1.02, height: 1.04 }, now: { length: 1.02, height: 1.04 }, more: 0 })).toBe('');
    expect(plain(counterSizes({ was: { length: 2, height: 2.54 }, now: { length: 1.02, height: 1.04 }, more: 1 }))).toBe(
      ': 1 020 × 1 040 og 1 til, var 2 000 × 2 540',
    );
  });
});
