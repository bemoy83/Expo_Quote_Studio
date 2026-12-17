// Byggeregel V23, lav vegg (Bjørn 7.12.2026): a lower system wall on a shorter post of the raise's stock lengths, on its foot, 92 at the
// bottom and the top, the counter's plate. Sold per metre on a line of its own per height, priced by the cost engine,
// always the exhibitor's; never a stand wall.
import { describe, expect, it } from 'vitest';
import { paintWalls } from '../domain/edit';
import { setFeltTop, setWallTop } from '../domain/raise';
import { addFoil } from '../domain/decor';
import { wallFelt } from '../domain/faces';
import { addShelf } from '../domain/shelves/edit';
import { shelfFits, shelfTop } from '../domain/shelves/model';
import { addTextile } from '../domain/textile/inFrame';
import { wallTextiles } from '../domain/textile/mounts';
import { createVariant } from '../domain/variant';
import { bom } from './bom/engine';
import { bomSizes } from './bom/fromVariant';
import { RECIPES } from '../foga/recipes';
import { RULES, wallTops } from '../rules/rules';
import { calc } from './calc';
import { feilTekst } from '../ui/feilTekster';
import { STANDARD } from './grunnlag';

const EXHIBITOR = { payer: 'utstiller', ral: '9010' } as const;
// An island with one inner wall of 3 m (3 modules, 4 posts), lowered to a 1040 post
const island = paintWalls(createVariant('A', { width: 6, depth: 6, type: 'island' }), [1, 2], [4, 2]);
const id = island.walls.at(-1)!.id;
const low = setWallTop(island, id, 1090, RULES);
const lines = (v: typeof island) => calc(v, STANDARD, EXHIBITOR).groups.flatMap((g) => g.lines);

describe('V23 lav vegg', () => {
  it('the heights: the raise stock lengths shorter than the standard post, on their foot', () => {
    expect(wallTops().map((x) => x.top)).toEqual([590, 1090, 1590, 2090, 2540, 3080, 3580, 4080, 4580, 5030]);
  });

  it('is built on 1040 posts with 92 at the bottom and the top and the counter plate 976', () => {
    const b = bom(calc(low, STANDARD, EXHIBITOR).foga, RECIPES, bomSizes(RULES));
    const named = (s: string) => b.lines.filter((l) => l.name.startsWith(s));
    // The two end posts stand on foot plates, picked without their foot (S2)
    expect(named('Stolpe 94, 1040 mm').map((l) => [l.name, l.qty])).toEqual([
      ['Stolpe 94, 1040 mm, med justeringsfot', 2],
      ['Stolpe 94, 1040 mm, uten fot', 2],
    ]);
    expect(named('Stolpe 94 med').length + named('Stolpe 94 uten').length).toBe(0);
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
    expect(setWallTop(row, row.walls[0].id, 1090, RULES)).toBe(row);
  });

  it('takes print and decal on its own felt (light opening 1040 − 80)', () => {
    const f = wallFelt(low, RULES, id, 0);
    expect([f.y0, f.y1].map((y) => Math.round(y * 1000))).toEqual([90, 1050]);
    const r = addFoil(low, RULES, id, 0, 1, 'm', 1);
    expect('error' in r).toBe(false);
    const foil = 'v' in r ? r.v.foils.at(-1)! : null;
    expect(foil!.y + foil!.height / 2).toBeLessThanOrEqual(1.05 + 1e-9);
  });

  it('shelves stand under its own top: 2400 under 2540 is 950 under 1090, and a new one takes the highest it can', () => {
    expect(shelfTop(low, RULES, id)).toBe(0.95);
    expect(shelfTop(island, RULES, id)).toBe(2.4);
    const r = addShelf(low, RULES, id, 0, 1);
    expect('error' in r ? r.error : r.v.shelves!.at(-1)!.y).toBe(0.95);
    expect(feilTekst(shelfFits(low, RULES, id, 1, 1, 1.3))).toMatch(/Over veggens topp/);
  });

  it('a wall with a shelf over the lower top is not lowered; under it, it is', () => {
    const shelved = addShelf(island, RULES, id, 0, 1, 1.3);
    if ('error' in shelved) throw new Error(shelved.error.kode);
    expect(setWallTop(shelved.v, id, 1090, RULES)).toBe(shelved.v);
    expect(setWallTop(shelved.v, id, 1590, RULES)).not.toBe(shelved.v);
  });

  it('takdrager stand only on whole posts: one passes over a lav vegg, and one ending on its post makes that a whole post', () => {
    const over = { ...low, innerBeams: [{ id: 'b1', from: [2, 1] as [number, number], to: [2, 3] as [number, number] }] };
    const segs = calc(over, STANDARD, EXHIBITOR).beams.segments.filter((x) => x.from[0] === 2 && x.to[0] === 2);
    expect(segs.map((x) => x.length)).toEqual([2]);
    const onEnd = { ...low, innerBeams: [{ id: 'b1', from: [1, 0] as [number, number], to: [1, 2] as [number, number] }] };
    expect(calc(onEnd, STANDARD, EXHIBITOR).foga.lowPosts).toEqual([{ len: 1040, qty: 3, bare: 1 }]);
  });

  it('a textile frame on it follows its height, also when the wall is raised or lowered', () => {
    const r = addTextile(low, RULES, id, 1, 1.5);
    if (!r) throw new Error('no frame');
    expect(wallTextiles(r.v).find((t) => t.id === r.id)!.height).toBe(1.09);
    const up = setWallTop(r.v, id, 2540, RULES);
    expect(wallTextiles(up).find((t) => t.id === r.id)!.height).toBeUndefined();
    const down = setWallTop(up, id, 590, RULES);
    expect(wallTextiles(down).find((t) => t.id === r.id)!.height).toBe(0.59);
    const frame = calc(down, STANDARD, EXHIBITOR).production.pieces.find((p) => p.textileId === r.id)!;
    expect(frame.top).toBe(590);
  });

  it('a step in one wall: one felt lowered parts the wall in line, sharing posts; felts beside at that height join it', () => {
    const one = setFeltTop(island, id, 2, 1090, RULES);
    const walls = one.walls.filter((w) => w.from[1] === 2 && w.to[1] === 2);
    expect(walls.map((w) => [w.from[0], w.to[0], w.top]).sort((a, b) => a[0]! - b[0]!)).toEqual([
      [1, 3, undefined],
      [3, 4, 1090],
    ]);
    // The post at 3 is the standard wall's (V21): three whole posts, one low post at the end
    expect(calc(one, STANDARD, EXHIBITOR).foga.lowPosts).toEqual([{ len: 1040, qty: 1, bare: 1 }]);
    const two = setFeltTop(one, walls.find((w) => w.to[0] === 3)!.id, 1, 1090, RULES);
    const after = two.walls
      .filter((w) => w.from[1] === 2 && w.to[1] === 2)
      .map((w) => [w.from[0], w.to[0], w.top])
      .sort((a, b) => a[0]! - b[0]!);
    expect(after).toEqual([
      [1, 2, undefined],
      [2, 4, 1090],
    ]);
  });

  it('the wall pen draws a lav vegg with its height, never on a stand side', () => {
    const v = paintWalls(createVariant('A', { width: 6, depth: 6, type: 'island' }), [1, 1], [3, 1], undefined, 1590);
    expect(v.walls.at(-1)!.top).toBe(1590);
    const row = createVariant('A', { width: 6, depth: 4, type: 'row' });
    const back = paintWalls({ ...row, walls: [] }, [0, 0], [2, 0], undefined, 1590);
    expect(back.walls.at(-1)!.top).toBeUndefined();
  });

  it('toward the aisle under the beam frame: the beam over it holds none of its posts, so it gets foot plates (S2, S5, S6)', () => {
    const plates = (v: typeof island) => calc(v, STANDARD, EXHIBITOR).wallSupports.map((f) => f.at);
    const row = createVariant('A', { width: 6, depth: 4, type: 'row' });
    // Free at both ends, on the open front: as on an island
    const free = paintWalls(row, [1, 4], [5, 4], undefined, 1090);
    expect(plates(free)).toEqual([
      [1, 4],
      [4, 4],
    ]);
    // From corner to corner: held at both ends, but no four locked sides, so S3's 3 m between supports
    const across = paintWalls(row, [0, 4], [6, 4], undefined, 1090);
    expect(plates(across)).toEqual([[3, 4]]);
  });
});
