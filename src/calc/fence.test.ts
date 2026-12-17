// Byggeregel V26, gjerde (Bjørn 8.12.2026): the lav vegg build with spans up to cc 2000, one plate across, on the 1040
// post; its own pen under Flex and its own line; foot plates by S3 with two whole 2000 spans allowed 4 m between.
import { describe, expect, it } from 'vitest';
import { paintWalls } from '../domain/edit';
import { moduleSpans } from '../domain/grid';
import { fitFencePosts } from '../domain/fencePosts';
import { beamPostsOf } from './beams/beams';
import { setWallTop } from '../domain/raise';
import { addShelf } from '../domain/shelves/edit';
import { addTextile } from '../domain/textile/inFrame';
import { wallPlates } from '../domain/plates';
import { createVariant } from '../domain/variant';
import { ITEM } from '../pricing/data';
import { fencePosts, innerWallName } from '../domain/wallProducts';
import { bom } from './bom/engine';
import { bomSizes } from './bom/fromVariant';
import { RECIPES } from '../foga/recipes';
import { RULES, wallTop } from '../rules/rules';
import { calc } from './calc';
import { feilTekst } from '../ui/feilTekster';
import { STANDARD } from './grunnlag';

const EXHIBITOR = { payer: 'utstiller', ral: '9010' } as const;
const empty = createVariant('A', { width: 10, depth: 6, type: 'island' });
const fence = (from: [number, number], to: [number, number], v = empty) => paintWalls(v, from, to, undefined, undefined, 'fence');
const result = (v: typeof empty) => calc(v, STANDARD, EXHIBITOR);
const plates = (v: typeof empty) =>
  result(v)
    .wallSupports.map((f) => f.at[0])
    .sort((a, b) => a - b);

describe('V26 gjerde', () => {
  it('stands on the posts whose felt plate, 2000 across, is still cut from one plate: 540 and 1040, 1040 drawn', () => {
    expect(fencePosts()).toEqual([540, 1040]);
    const v = fence([1, 2], [6, 2]);
    const w = v.walls.at(-1)!;
    expect([w.product, w.top, wallTop(w), innerWallName(w)]).toEqual(['fence', undefined, 1090, 'Gjerde']);
  });

  it('is never a stand wall: drawn on a stand side it is the stand wall again', () => {
    const row = createVariant('A', { width: 6, depth: 4, type: 'row' });
    expect(fence([0, 0], [2, 0], { ...row, walls: [] }).walls.at(-1)!.product).toBeUndefined();
  });

  it('is laid in whole 2000 spans, the rest last', () => {
    const w = fence([1, 2], [6, 2]).walls.at(-1)!;
    expect(moduleSpans(w)).toEqual([
      [0, 2],
      [2, 4],
      [4, 5],
    ]);
  });

  it('is built of 1040 posts, 92 rails of 1960 and plates 1976 × 976', () => {
    const b = bom(result(fence([1, 2], [5, 2])).foga, RECIPES, bomSizes(RULES));
    const named = (s: string) => b.lines.filter((l) => l.name.startsWith(s)).map((l) => [l.name, l.qty]);
    // The end posts on their foot plates, without their foot; no standard post
    expect(named('Stolpe 94')).toEqual([
      ['Stolpe 94, 1040 mm, med justeringsfot', 1],
      ['Stolpe 94, 1040 mm, uten fot', 2],
    ]);
    expect(named('Bunnskinne 92').map(([n, q]) => [String(n).includes('1960'), q])).toEqual([[true, 2]]);
    expect(b.lines.filter((l) => l.detail.startsWith('1976 × 976')).reduce((a, l) => a + l.qty, 0)).toBe(2);
  });

  it('a span shorter than its whole 2000 has its rails cut; a whole one not (V1)', () => {
    const line = result(fence([1, 2], [6, 2]))
      .groups.flatMap((g) => g.lines)
      .find((l) => l.artnr === '6127-1040')!;
    expect(line.uses?.find((u) => u.id === ITEM.railCut)?.qty).toBe(2);
  });

  it("its plates in the plate register are its own size, as a lav vegg's (V5, V23)", () => {
    const v = paintWalls(fence([1, 2], [3, 2]), [1, 4], [2, 4], undefined, 1090);
    expect(wallPlates(v, RULES, () => false).map((p) => [p.w, p.h])).toEqual([
      [1976, 976],
      [976, 976],
    ]);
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
    expect(setWallTop(v, id, 2540, RULES)).toBe(v);
  });

  it('takes no shelf and no textile frame (its spans are longer than a board)', () => {
    const v = fence([1, 2], [5, 2]);
    const id = v.walls.at(-1)!.id;
    const r = addShelf(v, RULES, id, 0, 1);
    expect('error' in r && feilTekst(r.error)).toBe('Hylle står ikke på gjerde');
    expect(addTextile(v, RULES, id, 1, 1, true)).toBeNull();
  });

  it('toward the aisle: a drawn takdrager hanging on a hook on the beam over it leaves its post low (T15, V23)', () => {
    const row = fence([0, 6], [8, 6], createVariant('A', { width: 8, depth: 6, type: 'row' }));
    const beam = (x: number) => ({ ...row, innerBeams: [{ id: 'b1', from: [x, 0] as [number, number], to: [x, 6] as [number, number] }] });
    const low = (v: typeof row) => result(v).foga.lowPosts?.reduce((a, p) => a + p.qty, 0);
    // The beam frame runs over the fence on its own posts (0, 4, 8, whole); the drawn beam ends on the fence post at 2
    // and hangs on the frame there, so that post stays 1040
    expect(low(beam(2))).toBe(low(row));
    expect(result(beam(2)).hooks.length).toBeGreaterThan(0);
  });

  it('toward the aisle: the beam frame keeps its posts, the fence is laid round them (Bjørn 8.12.2026)', () => {
    const row = createVariant('A', { width: 8, depth: 6, type: 'row' });
    const drawn = fence([1, 6], [7, 6], row);
    const v = fitFencePosts(drawn, beamPostsOf(drawn, RULES.beam));
    const w = v.walls.find((x) => x.product === 'fence')!;
    // The frame stands on 0, 4 and 8: 2000 up to 3, 1000 beside the post at 4, then 2000 on from it and the rest last
    expect(moduleSpans(w)).toEqual([
      [0, 2],
      [2, 3],
      [3, 5],
      [5, 6],
    ]);
    expect(
      beamPostsOf(v, RULES.beam)
        .map((p) => p[0])
        .filter((x) => [0, 4, 8].includes(x)).length,
    ).toBeGreaterThanOrEqual(3);
    // The frame's post at 4 is whole; the fence has its own low posts at 1, 3, 6 and 7
    expect(result(v).foga.lowPosts?.reduce((a, p) => a + p.qty, 0)).toBe(4);
    // Settled again it stays as it is
    expect(fitFencePosts(v, beamPostsOf(v, RULES.beam))).toBe(v);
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
