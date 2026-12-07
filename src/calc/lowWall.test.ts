// Byggeregel V23, lav vegg (Bjørn 7.12.2026): a lower system wall on a shorter post of the raise's stock lengths, on its foot, 92 at the
// bottom and the top, the counter's plate. Sold per metre on a line of its own per height, priced by the cost engine,
// always the exhibitor's; never a stand wall.
import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG } from '../catalog/defaultCatalog';
import { paintWalls } from '../domain/edit';
import { setWallTop } from '../domain/raise';
import { createVariant } from '../domain/variant';
import { bom } from '../foga/engine';
import { bomSizes } from '../foga/fromVariant';
import { RECIPES } from '../foga/recipes';
import { RULES, wallTops } from '../rules/rules';
import { calc } from './calc';

const EXHIBITOR = { payer: 'utstiller', ral: '9010' } as const;
// An island with one inner wall of 3 m (3 modules, 4 posts), lowered to a 1040 post
const island = paintWalls(createVariant('A', { width: 6, depth: 6, type: 'island' }), [1, 2], [4, 2]);
const id = island.walls.at(-1)!.id;
const low = setWallTop(island, id, 1090);
const lines = (v: typeof island) => calc(v, RULES, DEFAULT_CATALOG, EXHIBITOR).groups.flatMap((g) => g.lines);

describe('V23 lav vegg', () => {
  it('the heights: the raise stock lengths shorter than the standard post, on their foot', () => {
    expect(wallTops(RULES).map((x) => x.top)).toEqual([590, 1090, 1590, 2090, 2540, 3080, 3580, 4080, 4580, 5030]);
  });

  it('is built on 1040 posts with 92 at the bottom and the top and the counter plate 976', () => {
    const b = bom(calc(low, RULES, DEFAULT_CATALOG, EXHIBITOR).foga, RECIPES, bomSizes(RULES));
    const named = (s: string) => b.lines.filter((l) => l.name.startsWith(s));
    expect(named('Stolpe 94, 1040 mm').map((l) => l.qty)).toEqual([4]);
    expect(named('Stolpe 94 med').length).toBe(0);
    expect(named('Bunnskinne 92').map((l) => l.qty)).toEqual([3]);
    expect(named('Bunnskinne 91').length).toBe(0);
    expect(b.lines.filter((l) => l.detail.startsWith('976 × 976')).reduce((a, l) => a + l.qty, 0)).toBe(3);
  });

  it('one line per height, per metre, instead of the wall line', () => {
    const ls = lines(low);
    expect(ls.find((l) => l.artnr === '6126-1040')).toMatchObject({ qty: 3 });
    expect(ls.some((l) => l.artnr.startsWith('6120'))).toBe(false);
    expect(ls.find((l) => l.artnr === '6126-1040')!.price).toBeGreaterThan(0);
  });

  it('a stand wall is never lowered', () => {
    const row = createVariant('A', { width: 6, depth: 4, type: 'row' });
    expect(setWallTop(row, row.walls[0].id, 1090)).toBe(row);
  });
});
