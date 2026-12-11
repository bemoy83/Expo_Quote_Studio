// Byggeregler V18, V19, V20, V21, V22 (Bjørn 27.11.2026): a raised wall is a 94 in stock length joined onto every post with a
// 609, the old top rail 92 as the middle rail, a 292 top rail and an upper felt in its own plate. Sold per metre on a
// line of its own, priced by the cost engine, always the exhibitor's.
import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG } from '../catalog/defaultCatalog';
import { paintWalls } from '../domain/edit';
import { setWallTop } from '../domain/raise';
import { addRoom } from '../domain/rooms';
import type { StandWallTerms, Variant } from '../domain/types';
import { createVariant } from '../domain/variant';
import { BOM_GROUP, bom } from '../foga/engine';
import { bomSizes } from '../foga/fromVariant';
import { raisePlate } from '../foga/plates';
import { RECIPES } from '../foga/recipes';
import { DEFAULT_PRICING, ITEM } from '../pricing/data';
import { raiseTop, RULES } from '../rules/rules';
import { calc } from './calc';

const EXHIBITOR = { payer: 'utstiller', ral: '9010' } as const;
const ORGANISER = { payer: 'arrangør', ral: '9010' } as const;
const item = (id: string) => DEFAULT_PRICING.items.get(id)!;
const raise = (v: Variant, id: (w: Variant['walls'][number]) => boolean, len: number): Variant => ({ ...v, walls: v.walls.map((w) => (id(w) ? { ...w, top: raiseTop(len) } : w)) });
const lines = (v: Variant, terms: StandWallTerms = EXHIBITOR) => calc(v, RULES, DEFAULT_CATALOG, terms).groups.flatMap((g) => g.lines);

// An island with one inner wall of 3 m (3 modules, 4 posts), raised 540
const island = paintWalls(createVariant('A', { width: 6, depth: 6, type: 'island' }), [1, 2], [4, 2]);
const raised = raise(island, () => true, 540);

describe('V18 the parts of a raised wall', () => {
  const b = bom(calc(raised, RULES, DEFAULT_CATALOG, EXHIBITOR).foga, RECIPES, bomSizes(RULES));
  const named = (s: string) => b.lines.find((l) => l.name.startsWith(s));

  it('joins a 94 of the stock length onto every post with a 609', () => {
    expect(named('Stolpeskjøt 94, 540 mm, med 609')).toMatchObject({ qty: 4, group: BOM_GROUP.posts, preassembled: true });
  });

  it('keeps the old rails and plates and adds a 292 top rail per module', () => {
    expect(named('Toppskinne 92, 960 mm')!.qty).toBe(3);
    expect(named('Toppskinne 292, 960 mm, med 600')!).toMatchObject({ qty: 3, detail: expect.stringContaining('4 × 600') });
  });

  it('V25: a 2490 raise is a whole wall on top, 91 over the joint and 92 on top, no 292', () => {
    const full = bom(calc(raise(island, () => true, 2490), RULES, DEFAULT_CATALOG, EXHIBITOR).foga, RECIPES, bomSizes(RULES));
    const n = (s: string) => full.lines.filter((l) => l.name.startsWith(s)).reduce((a, l) => a + l.qty, 0);
    expect(n('Toppskinne 92, 960 mm')).toBe(6);
    expect(n('Bunnskinne 91, 960 mm')).toBe(6);
    expect(n('Toppskinne 292')).toBe(0);
    expect(full.lines.find((l) => l.detail === '976 × 2440 mm · øvre felt')!.qty).toBe(3);
  });

  it('V20: the upper plate is the 94 less the 292, plus 16 into the rails (V24)', () => {
    const p = raisePlate({ plate: '9010', len: 540 }, RECIPES, bomSizes(RULES));
    expect([p.w, p.h]).toEqual([976, 476]);
    expect(b.lines.find((l) => l.detail === '976 × 476 mm · øvre felt')!.qty).toBe(3);
    // A shorter module's upper plate is narrower, as its wall plate (V1); a 2490 raise takes the whole standard plate (V25)
    expect(raisePlate({ plate: '9010', len: 2490, cc: 500 }, RECIPES, bomSizes(RULES))).toMatchObject({ w: 476, h: 2440 });
  });

  it('the top is 2540 plus the stock length', () => {
    expect(RULES.wall.raise.lengths.map((l) => raiseTop(l))).toEqual([3080, 3580, 4080, 4580, 5030]);
  });

  it('a wall not raised has none of it', () => {
    const plain = bom(calc(island, RULES, DEFAULT_CATALOG, EXHIBITOR).foga, RECIPES, bomSizes(RULES));
    expect(plain.lines.some((l) => l.name.startsWith('Stolpeskjøt') || l.name.startsWith('Toppskinne 292'))).toBe(false);
  });
});

describe('V22 the raise on the quote', () => {
  it('is a line per metre, priced from what is built', () => {
    const line = lines(raised).find((l) => l.artnr === '6124-540')!;
    expect(line).toMatchObject({ qty: 3, unit: 'lm', strategy: 'sum', payer: 'utstiller' });
    const plate = raisePlate({ plate: '', len: 540 }, RECIPES, bomSizes(RULES));
    const cost = item(ITEM.raisePost(540)).cost * 4 + (item(ITEM.rail('292', 960)).cost + item(ITEM.plate(plate.w, plate.h)).cost + item(ITEM.raiseModule).cost) * 3;
    expect(line.cost!).toBeCloseTo(cost);
    // The wall line below is as before
    expect(lines(raised).find((l) => l.artnr === '6120-9010')!.sum).toBe(lines(island).find((l) => l.artnr === '6120-9010')!.sum);
  });

  it('a higher raise costs more', () => {
    const higher = lines(raise(island, () => true, 2040)).find((l) => l.artnr === '6124-2040')!;
    expect(higher.price).toBeGreaterThan(lines(raised).find((l) => l.artnr === '6124-540')!.price);
  });

  it('is the exhibitor’s, also on the organiser’s stand wall', () => {
    const corner = createVariant('A', { width: 4, depth: 3, type: 'corner' });
    const back = raise(corner, (w) => w.id.startsWith('side-') && w.from[1] === 0 && w.to[1] === 0, 540);
    const all = lines(back, ORGANISER);
    const line = all.find((l) => l.artnr === '6124-540')!;
    expect(line).toMatchObject({ qty: 4, payer: 'utstiller' });
    // The organiser's own wall line is unchanged
    const organiser = calc(back, RULES, DEFAULT_CATALOG, ORGANISER);
    const before = calc(corner, RULES, DEFAULT_CATALOG, ORGANISER);
    expect(organiser.organiser).toEqual(before.organiser);
  });
});

describe('V21 a step between two heights', () => {
  it('the post between them is joined with the higher', () => {
    const two = paintWalls(paintWalls(createVariant('A', { width: 8, depth: 6, type: 'island' }), [1, 2], [4, 2]), [4, 2], [6, 2]);
    const [a, b] = two.walls.map((w) => w.id);
    const stepped = raise(raise(two, (w) => w.id === a, 540), (w) => w.id === b, 1040);
    expect(calc(stepped, RULES, DEFAULT_CATALOG, EXHIBITOR).foga.raises!.posts).toEqual([
      { len: 1040, qty: 3 },
      { len: 540, qty: 3 },
    ]);
  });
});

describe('cost rule 6: the lift', () => {
  it('a raised wall rents a sakselift by the hour, in the cost and never on the quote', () => {
    const res = calc(raise(island, () => true, 1040), RULES, DEFAULT_CATALOG, EXHIBITOR);
    const high = res.groups.flatMap((g) => g.lines).filter((l) => (l.top ?? 0) > DEFAULT_PRICING.height.limit);
    const minutes = high.reduce((a, l) => a + (l.time.montering ?? 0) + (l.time.demontering ?? 0), 0);
    const hours = Math.ceil(minutes / 60);
    expect(res.margin.order.find((o) => o.id === 'lift')).toEqual({ id: 'lift', name: `Sakselift ${hours} t`, cost: hours * 967 });
    expect(res.groups.flatMap((g) => g.lines).some((l) => l.name.includes('lift'))).toBe(false);
  });

  it('work up there takes × the factor: the extra minutes are on the line, in its cost, price and time', () => {
    const at = (len: number) => lines(raise(island, () => true, len)).find((l) => l.artnr === `6124-${len}`)!;
    const high = at(1040);
    const extra = high.uses!.find((u) => u.id === ITEM.heightMontering)!.qty;
    const base = high.time.montering! - extra;
    expect(extra).toBeCloseTo(base * (DEFAULT_PRICING.height.factor - 1), 1);
    expect(high.uses!.some((u) => u.id === ITEM.heightDemontering)).toBe(true);
    // At 3080, not over the limit: no extra
    expect(at(540).uses!.some((u) => u.id === ITEM.heightMontering)).toBe(false);
  });

  it('nothing above 3080 mm, no lift: a wall to 3080 counts as 3 m (Bjørn 27.11.2026)', () => {
    expect(calc(island, RULES, DEFAULT_CATALOG, EXHIBITOR).margin.order.some((o) => o.id === 'lift')).toBe(false);
    expect(calc(raised, RULES, DEFAULT_CATALOG, EXHIBITOR).margin.order.some((o) => o.id === 'lift')).toBe(false);
  });
});

describe('V18 a room side is raised like any other wall', () => {
  it('gets its own raise line, priced as a wall', () => {
    const room = addRoom(createVariant('B', { width: 6, depth: 6, type: 'island' }), { x: 1, y: 1, w: 3, d: 2 })!;
    const up = setWallTop(room, room.walls.find((w) => w.from[1] === 1 && w.to[1] === 1)!.id, 3080);
    expect(lines(up).find((l) => l.artnr === '6124-540')!.qty).toBeCloseTo(3);
  });
});

describe('V20 a coloured upper plate toward a neighbour', () => {
  // Row 6 × 3: the back stand wall is on the neighbour's boundary (N1)
  const row = createVariant('A', { width: 6, depth: 3, type: 'row' });
  const back = (v: Variant, plate?: string) => {
    const r = setWallTop(v, 'side-back', 3080);
    return plate ? { ...r, walls: r.walls.map((w) => (w.id === 'side-back' ? { ...w, plate } : w)) } : r;
  };
  const raiseLine = (v: Variant) => lines(v).find((l) => l.artnr === '6124-540')!;
  const upper = (v: Variant) => bom(calc(v, RULES, DEFAULT_CATALOG, EXHIBITOR).foga, RECIPES, bomSizes(RULES)).lines.filter((l) => l.detail.includes('øvre felt'));
  const qty = (ls: ReturnType<typeof upper>) => ls.reduce((a, l) => a + l.qty, 0);

  it('in the organiser’s colour: one plate per felt, no swap', () => {
    const v = back(row);
    expect(qty(upper(v))).toBe(6);
    expect(raiseLine(v).meta).toBe('+540 mm');
    expect(raiseLine(v).uses?.some((u) => u.id === ITEM.plateSwap)).toBe(false);
  });

  it('in another colour: the organiser’s plate back to back with it toward the neighbour, a plate swap each', () => {
    const v = back(row, '3020');
    const ls = upper(v);
    expect(qty(ls)).toBe(12);
    expect(qty(ls.filter((l) => l.ral === '9010'))).toBe(6);
    expect(qty(ls.filter((l) => l.ral === '3020'))).toBe(6);
    expect(raiseLine(v).meta).toBe('+540 mm · 6 felt rygg i rygg mot nabo');
    expect(raiseLine(v).uses?.find((u) => u.id === ITEM.plateSwap)?.qty).toBe(6);
  });

  it('an inner wall far from the boundary keeps its one coloured plate', () => {
    const v = setWallTop({ ...paintWalls(row, [1, 2], [4, 2]) }, paintWalls(row, [1, 2], [4, 2]).walls.at(-1)!.id, 3080);
    const coloured = { ...v, walls: v.walls.map((w) => (w.top ? { ...w, plate: '3020' } : w)) };
    expect(raiseLine(coloured).uses?.some((u) => u.id === ITEM.plateSwap)).toBe(false);
  });
});
