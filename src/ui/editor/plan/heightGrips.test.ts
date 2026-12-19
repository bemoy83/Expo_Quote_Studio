// Checks Byggeregel X14 (docs/byggeregler.md): the height grip of a textile wall, the same on a wall and on foot plates,
// steps in whole metres from 2540, in 500 with Fin and in 10 mm with Fri, within the lowest frame and the tallest textile.
import { describe, expect, it } from 'vitest';
import { RULES } from '../../../rules/rules';
import { createVariant } from '../../../domain/variant';
import { addFreeTextile } from '../../../domain/textile/free';
import { addTextileSpan } from '../../../domain/textile/inFrame';
import { quickHeights, textileHeightStep } from '../../../domain/textile/limits';
import { textileHeight } from '../../../domain/textile/inFrame';
import { textileRun } from './pointer/textile';
import { dragHeight, heightGripsOf, heightLabel, heightOf, sameHeightOn } from './heightGrips';

describe('X14 textile height steps', () => {
  it('whole metres from the full frame, 500 with Fin, 10 mm with Fri', () => {
    expect(textileHeightStep(RULES, 3.2, 'metre')).toBe(3.54);
    expect(textileHeightStep(RULES, 2.9, 'metre')).toBe(2.54);
    expect(textileHeightStep(RULES, 3.2, 'standard')).toBe(3.04);
    expect(textileHeightStep(RULES, 3.33, 'standard')).toBe(3.54);
    expect(textileHeightStep(RULES, 3.207, 'free')).toBe(3.21);
  });
  it('never under the lowest frame nor over the tallest textile, on the steps', () => {
    expect(textileHeightStep(RULES, 9, 'metre')).toBe(4.54);
    expect(textileHeightStep(RULES, 9, 'standard')).toBe(5.04);
    expect(textileHeightStep(RULES, 9, 'free')).toBe(RULES.textile.maxHeight);
    expect(textileHeightStep(RULES, 0, 'metre')).toBe(0.54);
    expect(textileHeightStep(RULES, 0, 'standard')).toBe(0.54);
    expect(textileHeightStep(RULES, 0, 'free')).toBe(RULES.textile.minHeight);
  });
});

describe('the height grip', () => {
  const v0 = createVariant('A', { width: 8, depth: 6, type: 'row' });
  it('on a frame on a wall and on one on foot plates alike', () => {
    const w = addTextileSpan(v0, RULES, 'side-back', 1, 1, 2);
    if (!w || 'error' in w) throw new Error('no frame');
    const f = addFreeTextile(w.v, RULES, [1, 4], [3, 4]);
    if ('error' in f) throw new Error(f.error.kode);
    for (const id of [w.id, f.id]) {
      const [g] = heightGripsOf(f.v, { textileId: id });
      expect(g).toMatchObject({ on: { what: 'textile', id }, top: 2.54 });
      const next = dragHeight(f.v, g.on, 3.1, false);
      expect(heightOf(next, g.on)).toBe(3.04);
      expect(heightLabel(next, g.on)).toBe('3040');
      // Back where it was: the sketch as it was
      expect(dragHeight(f.v, g.on, 2.6, false)).toBe(f.v);
    }
  });
  it('frames joined in a 92LTX corner change height together (X7: only the same height is joined)', () => {
    const a = addFreeTextile(v0, RULES, [1, 4], [3, 4]);
    if ('error' in a) throw new Error(a.error.kode);
    const b = addFreeTextile(a.v, RULES, [3, 4], [3, 5.5]);
    if ('error' in b) throw new Error(b.error.kode);
    const next = dragHeight(b.v, { what: 'textile', id: a.id }, 3.6, false);
    expect(heightOf(next, { what: 'textile', id: b.id })).toBe(3.54);
    // Always 500 on the standard heights (Bjørn 5.12.2026), up to the tallest
    expect(heightOf(dragHeight(b.v, { what: 'textile', id: a.id }, 3.2, false), { what: 'textile', id: a.id })).toBe(3.04);
    expect(heightOf(dragHeight(b.v, { what: 'textile', id: a.id }, 9, false), { what: 'textile', id: a.id })).toBe(5.04);
  });
  it('only on what is chosen', () => {
    expect(heightGripsOf(v0, {})).toEqual([]);
  });
});

describe('K18: the height grips of a counter or podium', () => {
  // A podium of two sections, 1000 × 500 each, at CC 500 and 750, turned a quarter
  const v = {
    ...createVariant('A', { width: 6, depth: 3, type: 'row' }),
    objects: [
      {
        kind: 'podium' as const,
        id: 'p',
        product: '6571',
        x: 3,
        y: 1.5,
        rot: 90,
        sections: [
          { x: [-500, 500] as [number, number], z: [-500, 0] as [number, number], h: 500, shelves: [250] },
          { x: [-500, 500] as [number, number], z: [0, 500] as [number, number], h: 750 },
        ],
      },
    ],
  };
  it('one on the middle of each section, on its top (CC and the rail)', () => {
    const gs = heightGripsOf(v, { objectId: 'p' });
    expect(gs.map((g) => g.on)).toEqual([
      { what: 'podium', id: 'p', section: 0 },
      { what: 'podium', id: 'p', section: 1 },
    ]);
    expect(gs[0].at[0]).toBeCloseTo(3.25);
    expect(gs[0].at[1]).toBeCloseTo(1.5);
    expect(gs.map((g) => heightLabel(v, g.on))).toEqual(['50 cm', '75 cm']);
    expect(gs[1].top).toBeGreaterThan(gs[0].top);
  });
  it('dragged to the nearest of its heights, Fin and Fri changing nothing; a shelf a lower height took comes back', () => {
    const on = { what: 'podium' as const, id: 'p', section: 0 };
    const low = dragHeight(v, on, 0.2, true);
    expect(low.objects[0].sections![0]).toMatchObject({ h: 250 });
    expect(low.objects[0].sections![0].shelves).toBeUndefined();
    // From the sketch at the press: up again, the shelf is there
    expect(dragHeight(v, on, 0.8, false).objects[0].sections![0]).toMatchObject({ h: 750, shelves: [250] });
    expect(dragHeight(v, on, heightOf(v, on), false)).toBe(v);
  });
});

describe('V19: the height grip of a system wall', () => {
  const v0 = createVariant('A', { width: 8, depth: 6, type: 'row' });
  const w = v0.walls[0];
  it('one on the whole wall, none on a felt of it', () => {
    expect(heightGripsOf(v0, { wallId: w.id })).toEqual([
      { on: { what: 'wall', id: w.id }, at: [(w.from[0] + w.to[0]) / 2, (w.from[1] + w.to[1]) / 2], top: 2.54 },
    ]);
    expect(heightGripsOf(v0, { wallId: w.id, felt: 0 })).toEqual([]);
  });
  it('the nearest of the standard height and the raises, and back', () => {
    const on = { what: 'wall', id: w.id } as const;
    const up = dragHeight(v0, on, 3.7, true);
    expect(up.walls[0].top).toBe(3580);
    expect(heightOf(up, on)).toBe(3.58);
    expect(heightLabel(up, on)).toBe('3580');
    expect(dragHeight(up, on, 9, false).walls[0].top).toBe(5030);
    expect(dragHeight(up, on, 2.6, false).walls[0].top).toBeUndefined();
    // A stand wall is never lav vegg (Bjørn 7.12.2026): down to the standard
    expect(dragHeight(up, on, 1, false).walls[0].top).toBeUndefined();
    expect(dragHeight(v0, on, 2.6, false)).toBe(v0);
  });
});

describe('X14, X18: quick heights and the pen in its height', () => {
  it('the standard heights from the full frame up to the tallest textile', () => {
    expect(quickHeights(RULES)).toEqual([2.54, 3.04, 3.54, 4.04, 4.54, 5.04]);
  });
  it('the pen draws in its height, free and on a wall', () => {
    const v0 = createVariant('A', { width: 8, depth: 6, type: 'row' });
    const free = textileRun(v0, [1, 3], [3, 3], { x: 2, y: 3 }, { height: 3.54 });
    if ('error' in free) throw new Error(free.error.kode);
    expect(textileHeight(free.v.textiles.at(-1)!)).toBe(3.54);
    const plain = textileRun(v0, [1, 3], [3, 3], { x: 2, y: 3 }, {});
    if ('error' in plain) throw new Error(plain.error.kode);
    expect(plain.v.textiles.at(-1)!.height).toBeUndefined();
  });
});

describe('the same height grip', () => {
  it('by what and id, and a section of a counter by its section', () => {
    expect(sameHeightOn({ what: 'wall', id: 'a' }, { what: 'wall', id: 'a' })).toBe(true);
    expect(sameHeightOn({ what: 'wall', id: 'a' }, { what: 'textile', id: 'a' })).toBe(false);
    expect(sameHeightOn({ what: 'podium', id: 'a', section: 0 }, { what: 'podium', id: 'a', section: 1 })).toBe(false);
    expect(sameHeightOn({ what: 'podium', id: 'a', section: 1 }, { what: 'podium', id: 'a', section: 1 })).toBe(true);
  });
});
