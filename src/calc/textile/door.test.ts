import { describe, expect, it } from 'vitest';
import { createVariant } from '../../domain/variant';
import { carryDoors, placeTextileDoor, removeTextileDoor, textileDoors } from '../../domain/textile/door';
import { groupOf, moveTextileGroup } from '../../domain/joints';
import type { Variant } from '../../domain/types';
import { RULES } from '../../rules/rules';
import { calc } from '../calc';
import { quoteLines } from '../quoteLines';
import { textileRows } from './production';
import { STANDARD } from '../grunnlag';

const EXHIBITOR = { payer: 'utstiller', ral: '9010' } as const;
const run = (v: Variant) => calc(v, STANDARD, EXHIBITOR);
const base = createVariant('A', { width: 10, depth: 8, type: 'island' });
const wall: Variant = { ...base, textiles: [{ id: 'f1', from: [1, 2], to: [5, 2] }] };
const placed = (v: Variant, q: [number, number] = [2.5, 2.1], step: 'metre' | 'standard' | 'free' = 'metre') => {
  const r = placeTextileDoor(v, RULES, 'f1', q, step);
  if ('error' in r) throw new Error(r.error.kode);
  return r.v;
};

describe('Byggeregel X21: tekstildør', () => {
  it('turns toward the pointer dragged out from the press, as a Flex door: side and the half of the opening', () => {
    const turned = (aim: [number, number]) => {
      const r = placeTextileDoor(wall, RULES, 'f1', [2.5, 2], 'metre', aim);
      if ('error' in r) throw new Error(r.error.kode);
      const { swing, hinge } = r.v.textileDoors![0];
      return { swing, hinge };
    };
    // Module 2–3, opening 2,02–2,98: under 0,15 m from the line the defaults, else the side and the jamb of the pointer's half
    expect(turned([2.2, 2.1])).toEqual({ swing: 1 });
    expect(turned([2.2, 2.6])).toEqual({ swing: 1 });
    expect(turned([2.2, 1.4])).toEqual({ swing: -1 });
    expect(turned([2.8, 1.4])).toEqual({ swing: -1, hinge: -1 });
    // Where it goes is the press, not the pointer
    const r = placeTextileDoor(wall, RULES, 'f1', [2.5, 2], 'metre', [4, 1]);
    expect('error' in r ? null : [r.a, r.b]).toEqual([
      [2.02, 2],
      [2.98, 2],
    ]);
  });
  it('splits the wall at the door: two runs with the door, a section of its own, between', () => {
    const v = placed(wall);
    expect(v.textiles.map((t) => [t.from, t.to])).toEqual([
      [
        [1, 2],
        [2, 2],
      ],
      [
        [3, 2],
        [5, 2],
      ],
    ]);
    const [d] = textileDoors(v);
    expect(d).toMatchObject({ a: [2.02, 2], b: [2.98, 2] });
    expect(d.door).toEqual({ id: 'td1', from: [2, 2], to: [3, 2], swing: 1 });
    expect(d.jambs.map((j) => [j.run.id, j.end, j.corner])).toEqual([
      ['f1', 'to', false],
      [v.textiles[1].id, 'from', false],
    ]);
  });
  it('the side frames end exactly at the opening; leaf and header are 43TX frames with hinges and bolts', () => {
    const res = run(placed(wall));
    const [l, r] = res.production.free;
    // Drawn 1 m and 2 m: in 20 mm at the free ends (X8), half a profile past the drawn point at the door, the end
    // upright centred on it as a Flex post (1000 c/c)
    expect([l.length, r.length]).toEqual([1000, 2000]);
    const [d] = res.production.doors;
    expect(d.leaf).toMatchObject({ W: 950, H: 2090, bottom: 20 });
    expect(d.header).toMatchObject({ W: 960, H: 420, bottom: 2120 });
    expect(d.leaf.parts.loose).toContainEqual(['400', 2]);
    expect(d.header.parts.loose).toEqual(
      expect.arrayContaining([
        ['617', 4],
        ['bolt-m8-tbd', 4],
        ['505', 4],
      ]),
    );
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
  it('a print file per face of leaf and header, from the wall it was put in; an inside without textile has none (X20)', () => {
    const v = placed({ ...wall, textiles: [{ ...wall.textiles[0], b: { fill: 'none' } }] });
    expect(v.textileDoors![0].b).toEqual({ fill: 'none' });
    const rows = textileRows(run(v).production).map((r) => r.pos);
    expect(rows).toEqual(expect.arrayContaining(['TD1dA', 'TD1oA']));
    expect(rows).not.toContain('TD1dB');
  });
  it('is a section of its own: its decor changes on its own, not with the walls (Bjørn 8.12.2026)', () => {
    const v = placed(wall);
    const own: Variant = { ...v, textileDoors: [{ ...v.textileDoors![0], a: { fill: 'print', motif: 'm1' } }] };
    const [d] = run(own).production.doors;
    expect(d.faces.filter((f) => f.face === 'a').map((f) => f.motif)).toEqual(['m1', 'm1']);
    expect(own.textiles.every((t) => !t.a)).toBe(true);
  });
  it('the two runs move as one group through the door, and taking the door away joins them again', () => {
    const v = placed(wall);
    expect(groupOf(v, { kind: 'textile', id: 'f1' }).textiles).toHaveLength(2);
    const back = removeTextileDoor(v, textileDoors(v)[0].id);
    expect(back.textiles).toEqual([{ id: 'f1', from: [1, 2], to: [5, 2] }]);
  });
  it('goes with its walls: moved with the group, or one wall stretched away from it (carryDoors)', () => {
    const v = placed(wall);
    const moved = moveTextileGroup(v, RULES, 'f1', 0, 1)!;
    expect(moved.textileDoors!.map((d) => [d.from, d.to])).toEqual([
      [
        [2, 3],
        [3, 3],
      ],
    ]);
    // The first wall drawn shorter from its far end: the door stays, the wall still ends at it
    const kept = carryDoors(v, { ...v, textiles: v.textiles.map((t) => (t.id === 'f1' ? { ...t, from: [1.5, 2] as [number, number] } : t)) });
    expect(kept.textileDoors![0].from).toEqual([2, 2]);
    // Its door end pulled back with nothing else there: the door goes along
    const pulled = carryDoors(v, { ...v, textiles: v.textiles.filter((t) => t.id !== 'f1').concat({ id: 'f1', from: [1, 2], to: [1.5, 2] }) });
    expect(pulled.textileDoors![0]).toMatchObject({ from: [1.5, 2], to: [2.5, 2] });
  });
  it('refused where a side would be shorter than the shortest wall, or the wall is too low', () => {
    expect(placeTextileDoor({ ...wall, textiles: [{ id: 'f1', from: [1, 2], to: [2.2, 2] }] }, RULES, 'f1', [1.6, 2])).toHaveProperty('error');
    expect(placeTextileDoor({ ...wall, textiles: [{ ...wall.textiles[0], height: 2 }] }, RULES, 'f1', [2.5, 2])).toHaveProperty('error');
  });
});
