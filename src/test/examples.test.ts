// The calc on the 24 reference stands (examples.ts): each conclusion of the calc test 17.12.2026 as a named assertion,
// and one readable text per stand (quote lines, picking rows, key figures, foot plates, wires, posts) as a snapshot.
// Example prices only. A changed snapshot is either a bug or a change of rule that the PR names.
import { describe, expect, it } from 'vitest';
import { calc } from '../calc/calc';
import { quoteGroups } from '../calc/quoteLines';
import type { CalcResult } from '../calc/types';
import { DEFAULT_PRICING } from '../pricing/data';
import { dgTarget, orderDrag } from '../pricing/target';
import { pickRows } from '../ui/pages/workorder/pickRows';
import { EXAMPLES, example, type Example } from './examples';
import { STANDARD } from '../calc/grunnlag';

const NOT_BUILT = Object.values(import.meta.glob<string>('../../docs/ikke-bygget.md', { query: '?raw', import: 'default', eager: true }))[0];

const run = (e: Example): CalcResult => calc(e.v(), STANDARD, e.terms);
const res = new Map<string, CalcResult>();
/** The calc of reference stand `id`, run once. */
const of = (id: string) => {
  if (!res.has(id)) res.set(id, run(example(id)));
  return res.get(id)!;
};
const r2 = (n: number | null | undefined) => (n == null ? '—' : Math.round(n * 100) / 100);
/** The order cost that pulls the stand's DG under its target, or null (ui/editor/calc/Margin.tsx shows it). */
const dragOf = (r: CalcResult) => {
  const t = dgTarget(
    r.groups.flatMap((g) => g.lines),
    DEFAULT_PRICING.items,
    r.gross > 0 ? r.discount / r.gross : 0,
  );
  return orderDrag(
    r.margin.dg,
    r.margin.order.reduce((a, o) => a + o.cost, 0),
    r.margin.sum,
    t,
  );
};
const has = (pts: readonly (readonly [number, number])[], p: readonly [number, number]) =>
  pts.some((q) => Math.abs(q[0] - p[0]) < 1e-6 && Math.abs(q[1] - p[1]) < 1e-6);

/** The stand as text: what a seller and a montør see, and what holds it up. */
function describe_(e: Example, r: CalcResult): string {
  const out: string[] = [`${e.id} · ${e.name} · standvegger ${e.terms.payer}`];
  for (const g of quoteGroups(r.groups, DEFAULT_PRICING)) {
    out.push(`-- ${g.name}`);
    for (const l of g.lines)
      out.push(
        `  ${l.artnr} | ${l.name}${l.meta ? ` (${l.meta})` : ''} | ${l.qty} ${l.unit} = ${r2(l.sum)} | kost ${r2(l.cost)} | ${l.strategy}${l.placeholder ? ' *' : ''}${l.quote?.whole ? ` | hel duk ${l.quote.whole.join(', ')}` : ''}`,
      );
  }
  out.push(`arrangør ${r.organiser.sum}: ${r.organiser.lines.map((l) => `${l.artnr} ${l.qty}`).join(', ')}`);
  out.push(`sum ${r.sum} brutto ${r.gross} rabatt ${r.discount} dg ${r2(r.margin.dg)} ukjent ${r.margin.unknown} ordrekost under DG ${dragOf(r) ?? '—'}`);
  const k = r.keyFigures;
  out.push(`nøkkeltall areal ${k.area} vegg ${k.wallLm} takdrager ${k.beamLm} tekstil ${k.textileM2} stolper ${k.posts} tid ${JSON.stringify(k.time)}`);
  out.push(`fotplater ${JSON.stringify(r.wallSupports.map((w) => w.at))}`);
  out.push(`vaiere ${JSON.stringify(r.wires?.map((w) => w.at) ?? [])}`);
  out.push(`takdragerstolper ${JSON.stringify(r.posts)}`);
  for (const f of r.production.free)
    out.push(
      `ramme ${f.textileId} ${f.length} × ${f.H} hjørner ${+f.corners.from}${+f.corners.to} føtter ${f.supports.join(',')} stag ${f.braces.join(',')} vaiere ${f.wires ?? 0}`,
    );
  out.push('plukk:');
  for (const p of pickRows(r)) out.push(`  ${p.group} | ${p.code} | ${p.title}${p.detail ? ` | ${p.detail}` : ''} | ${p.qty}`);
  return out.join('\n');
}

describe('reference stands (calc test 17.12.2026)', () => {
  it('there are 24, with unique ids', () => {
    expect(EXAMPLES).toHaveLength(24);
    expect(new Set(EXAMPLES.map((e) => e.id)).size).toBe(24);
  });
  for (const e of EXAMPLES) it(`${e.id}: ${e.name}`, () => expect(describe_(e, of(e.id))).toMatchSnapshot());
});

describe('S5: a corner or T holds a wall by the weight of its leg (#449)', () => {
  // The 3 m wall from [1,2] to [4,2]; the leg from [4,2]. Its far end [4,2] needs a foot plate unless the leg holds it.
  const plateAtEnd = (id: string) =>
    has(
      of(id).wallSupports.map((w) => w.at),
      [4, 2],
    );
  it('a low wall 1090 with a 3 m leg holds (E5c: no foot plate at the end)', () => expect(plateAtEnd('E5c')).toBe(false));
  it('a low wall 1090 with a 1 m leg does not hold (E5d: a foot plate at the end)', () => expect(plateAtEnd('E5d')).toBe(true));
  it('a low wall 1090 with a 1.5 m leg holds (E5e)', () => expect(plateAtEnd('E5e')).toBe(false));
  it('a 250 leg of standard height does not hold (E5f)', () => expect(plateAtEnd('E5f')).toBe(true));
  it('a 2040 wall with a 1 m leg holds (E5g)', () => expect(plateAtEnd('E5g')).toBe(false));
});

describe('X14: tall textile work (#449)', () => {
  const r = () => of('E13');
  it('fabric lines 8040–8042 on a 4040 frame are worked up to its top, 4040, over the walls', () => {
    const fabric = r()
      .groups.flatMap((g) => g.lines)
      .filter((l) => /^804[0-2]$/.test(l.artnr));
    expect(fabric.length).toBeGreaterThan(0);
    for (const l of fabric) expect(l.top).toBe(4040);
  });
  it('the lift is in the order cost', () => expect(r().margin.order.some((o) => /lift/i.test(o.name))).toBe(true));
});

describe('X23: whole fabric over a T (#449)', () => {
  it('is a side of its own under the textile wall, never a line of its own (E14)', () => {
    const q = quoteGroups(of('E14').groups, DEFAULT_PRICING).flatMap((g) => g.lines);
    expect(q.some((l) => l.quote?.whole?.length)).toBe(true);
    expect(q.filter((l) => /^804\d$/.test(l.artnr) && l.name.startsWith('Hel duk'))).toEqual([]);
  });
});

describe('whole kroner on the quote (#449)', () => {
  for (const e of EXAMPLES)
    it(`${e.id}: every line sum is whole, and the quote lines add up to the total`, () => {
      const r = of(e.id);
      const q = quoteGroups(r.groups, DEFAULT_PRICING).flatMap((g) => g.lines);
      for (const l of q) expect(Number.isInteger(l.sum), `${l.artnr} ${l.sum}`).toBe(true);
      expect(q.reduce((a, l) => a + l.sum, 0)).toBe(r.gross);
    });
});

describe('order cost under DG (#451)', () => {
  it('shows where the stand reaches its target without it (E13)', () => expect(dragOf(of('E13'))).toBeGreaterThan(0));
  it('not where the lines are under their target anyway (E10)', () => expect(dragOf(of('E10'))).toBeNull());
  it('not where the stand misses its target without it too (E1)', () => expect(dragOf(of('E1'))).toBeNull());
});

describe('counted items have no cost yet (#449, docs/ikke-bygget.md)', () => {
  it('E10: power and AV are priced, without cost or time, and counted as unknown in the margin', () => {
    const r = of('E10');
    const counted = r.groups.flatMap((g) => g.lines).filter((l) => l.artnr === '7010' || l.artnr === '7100');
    expect(counted.map((l) => l.artnr).sort()).toEqual(['7010', '7100']);
    for (const l of counted) expect(l.cost).toBeNull();
    expect(r.margin.unknown).toBeGreaterThan(0);
  });
  it('the not-built list still says so', () => {
    expect(NOT_BUILT).toMatch(/Kost og tid for produkter som ikke tegnes \(strøm, lys, AV/);
  });
});

describe('who pays the stand walls', () => {
  it('the organiser pays in E1, the exhibitor in E1b', () => {
    expect(of('E1').organiser.sum).toBeGreaterThan(0);
    expect(of('E1b').organiser.sum).toBe(0);
  });
});
