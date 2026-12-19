import { describe, expect, it } from 'vitest';
import type { CalcGroup, CalcLine } from '../../../calc/types';
import { arrange, compare, compareKey, quoteRows, VIEWS } from './view';

const line = (name: string, sum: number, more: Partial<CalcLine> = {}) =>
  ({ name, artnr: name, sum, qty: 1, unit: 'stk', placeholder: false, cost: 1, ...more }) as CalcLine;
const groups = [
  { id: 'vegg', name: 'Vegger', sum: 60, cost: 0, lines: [line('Vegg', 40), line('Dør', 20, { placeholder: true })] },
  { id: 'gulv', name: 'Gulv', sum: 40, cost: 0, lines: [line('Teppe', 40, { cost: null })] },
] as CalcGroup[];

describe('kalkyle panel: order and filter', () => {
  it('by group keeps the groups and their order, with shares of the whole sum', () => {
    const r = arrange(groups, 'gruppe');
    expect(r.kind === 'groups' && r.groups.map((g) => [g.name, g.share])).toEqual([
      ['Vegger', 0.6],
      ['Gulv', 0.4],
    ]);
  });
  it('by price: largest first, ties by name; by name: alphabetical (Norwegian)', () => {
    const p = arrange(groups, 'pris');
    expect(p.kind === 'lines' && p.lines.map((l) => l.line.name)).toEqual(['Teppe', 'Vegg', 'Dør']);
    const n = arrange(groups, 'navn');
    expect(n.kind === 'lines' && n.lines.map((l) => l.line.name)).toEqual(['Dør', 'Teppe', 'Vegg']);
  });
  it('a filter keeps the shares of the whole sum and drops groups left empty', () => {
    const r = arrange(groups, 'gruppe', 'plassholder');
    expect(r.kind === 'groups' && r.groups.map((g) => [g.name, g.lines.map((l) => [l.line.name, l.share])])).toEqual([['Vegger', [['Dør', 0.2]]]]);
    const c = arrange(groups, 'pris', 'utenKost');
    expect(c.kind === 'lines' && c.lines.map((l) => l.line.name)).toEqual(['Teppe']);
  });
  it('the customer never sees cost, internal numbers, articles or the organiser', () => {
    expect(VIEWS.kunde).toMatchObject({ cost: false, internal: false, articles: false, organiser: false, warnings: false });
  });
  it('compares with another variant per group and line, and names what only the other has', () => {
    const other = [
      { id: 'vegg', name: 'Vegger', sum: 70, cost: 0, lines: [line('Vegg', 50), line('Hylle', 20)] },
      { id: 'tekstil', name: 'Profilering', sum: 30, cost: 0, lines: [line('Tekstil', 30)] },
    ] as CalcGroup[];
    const c = compare(groups, 100, { name: 'B', groups: other, sum: 100 });
    expect(c.sum).toBe(0);
    expect([...c.groups]).toEqual([
      ['vegg', -10],
      ['gulv', 40],
    ]);
    expect(c.lines.get(compareKey(line('Vegg', 0)))).toBe(-10);
    expect(c.lines.get(compareKey(line('Dør', 0)))).toBe(20);
    expect(c.missingGroups).toEqual([{ id: 'tekstil', name: 'Profilering', sum: 30 }]);
    expect(c.missingLines.get('vegg')!.map((l) => l.name)).toEqual(['Hylle']);
  });
  it('a textile wall is one row, its frame and textile the parts under it, as on the quote', () => {
    const frame = line('Tekstilramme, leie, 3970 × 2540 mm', 3896, { quote: { key: 't:3970', name: 'Tekstilvegg 3970 × 2540 mm', lead: true } });
    const textile = line('Tekstil med trykk', 4464, { qty: 10.1, unit: 'm²', quote: { key: 't:3970', name: 'Tekstilvegg 3970 × 2540 mm', lead: false } });
    const other = line('Tekstilramme, leie, 1970 × 2540 mm', 2592, { quote: { key: 't:1970', name: 'Tekstilvegg 1970 × 2540 mm', lead: true } });
    const rows = quoteRows([frame, other, textile]);
    expect(rows.map((r) => [r.line.name, r.line.sum, r.line.qty, r.line.unit, r.parts?.map((p) => p.name)])).toEqual([
      ['Tekstilvegg 3970 × 2540 mm', 8360, 1, 'stk', ['Tekstilramme, leie, 3970 × 2540 mm', 'Tekstil med trykk']],
      ['Tekstilramme, leie, 1970 × 2540 mm', 2592, 1, 'stk', undefined],
    ]);
    const g = [{ id: 'prof', name: 'Profilering', sum: 10952, cost: 0, lines: [frame, other, textile] }] as CalcGroup[];
    const p = arrange(g, 'pris');
    expect(p.kind === 'lines' && p.lines.map((x) => x.line.name)).toEqual(['Tekstilvegg 3970 × 2540 mm', 'Tekstilramme, leie, 1970 × 2540 mm']);
    expect(compareKey(rows[0].line)).toBe(compareKey(frame));
  });
});
