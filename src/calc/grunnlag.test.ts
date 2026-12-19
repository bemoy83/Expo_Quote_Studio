// The grunnlag (calc/grunnlag.ts): the calc runs on what it is given, never on global rules.
import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG } from '../catalog/defaultCatalog';
import { EXAMPLE_BASIS } from '../cost/basis';
import { withValues, basisFields } from '../cost/fields';
import { MEASURES } from '../rules/measures';
import { RULES } from '../rules/rules';
import { example } from '../test/examples';
import { calc } from './calc';
import { grunnlag, hasMeasures, STANDARD, SYSTEM_CODE, withCatalog, withCostBasis, withRules } from './grunnlag';

const SRC = import.meta.glob<string>(['./**/*.ts', '../domain/**/*.ts', '../cost/**/*.ts', '!../**/*.test.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

describe('grunnlag', () => {
  it('no file in calc/, domain/ or cost/ reads the global rules: they come in as a parameter (only grunnlag.ts makes the standard)', () => {
    const reads = Object.entries(SRC)
      .filter(([, text]) => /import\s*\{[^}]*\bRULES\b[^}]*\}\s*from/.test(text))
      .map(([path]) => path)
      .filter((path) => path !== './grunnlag.ts');
    expect(Object.keys(SRC).filter((p) => p.startsWith('../domain/')).length).toBeGreaterThan(50);
    expect(Object.keys(SRC)).toContain('../cost/itemDefs.ts');
    expect(reads).toEqual([]);
  });

  it('a changed grunnlag changes the figures, the standard one gives the old (E2: støttedrager from 3 m free span, T7)', () => {
    const v = example('E2').v();
    const r = STANDARD.rules;
    const before = calc(v, STANDARD).sum;
    const other = withRules(STANDARD, { ...r, beam: { ...r.beam, supportSpan: 3 } });
    expect(calc(v, other).sum).toBeGreaterThan(before);
    expect(calc(v, STANDARD).sum).toBe(before);
  });

  it('a changed production assumption reaches the textile (E3: textile wall height in frame)', () => {
    const v = example('E3').v();
    const r = STANDARD.rules;
    const lower = withRules(STANDARD, { ...r, textile: { ...r.textile, inFrame: { ...r.textile.inFrame, wallH: 2300 } } });
    expect(calc(v, lower).sum).toBeLessThan(calc(v, STANDARD).sum);
  });

  it('a new rule set, catalog or kostgrunnlag is a new grunnlag with a new code; the same one is kept', () => {
    const r = STANDARD.rules;
    const rules = withRules(STANDARD, { ...r, beam: { ...r.beam, max: 5 } });
    const catalog = withCatalog(STANDARD, { ...DEFAULT_CATALOG, products: DEFAULT_CATALOG.products.slice(1) });
    const f = basisFields(EXAMPLE_BASIS, RULES).find((x) => x.path === 'parametere.labour.baseRate')!;
    const b = withValues(EXAMPLE_BASIS, [{ field: f, value: f.value * 1.2 }], { version: 'test', date: EXAMPLE_BASIS.date });
    if (!b.ok) throw new Error(b.error);
    const basis = withCostBasis(STANDARD, b.basis);
    const codes = [STANDARD, rules, catalog, basis].map((g) => g.code);
    expect(new Set(codes).size).toBe(4);
    expect(basis.pricing).not.toBe(STANDARD.pricing);
    expect(withRules(STANDARD, r)).toBe(STANDARD);
    expect(withCatalog(STANDARD, STANDARD.catalog)).toBe(STANDARD);
    expect(withCostBasis(STANDARD, STANDARD.costBasis)).toBe(STANDARD);
    // The same parts give the same code, and it says which Foga recipes and system measures it was made with
    expect(STANDARD.code.endsWith(`-${SYSTEM_CODE}`)).toBe(true);
    expect(grunnlag({ rules: RULES, catalog: DEFAULT_CATALOG, costBasis: EXAMPLE_BASIS }).code).toBe(STANDARD.code);
  });

  it('rules with other system measures than the sketch is drawn in are refused (rules/measures.ts)', () => {
    expect(hasMeasures(RULES)).toBe(true);
    const deeper = { ...RULES, textile: { ...RULES.textile, depth: MEASURES.textile.depth + 0.01 } };
    const wider = { ...RULES, wall: { ...RULES.wall, span: { ...RULES.wall.span, max: 1.2 } } };
    for (const r of [deeper, wider]) {
      expect(hasMeasures(r)).toBe(false);
      expect(() => withRules(STANDARD, r)).toThrow(/systemmål/);
    }
  });
});
