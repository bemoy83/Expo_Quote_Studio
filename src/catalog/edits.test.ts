import { describe, expect, it } from 'vitest';
import { calc } from '../calc/calc';
import { r2 } from '../calc/referenceStands';
import { STANDARD, withCatalog } from '../calc/grunnlag';
import { DEFAULT_CATALOG } from './defaultCatalog';
import { addProduct, applyEdits, artnrFree, catalogRows, editRow, importTable, NO_EDITS, parseTable, readEdits, removeProduct } from './edits';
import { toCSV } from '../persistence/csv';

const base = DEFAULT_CATALOG;
const rowOf = (artnr: string, e = NO_EDITS) => catalogRows(applyEdits(base, e), e).find((r) => r.artnr === artnr)!;

describe('catalog edits', () => {
  it('a level 2 article has no price, no placeholder status, and the import leaves it alone', () => {
    const plate = rowOf('6290-9010');
    expect(plate).toMatchObject({ article: true, price: 0, placeholder: false });
    // A textile frame is priced by the cost engine only, never per m² (Bjørn 27.11.2026)
    expect(rowOf('8000')).toMatchObject({ engine: true, unit: 'stk', price: 0, placeholder: false });
    expect(rowOf('6120-9010').article).toBe(false);
    expect(toCSV([plate])).toContain('6290-9010;Veggplate Hvit;;stk;Vegger og bakrom;Veggplater;;Artikkel');
    const r = importTable(base, NO_EDITS, parseTable('varenr;pris\n6290-9010;330'));
    expect(r).toMatchObject({ updated: 0, skipped: 1 });
  });

  it('no edits gives the same products', () => {
    expect(applyEdits(base, NO_EDITS).products).toEqual(base.products);
  });

  it('a new price reaches the calc (a fast-priced product)', () => {
    const v = { ...r2(), counted: [{ product: '5280', qty: 3 }] };
    const e = editRow(NO_EDITS, rowOf('5280'), { price: 400, placeholder: false });
    const before = calc(v, withCatalog(STANDARD, base)).groups.find((g) => g.id === 'mob')!;
    const after = calc(v, withCatalog(STANDARD, applyEdits(base, e))).groups.find((g) => g.id === 'mob')!;
    // 3 × (400 − 690) = −870
    expect(after.sum - before.sum).toBe(-870);
    expect(after.lines[0].placeholder).toBe(false);
  });

  it('renames the variant of a multi-variant product, the product itself when it has one variant', () => {
    let e = editRow(NO_EDITS, rowOf('5901'), { variant: 'Kongeblå' });
    e = editRow(e, rowOf('6130', e), { product: 'Dør med kodelås' });
    const c = applyEdits(base, e);
    expect(rowOf('5901', e).variant).toBe('Kongeblå');
    expect(rowOf('5901', e).product).toBe('Teppefliser');
    expect(c.products.find((p) => p.id === '6130')!.name).toBe('Dør med kodelås');
  });

  it('kortnavn: on the product, kept on its first variant, through CSV; empty is the full name', () => {
    expect(rowOf('6131').short).toBe('Forheng');
    const e = editRow(NO_EDITS, rowOf('6120-7012'), { short: 'Vegg' });
    const c = applyEdits(base, e);
    expect(c.products.find((p) => p.id === '6120')!.short).toBe('Vegg');
    expect(e.variants['6120-9010']).toEqual({ short: 'Vegg' });
    const csv = toCSV(catalogRows(c, e));
    expect(csv).toContain('6131;Forheng med overstykke;Forheng;stk;');
    const r = importTable(base, NO_EDITS, parseTable('varenr;kortnavn;pris\n6131;;870\n5276;Bord;100'));
    if ('error' in r) throw new Error(r.error);
    const after = applyEdits(base, r.edits);
    expect(after.products.find((p) => p.id === '6131')!.short).toBe('');
    expect(after.products.find((p) => p.id === '5276')!.short).toBe('Bord');
  });

  it('adds, edits and removes a product with a free art.nr', () => {
    const { edits, artnr } = addProduct(base, NO_EDITS);
    expect(artnr).toBe('ny1');
    const r = rowOf('ny1', edits);
    expect(r).toMatchObject({ added: true, placeholder: true, unit: 'stk', group: 'tilb.tilbehor', kind: 'counted' });
    const e2 = editRow(edits, r, { artnr: 'K100', product: 'Kaffemaskin', price: 900, group: 'tilb.tilbehor' });
    const c = applyEdits(base, e2);
    expect(c.products.find((p) => p.id === 'K100')).toMatchObject({ name: 'Kaffemaskin', group: 'tilb.tilbehor', variants: [{ artnr: 'K100', price: 900 }] });
    expect(artnrFree(c, '6130', 'K100')).toBe(false);
    expect(artnrFree(c, 'K101', 'K100')).toBe(true);
    expect(applyEdits(base, removeProduct(e2, 'K100')).products).toHaveLength(base.products.length);
  });

  it('CSV export and import round-trip prices', () => {
    const e = editRow(NO_EDITS, rowOf('5276'), { price: 525.5 });
    const csv = toCSV(catalogRows(applyEdits(base, e), e));
    expect(csv.startsWith('\ufeffVarenr;Navn;Kortnavn;Enhet;Gruppe;Undergruppe;Pris;Status')).toBe(true);
    expect(csv).toContain('5276;Ståbord sort, rund;;stk;Møbler;Bord;525,5;Plassholder');
    const r = importTable(base, NO_EDITS, parseTable(csv));
    if ('error' in r) throw new Error(r.error);
    expect(r.added).toBe(0);
    expect(rowOf('5276', r.edits)).toMatchObject({ price: 525.5, placeholder: false });
  });

  it('import adds unknown art.nr and skips rows without a price', () => {
    const t = parseTable('varenr\tbeskrivelse\tpris\nA1\t"Skilt; stort"\t1 250,00\nA2\tUten pris\t\n');
    expect(t[1]).toEqual(['A1', 'Skilt; stort', '1 250,00']);
    const r = importTable(base, NO_EDITS, t);
    if ('error' in r) throw new Error(r.error);
    expect(r).toMatchObject({ added: 1, updated: 0, skipped: 1 });
    expect(rowOf('A1', r.edits)).toMatchObject({ product: 'Skilt; stort', price: 1250, placeholder: false });
    expect(importTable(base, NO_EDITS, parseTable('navn;x\na;b'))).toEqual({ error: 'Fant ikke kolonnene varenr og pris' });
  });

  it('import puts a new product in the subgroup named, or its main group, else Tilbehør', () => {
    const r = importTable(base, NO_EDITS, parseTable('varenr;pris;gruppe;undergruppe\nB1;10;Møbler;Bord\nB2;10;Lyd og bilde;\nB3;10;Ukjent;\n'));
    if ('error' in r) throw new Error(r.error);
    expect(['B1', 'B2', 'B3'].map((a) => rowOf(a, r.edits).group)).toEqual(['mob.bord', 'av.skjermer', 'tilb.tilbehor']);
  });
});

describe('product changes read from this browser (readEdits)', () => {
  const added = (artnr: string, over: Record<string, unknown> = {}) => ({
    id: `own-${artnr}`,
    name: 'Egen vare',
    kind: 'counted',
    unit: 'stk',
    group: 'diverse',
    variants: [{ artnr, name: 'Egen vare', price: 100 }],
    ...over,
  });
  it('good changes come through unchanged', () => {
    const { edits } = addProduct(base, NO_EDITS, { name: 'Egen vare', price: 100 });
    const withPrice = { ...edits, variants: { '5276': { price: 900 } } };
    expect(readEdits(JSON.parse(JSON.stringify(withPrice)), base)).toEqual({ edits: withPrice, dropped: 0 });
  });
  it('another version, or no changes at all, is not read (kept aside whole)', () => {
    expect(readEdits({ version: 2, variants: {}, added: [] }, base)).toBeNull();
    expect(readEdits('tekst', base)).toBeNull();
    expect(readEdits({ version: 1, variants: {} }, base)).toBeNull();
  });
  it('a bad price, an unknown unit, a taken art.nr or a second variant are left out and counted', () => {
    const r = readEdits(
      {
        version: 1,
        variants: { '5276': { price: -5 }, '5186': { price: 300 }, '5903': { name: 7 } },
        added: [
          added('9001'),
          added('9002', { unit: 'kasse' }),
          added('5276'),
          added('9001'),
          added('9003', { variants: [] }),
          added('9004', { variants: [{ artnr: '9004', name: 'x', price: null }] }),
        ],
      },
      base,
    );
    expect(r?.edits.variants).toEqual({ '5186': { price: 300 } });
    expect(r?.edits.added.map((p) => p.variants[0].artnr)).toEqual(['9001']);
    expect(r?.dropped).toBe(7);
  });
});
