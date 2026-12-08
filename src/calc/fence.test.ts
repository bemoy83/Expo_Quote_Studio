// Byggeregel V26, gjerde (Bjørn 8.12.2026): the lav vegg build with spans up to cc 2000, one plate across, on the 1040
// post; its own pen under Flex and its own line; foot plates by S3 with two whole 2000 spans allowed 4 m between.
import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG } from '../catalog/defaultCatalog';
import { paintWalls } from '../domain/edit';
import { moduleSpans } from '../domain/grid';
import { setWallTop } from '../domain/raise';
import { addShelf } from '../domain/shelves/edit';
import { addTextile } from '../domain/textile/inFrame';
import { wallPlates } from '../domain/plates';
import { createVariant } from '../domain/variant';
import { ITEM } from '../pricing/data';
import { fencePosts, innerWallName } from '../domain/wallProducts';
import { bom } from '../foga/engine';
import { bomSizes } from '../foga/fromVariant';
import { RECIPES } from '../foga/recipes';
import { RULES, wallTop } from '../rules/rules';
import { calc } from './calc';

const EXHIBITOR = { payer: 'utstiller', ral: '9010' } as const;
const empty = createVariant('A', { width: 10, depth: 6, type: 'island' });
const fence = (from: [number, number], to: [number, number], v = empty) => paintWalls(v, from, to, undefined, undefined, 'fence');
const result = (v: typeof empty) => calc(v, RULES, DEFAULT_CATALOG, EXHIBITOR);
const plates = (v: typeof empty) => result(v).wallSupports.map((f) => f.at[0]).sort((a, b) => a - b);

describe('V26 gjerde', () => {
  it('stands on the posts whose felt plate, 2000 across, is still cut from one plate: 540 and 1040, 1040 drawn', () => {
    expect(fencePosts(RULES)).toEqual([540, 1040]);
    const v = fence([1, 2], [6, 2]);
    const w = v.walls.at(-1)!;
    expect([w.product, w.top, wallTop(w, RULES), innerWallName(w, RULES)]).toEqual(['fence', undefined, 1090, 'Gjerde']);
  });

  it('is never a stand wall: drawn on a stand side it is the stand wall again', () => {
    const row = createVariant('A', { width: 6, depth: 4, type: 'row' });
    expect(fence([0, 0], [2, 0], { ...row, walls: [] }).walls.at(-1)!.product).toBeUndefined();
  });

  it('is laid in whole 2000 spans, the rest last', () => {
    const w = fence([1, 2], [6, 2]).walls.at(-1)!;
    expect(moduleSpans(w)).toEqual([[0, 2], [2, 4], [4, 5]]);
  });

  it('is built of 1040 posts, 92 rails of 1960 and plates 1976 × 976', () => {
    const b = bom(result(fence([1, 2], [5, 2])).foga, RECIPES, bomSizes(RULES));
    const named = (s: string) => b.lines.filter((l) => l.name.startsWith(s)).map((l) => [l.name, l.qty]);
    // The end posts on their foot plates, without their foot; no standard post
    expect(named('Stolpe 94')).toEqual([['Stolpe 94, 1040 mm, med justeringsfot', 1], ['Stolpe 94, 1040 mm, uten fot', 2]]);
    expect(named('Bunnskinne 92').map(([n, q]) => [String(n).includes('1960'), q])).toEqual([[true, 2]]);
    expect(b.lines.filter((l) => l.detail.startsWith('1976 × 976')).reduce((a, l) => a + l.qty, 0)).toBe(2);
  });

  it('a span shorter than its whole 2000 has its rails cut; a whole one not (V1)', () => {
    const line = result(fence([1, 2], [6, 2])).groups.flatMap((g) => g.lines).find((l) => l.artnr === '6127-1040')!;
    expect(line.uses?.find((u) => u.id === ITEM.railCut)?.qty).toBe(2);
  });

  it('its plates in the plate register are its own size, as a lav vegg\'s (V5, V23)', () => {
    const v = paintWalls(fence([1, 2], [3, 2]), [1, 4], [2, 4], undefined, 1090);
    expect(wallPlates(v, RULES, () => false).map((p) => [p.w, p.h])).toEqual([[1976, 976], [976, 976]]);
  });

  it('is sold on its own line per metre, apart from lav vegg; a post shared with one goes to the fence', () => {
    const v = paintWalls(fence([1, 2], [5, 2]), [5, 2], [7, 2], undefined, 1090);
    const ls = result(v).groups.flatMap((g) => g.lines);
    expect(ls.find((l) => l.artnr === '6127-1040')).toMatchObject({ qty: 4 });
    expect(ls.find((l) => l.artnr === '6126-1040')).toMatchObject({ qty: 2 });
  });

  it('never joins a wall in line, and its height is not changed (hidden for now)', () => {
    const v = paintWalls(fence([1, 2], [5, 2]), [5, 2], [7, 2]);
    expect(v.walls.slice(-2).map((w) => w.product)).toEqual(['fence', undefined]);
    const id = v.walls.find((w) => w.product === 'fence')!.id;
    expect(setWallTop(v, id, 2540)).toBe(v);
  });

  it('takes no shelf and no textile frame (its spans are longer than a board)', () => {
    const v = fence([1, 2], [5, 2]);
    const id = v.walls.at(-1)!.id;
    const r = addShelf(v, RULES, id, 0, 1);
    expect('error' in r && r.error).toBe('Hylle står ikke på gjerde');
    expect(addTextile(v, RULES, id, 1, 1, true)).toBeNull();
  });

  it('foot plates: two whole 2000 spans may stand 4 m apart, otherwise 3 m (S3)', () => {
    expect(plates(fence([1, 2], [5, 2]))).toEqual([1, 5]);
    expect(plates(fence([1, 2], [9, 2]))).toEqual([1, 5, 9]);
    // 2000 + 2000 + 1000: the pair, and the free end 1 m past its plate, as a lav vegg's end (S3)
    expect(plates(fence([1, 2], [6, 2]))).toEqual([1, 5]);
    // A lav vegg of 1 m spans keeps 3 m: the pair is only two whole fence spans
    expect(plates(paintWalls(empty, [1, 2], [5, 2], undefined, 1090))).toEqual([1, 4]);
  });
});
