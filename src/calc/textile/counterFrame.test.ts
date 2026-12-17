// Byggeregel K24: the calc builds a frame on a counter as every textile wall (X1), with textile on the face that looks
// out, no feet, bridges to the counter in the channels its plates leave empty, and the quote names it «på disk».
import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG } from '../../catalog/defaultCatalog';
import { addCounterTextile, counterBuildIn } from '../../domain/textile/onCounter';
import { counterBuildOf } from '../../domain/counterShape';
import { counterSides } from '../../domain/flexFaces';
import { createVariant } from '../../domain/variant';
import type { PlacedObject, Variant } from '../../domain/types';
import { RULES } from '../../rules/rules';
import { calc } from '../calc';
import { frameSizes } from './lines';
import { textileFootRects } from './free';

const c: PlacedObject = { kind: 'podium' as const, id: 'c1', product: '6571', x: 2, y: 2, rot: 0, sections: [{ x: [-500, 500], z: [-250, 250], h: 1000 }] };
const v0: Variant = { ...createVariant('A', { width: 6, depth: 4, type: 'island' }), objects: [c] };
const r = addCounterTextile(v0, 'c1', counterSides(c).find((s) => s.axis === 'z' && s.out === 1)!);
if ('error' in r) throw new Error(r.error.kode);
const v = r.v;
const res = calc(v, RULES, DEFAULT_CATALOG, { payer: 'utstiller', ral: '9010' });
const f = res.production.free[0];

describe('a frame on a counter in the calc (K24)', () => {
  it('one face, as high as the counter, a cut length flush with the corners', () => {
    expect(f.mount).toBe('disk');
    expect(f.counter).toBe('c1');
    expect(f.faces).toHaveLength(1);
    expect([f.length, f.H]).toEqual([1020, 1040]);
    expect(f.faces[0].W).toBe(1020);
  });

  it('fastened to the counter by the foot plate rule, a bridge at the bottom and the top at each point, no feet and no 92LTX', () => {
    expect(f.supports).toEqual([]);
    expect(f.couplings).toHaveLength(2);
    expect(f.parts.loose.find(([code]) => code === 'bru-disk')?.[1]).toBe(4);
    expect(textileFootRects(v, res.production.free)).toEqual([]);
    expect(f.nCorners).toBe(0);
  });

  it('opens the side it covers for the bridges: no plates there, posts and rails as before (K24)', () => {
    const bare = counterBuildIn(v, c);
    const whole = counterBuildOf(c);
    expect(bare.profiles).toEqual(whole.profiles);
    expect(whole.plates.filter((p) => p.out[1] === 1)).toHaveLength(1);
    expect(bare.plates.filter((p) => p.out[1] === 1)).toEqual([]);
    expect(bare.plates).toHaveLength(whole.plates.length - 1);
    // Taken off, the side is closed again: nothing is stored on the counter
    expect(counterBuildIn({ ...v, textiles: [] }, c).plates).toEqual(whole.plates);
  });

  it('prices the bridges from their 01 and 503s', () => {
    const uses = res.groups.flatMap((g) => g.lines).find((l) => l.drawn?.includes(f.textileId))!.uses ?? [];
    expect(uses).toContainEqual(expect.objectContaining({ id: 'bru-disk', qty: 4 }));
  });

  it('is a textile wall on the quote, «på disk»', () => {
    expect(frameSizes(res.production)).toEqual([expect.objectContaining({ mount: 'disk', qty: 1 })]);
    const line = res.groups.flatMap((g) => g.lines).find((l) => l.drawn?.includes(f.textileId));
    expect(line?.name).toMatch(/på disk$/);
    expect(line!.price).toBeGreaterThan(0);
  });
});
