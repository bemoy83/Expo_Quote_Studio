// The migration chain of the sketch file (persistence/migrations/): every version from MIN_VERSION up opens.
import { describe, expect, it } from 'vitest';
import { r2 } from '../../calc/referenceStands';
import { newSketch, parse, serialize, VERSION } from '../file';
import { migrate, MIN_VERSION, STEPS } from '.';
import { feilTekst } from '../../ui/feilTekster';

describe('migration chain', () => {
  it('has one step for every version from MIN_VERSION to the current one', () => {
    for (let n = MIN_VERSION; n < VERSION; n++) expect(STEPS[n], `steg fra versjon ${n}`).toBeTypeOf('function');
    expect(
      Object.keys(STEPS)
        .map(Number)
        .sort((a, b) => a - b),
    ).toEqual(Array.from({ length: VERSION - MIN_VERSION }, (_, i) => MIN_VERSION + i));
  });
  it('a current variant passes through unchanged', () => {
    const v = r2();
    expect(migrate(v, VERSION, VERSION)).toBe(v);
  });
  it('a version 9 sketch runs through both steps and opens', () => {
    const f = JSON.parse(serialize({ ...newSketch(), variants: [{ ...r2(), rooms: [] }] }));
    const old = { ...f.varianter[0], textiles: [{ id: 'f1', from: [1, 2], to: [2, 2], doors: [{ end: 'to' }] }] };
    const res = parse(JSON.stringify({ ...f, versjon: MIN_VERSION, varianter: [old] }));
    if (!res.ok) throw new Error(res.error.kode);
    expect(res.sketch.variants[0].textileDoors).toHaveLength(1);
    expect(res.sketch.variants[0].rooms).toEqual([]);
  });
  it('refuses a version older than MIN_VERSION', () => {
    const f = JSON.parse(serialize(newSketch()));
    const res = parse(JSON.stringify({ ...f, versjon: MIN_VERSION - 1 }));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(feilTekst(res.error)).toMatch(/eldre versjon \(8\)/);
  });
  it('a missing step is an error, not a silent pass', () => {
    expect(() => migrate({}, MIN_VERSION - 1, VERSION)).toThrow(/Mangler migrering fra versjon 8/);
  });
});

describe('version 11 to 12: each object says what it is', () => {
  const sec = { x: [-500, 500] as [number, number], z: [-250, 250] as [number, number], h: 1000 };
  const objects = [
    { id: 'm', product: '5276', x: 1, y: 1, rot: 0 },
    { id: 's', product: '6560', x: 2, y: 1, rot: 0, ral: '3002' },
    { id: 'p', product: '6571', x: 3, y: 2, rot: 90, sections: [sec] },
    { id: 'e', product: '6571', x: 4, y: 2, rot: 0, sections: [] },
  ];
  const opened = (versjon: number) => {
    const f = JSON.parse(serialize({ ...newSketch(), variants: [{ ...r2(), rooms: [] }] }));
    const old = { ...f.varianter[0], objects };
    const res = parse(JSON.stringify({ ...f, versjon, varianter: [old] }));
    if (!res.ok) throw new Error(res.error.kode);
    return res.sketch;
  };
  it('furniture and a stock counter are furniture, a counter with sections a podium; empty sections were furniture to the app', () => {
    for (const n of [9, 10, 11]) {
      expect(opened(n).variants[0].objects, `versjon ${n}`).toEqual([
        { kind: 'furniture', id: 'm', product: '5276', x: 1, y: 1, rot: 0 },
        { kind: 'furniture', id: 's', product: '6560', x: 2, y: 1, rot: 0, ral: '3002' },
        { kind: 'podium', id: 'p', product: '6571', x: 3, y: 2, rot: 90, sections: [sec] },
        { kind: 'furniture', id: 'e', product: '6571', x: 4, y: 2, rot: 0 },
      ]);
    }
  });
  it('saved and opened again gives the same objects', () => {
    const s = opened(11);
    const again = parse(serialize(s));
    if (!again.ok) throw new Error(again.error.kode);
    expect(again.sketch.variants[0].objects).toEqual(s.variants[0].objects);
  });
  it('a version 12 file with an object of no kind, or a podium without sections, is refused', () => {
    const f = JSON.parse(serialize({ ...newSketch(), variants: [r2()] }));
    const bad = (o: object) => parse(JSON.stringify({ ...f, varianter: [{ ...f.varianter[0], objects: [o] }] }));
    expect(bad({ id: 'm', product: '5276', x: 1, y: 1, rot: 0 })).toMatchObject({ ok: false, error: { kode: 'variant-ting-ukjent-type', ting: 'objekt 1' } });
    expect(bad({ kind: 'podium', id: 'p', product: '6571', x: 1, y: 1, rot: 0 })).toMatchObject({
      ok: false,
      error: { kode: 'variant-ting-seksjoner', ting: 'objekt 1' },
    });
    expect(bad({ kind: 'furniture', id: 'm', product: '5276', x: 1, y: 1, rot: 0 })).toMatchObject({ ok: true });
  });
});
