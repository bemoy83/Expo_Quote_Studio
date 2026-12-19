// Standard counters in Disker og podier (Byggeregel K22): 6560 built as the counter in stock, and the stock product
// while it is exactly that.
import { describe, expect, it } from 'vitest';
import { calc } from '../calc/calc';
import { profileMetres } from '../foga/counter';
import { DEFAULT_PRICING, ITEM } from '../pricing/data';
import { RULES } from '../rules/rules';
import { pickRows } from '../ui/pages/workorder/pickRows';
import { counterBuildOf } from './counterShape';
import { printCounterSide } from './podiumDecor';
import { setPodiumLight, partKey, podiumParts } from './podiumFaces';
import { addStockAnywhere, podiumAt } from './podiums';
import { soldAs, stockOf, stockSections } from './podiumStock';
import { removeObjects } from './objects';
const isStock6560 = (s: CounterSection[]) => stockOf(s)?.artnr === '6560';
import type { CounterSection, PlacedObject, Podium, Variant } from './types';
import { createVariant } from './variant';
import { STANDARD } from '../calc/grunnlag';

const stock = (): PlacedObject => ({ kind: 'podium' as const, id: 'i1', product: '6571', x: 2, y: 1.5, rot: 0, sections: stockSections() });
const vOf = (...objects: PlacedObject[]): Variant => ({ ...createVariant('A', { width: 5, depth: 3, type: 'row' }), objects });
const run = (v: Variant) => calc(v, STANDARD, { payer: 'utstiller', ral: '9010' });
const linesOf = (v: Variant) => run(v).groups.flatMap((g) => g.lines);
const sectionsOf = (v: Variant) => v.objects[0].sections!;

describe('6560 in Disker og podier (K22)', () => {
  it('is built exactly as the counter in stock: the same profiles, 600, plates and boards', () => {
    const a = counterBuildOf({});
    const b = counterBuildOf({ sections: stockSections() });
    expect(profileMetres(b)).toEqual(profileMetres(a));
    expect(b.couplings).toBe(a.couplings);
    expect(b.plates.map((p) => `${p.w}×${p.h}`).sort()).toEqual(a.plates.map((p) => `${p.w}×${p.h}`).sort());
    expect(b.boards.map((x) => `${x.w}×${x.d}`).sort()).toEqual(a.boards.map((x) => `${x.w}×${x.d}`).sort());
  });

  it('is the stock product: 6560 at the catalog price, costed as one counter, picked whole', () => {
    const lines = linesOf(vOf(stock()));
    const l = lines.find((x) => x.artnr === '6560')!;
    expect([l.qty, l.price, l.foga]).toEqual([1, 1320, undefined]);
    expect(lines.some((x) => x.artnr === '6571')).toBe(false);
    expect(DEFAULT_PRICING.items.get(ITEM.counter(1020, 520))).toBeDefined();
    const rows = pickRows(run(vOf(stock())));
    expect(rows.filter((r) => r.code === '6560').map((r) => r.qty)).toEqual(['1 stk']);
    // Not picked as parts
    expect(rows.some((r) => r.group === 'disk.disker' && r.code === '')).toBe(false);
  });

  it('stays 6560 turned, the long side open either way, in another colour and with print', () => {
    const turned: CounterSection[] = [{ x: [-250, 250], z: [-500, 500], h: 1000, shelves: [750], sides: { 'x+': { lights: ['open', 'open'] } } }];
    expect(isStock6560(turned)).toBe(true);
    expect(isStock6560([{ ...stockSections()[0], sides: { 'z+': { lights: ['open', 'open'] } } }])).toBe(true);
    const v = vOf({ ...stock(), ral: '3002', rot: 90 });
    const front = podiumParts(sectionsOf(v)).find((p) => p.axis === 'z' && p.out === 1)!;
    const printed = printCounterSide(v, 'i1', [partKey(front)], 'm1');
    expect(isStock6560(sectionsOf(printed))).toBe(true);
    const lines = linesOf(printed);
    expect(lines.find((x) => x.artnr === '6560')?.price).toBe(1320);
    expect(lines.find((x) => x.artnr === '8023')?.qty).toBeGreaterThan(0);
  });

  it('is built on site once it is changed: another height, shelf, size, a door or another open side', () => {
    const [s] = stockSections();
    expect(isStock6560([{ ...s, h: 750, shelves: [500] }])).toBe(false);
    expect(isStock6560([{ ...s, shelves: [500] }])).toBe(false);
    expect(isStock6560([{ ...s, shelves: undefined }])).toBe(false);
    expect(isStock6560([{ ...s, x: [-750, 750] }])).toBe(false);
    expect(isStock6560([{ ...s, sides: undefined }])).toBe(false);
    expect(isStock6560([s, { x: [500, 1000], z: [-250, 250], h: 1000 }])).toBe(false);
    const front = podiumParts([s]).find((p) => p.axis === 'z' && p.out === 1)!;
    const door = setPodiumLight(vOf(stock()), 'i1', [partKey(front)], 'door', 0);
    expect(isStock6560(sectionsOf(door))).toBe(false);
    expect(linesOf(door).find((x) => x.artnr === '6571')?.name).toBe('Disk');
    const end = podiumParts([s]).find((p) => p.axis === 'x')!;
    expect(isStock6560(sectionsOf(setPodiumLight(vOf(stock()), 'i1', [partKey(end)], 'open')))).toBe(false);
  });
});

describe('the pen places a standard counter (K22)', () => {
  const ctx = { rules: RULES, footprint: () => ({ w: 0.52, d: 0.52, h: 1.04 }), swings: () => false, isCounter: () => true };
  const base: Variant = { ...createVariant('A', { width: 6, depth: 5, type: 'row' }), walls: [] };

  it('a click with 6560 chosen stores a 6560, its front toward the aisle, kept inside the stand', () => {
    const r = podiumAt(base, ctx, { product: '6571', stock: '6560' }, [0.1, 4.9]);
    if ('error' in r) throw new Error(r.error.kode);
    const o = r.v.objects[0];
    expect(stockOf(o.sections)?.artnr).toBe('6560');
    // A row stand is open at the front: the open back (z−) faces the back of the stand
    expect(o.rot).toBe(0);
    expect(o.x).toBeCloseTo(0.51);
    expect(o.y).toBeCloseTo(4.74);
  });

  it('+ in Utstyr adds a 6560 of Disker og podier, front toward the aisle; − takes it away again', () => {
    const one = addStockAnywhere(base, ctx, '6571', '6560', '3002')!;
    const o = one.objects[0];
    expect([o.product, soldAs(o), o.rot, o.ral]).toEqual(['6571', '6560', 0, '3002']);
    const two = addStockAnywhere(one, ctx, '6571', '6560')!;
    expect(two.objects.filter((x) => soldAs(x) === '6560')).toHaveLength(2);
    expect(removeObjects(two, '6560', 1, soldAs).objects.map((x) => x.id)).toEqual([o.id]);
  });

  it('«Fri» stores one section 500 × 500, as before', () => {
    const r = podiumAt(base, ctx, { product: '6571' }, [3, 2]);
    if ('error' in r) throw new Error(r.error.kode);
    expect(r.v.objects[0].sections).toEqual([{ x: [-250, 250], z: [-250, 250], h: 1000 }]);
  });
});

describe('Podie 50 × 50, a standard podie per height (K22, Bjørn 14.11.2026)', () => {
  const ctx = { rules: RULES, footprint: () => ({ w: 0.52, d: 0.52, h: 1.04 }), swings: () => false, isCounter: () => true };
  const base: Variant = { ...createVariant('A', { width: 5, depth: 3, type: 'row' }), walls: [] };
  const lineOf = (v: Variant) => linesOf(v).find((l) => l.group === 'disk.podier' || l.artnr === '6571');

  it('+ in Utstyr on 75 cm: one podie 500 × 500 at CC 750, its own line at the catalog price, picked whole', () => {
    const v = addStockAnywhere(base, ctx, '6571', '5450-2')!;
    expect(v.objects[0].sections).toEqual([{ x: [-250, 250], z: [-250, 250], h: 750 }]);
    expect(lineOf(v)).toMatchObject({ artnr: '5450-2', name: 'Podie 50 × 50 75 cm', qty: 1, price: 460, strategy: 'fast' });
    expect(
      pickRows(run(v))
        .filter((r) => r.code === '5450-2')
        .map((r) => r.qty),
    ).toEqual(['1 stk']);
    expect(pickRows(run(v)).some((r) => r.group === 'disk.disker' && r.code === '')).toBe(false);
    expect(DEFAULT_PRICING.missing.filter((m) => /disk/.test(m.id))).toEqual([]);
  });

  it('every height is its own variant, in any turn; colour and print keep it', () => {
    for (const [artnr, h] of [
      ['5450-4', 250],
      ['5450-1', 500],
      ['5450-2', 750],
      ['5450-3', 1000],
    ] as const)
      expect(stockOf([{ x: [0, 500], z: [-500, 0], h }])?.artnr).toBe(artnr);
    const one = addStockAnywhere(base, ctx, '6571', '5450-1', '3002')!;
    const v = { ...one, objects: [{ ...one.objects[0], rot: 90 }] };
    expect(lineOf(v)).toMatchObject({ artnr: '5450-1', price: 380, meta: 'RAL 3002' });
  });

  it('grown 250 out by a grip, another height or a shelf: built on site (K13)', () => {
    const [s] = stockSections('5450-2');
    expect(stockOf([{ ...s, x: [-250, 500] }])).toBeUndefined();
    expect(stockOf([{ ...s, h: 600 }])).toBeUndefined();
    expect(stockOf([{ ...s, shelves: [250] }])).toBeUndefined();
    const v = {
      ...base,
      objects: [{ kind: 'podium' as const, id: 'i1', product: '6571', x: 2, y: 1.5, rot: 0, sections: [{ ...s, x: [-250, 500] as [number, number] }] }],
    };
    expect(lineOf(v)).toMatchObject({ artnr: '6571', strategy: 'sum' });
  });

  it('«Fri» at height 500, one click: drawn exactly as the podie, it is Podie 50 × 50, 50 cm', () => {
    const r = podiumAt(base, ctx, { product: '6571', h: 500 }, [2, 1.5]);
    if ('error' in r) throw new Error(r.error.kode);
    expect(lineOf(r.v)).toMatchObject({ artnr: '5450-1', price: 380 });
    const shelved = { ...r.v, objects: [{ ...(r.v.objects[0] as Podium), sections: [{ ...r.v.objects[0].sections![0], shelves: [250] }] }] };
    expect(lineOf(shelved)).toMatchObject({ artnr: '6571' });
  });
});
