import { describe, expect, it } from 'vitest';
import { calc } from '../../../calc/calc';
import { positionsOf } from '../../../calc/positions';
import { builtModules } from '../../../domain/walls';
import { parse } from '../../../persistence/file';
import { current } from '../../grunnlag';
import { articleKey, chosenLines, marksOf } from './link';

const TEXTS = import.meta.glob<string>('../../../test/fixtures/*.json', { query: '?raw', import: 'default', eager: true });
const r = parse(TEXTS['../../../test/fixtures/01-hjorne-arrangor.json']);
if (!r.ok) throw new Error(r.error.kode);
const v = r.sketch.variants[0];
const res = calc(v, current().grunnlag);
const pos = positionsOf(v, res, current().catalog);
const mods = builtModules(v);
const lines = res.groups.flatMap((g) => g.lines);
const named = (keys: ReadonlySet<string>) => lines.filter((l) => keys.has(articleKey(l, current().catalog))).map((l) => l.name);

describe('plan to kalkyle', () => {
  it('a door: its line in Vegger', () => {
    const c = chosenLines({ openingId: 'o1' }, pos, mods, res.groups, current().catalog)!;
    expect(c.group).toBe('vegg');
    expect(named(c.keys)).toEqual(['Dør med overstykke · hvit']);
  });
  it('a stand wall: the plate swaps in it', () => {
    const c = chosenLines({ wallId: 'side-back' }, pos, mods, res.groups, current().catalog)!;
    expect(c.group).toBe('vegg');
    expect(named(c.keys)).toEqual(['Platebytte standvegg rød']);
  });
  it('an inner wall without swaps, or the floor: only the group', () => {
    expect(chosenLines({ wallId: 'w1' }, pos, mods, res.groups, current().catalog)).toEqual({ group: 'vegg', keys: new Set() });
    expect(chosenLines({ fill: 'x' }, pos, mods, res.groups, current().catalog)).toEqual({ group: 'gulv', keys: new Set() });
  });
  it('nothing chosen, or a group the kalkyle has none of: nothing to open', () => {
    expect(chosenLines({}, pos, mods, res.groups, current().catalog)).toBeNull();
    expect(chosenLines({ shelfId: 'x' }, pos, mods, res.groups, current().catalog)).toEqual({ group: null, keys: new Set() });
  });
});

describe('kalkyle to plan', () => {
  it('a line marks only the drawn things it prices', () => {
    const red = lines.find((l) => l.name === 'Platebytte standvegg rød')!;

    expect(marksOf(red, pos, current().catalog)).toHaveLength(2);
    expect(marksOf(red, pos, current().catalog).every((x) => x.kind === 'swap')).toBe(true);
    const door = lines.find((l) => l.name.startsWith('Dør'))!;
    expect(marksOf(door, pos, current().catalog).map((x) => [x.kind, x.id])).toEqual([['door', 'o1']]);
  });
  it('a line nothing drawn has a number on marks nothing', () => {
    const tiles = lines.find((l) => l.name.startsWith('Teppefliser'))!;
    expect(marksOf(tiles, pos, current().catalog)).toEqual([]);
  });
});

describe('shelves: one number for all, one line', () => {
  const r = parse(TEXTS['../../../test/fixtures/11-hyller.json']);
  if (!r.ok) throw new Error(r.error.kode);
  const v = r.sketch.variants[0];
  const res = calc(v, current().grunnlag);
  const pos = positionsOf(v, res, current().catalog);
  const shelf = res.groups.flatMap((g) => g.lines).find((l) => l.artnr === current().catalog.system.shelf)!;
  it('the shelf line has one number and marks every shelf', () => {
    expect(pos.ofLine(shelf)).toHaveLength(1);
    expect(
      marksOf(shelf, pos, current().catalog)
        .map((x) => x.id)
        .sort(),
    ).toEqual(v.shelves!.map((s) => s.id).sort());
  });
  it('a shelf chosen in the plan marks the shelf line', () => {
    const c = chosenLines({ wallId: v.shelves![0].wallId, shelfId: v.shelves![0].id }, pos, builtModules(v), res.groups, current().catalog)!;
    expect(c.keys.has(articleKey(shelf, current().catalog))).toBe(true);
    expect(c.group).toBe('hyll');
  });
});
