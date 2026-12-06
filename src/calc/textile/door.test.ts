import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG } from '../../catalog/defaultCatalog';
import { createVariant } from '../../domain/variant';
import { placeTextileDoor, removeTextileDoor, textileDoors } from '../../domain/textile/door';
import { groupOf } from '../../domain/joints';
import type { Variant } from '../../domain/types';
import { RULES } from '../../rules/rules';
import { calc } from '../calc';
import { quoteLines } from '../quoteLines';
import { textileRows } from './production';

const EXHIBITOR = { payer: 'utstiller', ral: '9010' } as const;
const run = (v: Variant) => calc(v, RULES, DEFAULT_CATALOG, EXHIBITOR);
const base = createVariant('A', { width: 10, depth: 8, type: 'island' });
const wall: Variant = { ...base, textiles: [{ id: 'f1', from: [1, 2], to: [5, 2] }] };
const placed = (v: Variant, q: [number, number] = [2.5, 2.1], step: 'metre' | 'standard' | 'free' = 'metre') => {
  const r = placeTextileDoor(v, RULES, 'f1', q, step);
  if ('error' in r) throw new Error(r.error);
  return r.v;
};

describe('Byggeregel X21: tekstildør', () => {
  it('turns toward the pointer dragged out from the press, as a Flex door: side and the half of the opening', () => {
    const turned = (aim: [number, number]) => {
      const r = placeTextileDoor(wall, RULES, 'f1', [2.5, 2], 'metre', aim);
      if ('error' in r) throw new Error(r.error);
      return r.v.textiles[0].doors;
    };
    // Module 2–3, opening 2,02–2,98: under 0,15 m from the line the defaults, else the side and the jamb of the pointer's half
    expect(turned([2.2, 2.1])).toEqual([{ end: 'to', swing: 1 }]);
    expect(turned([2.2, 2.6])).toEqual([{ end: 'to', swing: 1 }]);
    expect(turned([2.2, 1.4])).toEqual([{ end: 'to', swing: -1 }]);
    expect(turned([2.8, 1.4])).toEqual([{ end: 'to', swing: -1, hinge: -1 }]);
    // Where it goes is the press, not the pointer
    const r = placeTextileDoor(wall, RULES, 'f1', [2.5, 2], 'metre', [4, 1]);
    expect('error' in r ? null : [r.a, r.b]).toEqual([[2.02, 2], [2.98, 2]]);
  });
  it('splits the wall at the door: two runs with the opening between, the door on the first', () => {
    const v = placed(wall);
    expect(v.textiles.map((t) => [t.from, t.to])).toEqual([
      [[1, 2], [2, 2]],
      [[3, 2], [5, 2]],
    ]);
    const [d] = textileDoors(v);
    expect(d).toMatchObject({ a: [2.02, 2], b: [2.98, 2], other: { id: v.textiles[1].id } });
    expect(d.door.swing).toBe(1);
  });
  it('the side frames end exactly at the opening; leaf and header are 43TX frames with hinges and bolts', () => {
    const res = run(placed(wall));
    const [l, r] = res.production.free;
    // Drawn 1 m and 2 m: in 15 mm at the free ends (X8), half a profile past the drawn point at the door, the end
    // upright centred on it as a Flex post (1000 c/c)
    expect([l.length, r.length]).toEqual([1005, 2005]);
    const [d] = res.production.doors;
    expect(d.leaf).toMatchObject({ W: 950, H: 2090, bottom: 20 });
    expect(d.header).toMatchObject({ W: 960, H: 420, bottom: 2120 });
    expect(d.leaf.parts.loose).toContainEqual(['400', 2]);
    expect(d.header.parts.loose).toEqual(expect.arrayContaining([['617', 4], ['bolt-m8-tbd', 4], ['505', 4]]));
    const tx = res.bom.lines.filter((l) => l.group === 'prof.tekstil');
    expect(tx.find((x) => x.artnr === '876 400 22')).toMatchObject({ qty: 2 });
    expect(tx.find((x) => x.artnr === '876 505 22')).toMatchObject({ qty: 4 });
  });
  it('the standard set has its catalog price; a taller header is priced by the engine', () => {
    const res = run(placed(wall));
    const line = res.groups.flatMap((g) => g.lines).find((x) => x.artnr === '8050')!;
    expect(line).toMatchObject({ qty: 1, price: 3200 });
    const q = quoteLines(res.groups.find((g) => g.id === 'prof')!.lines).find((x) => x.name === 'Tekstildør med overstykke');
    expect(q).toBeDefined();
    const tall = run(placed({ ...wall, textiles: [{ ...wall.textiles[0], height: 3.04 }] }));
    expect(tall.production.doors[0].header.H).toBe(920);
    const t = tall.groups.flatMap((g) => g.lines).find((x) => x.artnr === '8051')!;
    expect(t.qty).toBe(1);
    expect(t.price).toBeGreaterThan(0);
  });
  it('a print file per face of leaf and header; an inside without textile has none (X20)', () => {
    const v = placed({ ...wall, textiles: [{ ...wall.textiles[0], b: { fill: 'none' } }] });
    const rows = textileRows(run(v).production).map((r) => r.pos);
    expect(rows).toEqual(expect.arrayContaining(['T1dA', 'T1oA']));
    expect(rows).not.toContain('T1dB');
  });
  it('the two runs move as one group through the door, and taking the door away joins them again', () => {
    const v = placed(wall);
    expect(groupOf(v, { kind: 'textile', id: 'f1' }).textiles).toHaveLength(2);
    const back = removeTextileDoor(v, textileDoors(v)[0].id);
    expect(back.textiles).toEqual([{ id: 'f1', from: [1, 2], to: [5, 2] }]);
  });
  it('refused where a side would be shorter than the shortest wall, or the wall is too low', () => {
    expect(placeTextileDoor({ ...wall, textiles: [{ id: 'f1', from: [1, 2], to: [2.2, 2] }] }, RULES, 'f1', [1.6, 2])).toHaveProperty('error');
    expect(placeTextileDoor({ ...wall, textiles: [{ ...wall.textiles[0], height: 2 }] }, RULES, 'f1', [2.5, 2])).toHaveProperty('error');
  });
});
