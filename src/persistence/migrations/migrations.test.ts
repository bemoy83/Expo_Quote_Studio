// The migration chain of the sketch file (persistence/migrations/): every version from MIN_VERSION up opens.
import { describe, expect, it } from 'vitest';
import { r2 } from '../../calc/referenceStands';
import { newSketch, parse, serialize, VERSION } from '../file';
import { migrate, MIN_VERSION, STEPS } from '.';

describe('migration chain', () => {
  it('has one step for every version from MIN_VERSION to the current one', () => {
    for (let n = MIN_VERSION; n < VERSION; n++) expect(STEPS[n], `steg fra versjon ${n}`).toBeTypeOf('function');
    expect(Object.keys(STEPS).map(Number).sort((a, b) => a - b)).toEqual(Array.from({ length: VERSION - MIN_VERSION }, (_, i) => MIN_VERSION + i));
  });
  it('a current variant passes through unchanged', () => {
    const v = r2();
    expect(migrate(v, VERSION, VERSION)).toBe(v);
  });
  it('a version 9 sketch runs through both steps and opens', () => {
    const f = JSON.parse(serialize({ ...newSketch(), variants: [{ ...r2(), rooms: [] }] }));
    const old = { ...f.varianter[0], textiles: [{ id: 'f1', from: [1, 2], to: [2, 2], doors: [{ end: 'to' }] }] };
    const res = parse(JSON.stringify({ ...f, versjon: MIN_VERSION, varianter: [old] }));
    if (!res.ok) throw new Error(res.error);
    expect(res.sketch.variants[0].textileDoors).toHaveLength(1);
    expect(res.sketch.variants[0].rooms).toEqual([]);
  });
  it('refuses a version older than MIN_VERSION', () => {
    const f = JSON.parse(serialize(newSketch()));
    const res = parse(JSON.stringify({ ...f, versjon: MIN_VERSION - 1 }));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/eldre versjon \(8\)/);
  });
  it('a missing step is an error, not a silent pass', () => {
    expect(() => migrate({}, MIN_VERSION - 1, VERSION)).toThrow(/Mangler migrering fra versjon 8/);
  });
});
