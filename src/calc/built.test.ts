// What the calc builds for the drawings to read (calc/built.ts): each module's section, the standard section and the
// textile frames as built. Byggeregler V5, V18, V20, V23, V25, D2, X2, X19 (docs/byggeregler.md).
import { describe, expect, it } from 'vitest';
import { CURTAIN, DOOR } from '../catalog/defaultCatalog';
import { withOpenings } from '../domain/doorList';
import { paintWalls } from '../domain/edit';
import { setWallTop } from '../domain/raise';
import { asBuilt } from '../domain/textile/asBuilt';
import type { Variant } from '../domain/types';
import { createVariant } from '../domain/variant';
import { RULES } from '../rules/rules';
import { EXAMPLES } from '../test/examples';
import { calc } from './calc';
import { r2 } from './referenceStands';
import { STANDARD } from './grunnlag';

const EXHIBITOR = { payer: 'utstiller', ral: '9010' } as const;
const run = (v: Variant) => calc(v, STANDARD, EXHIBITOR);
const island = paintWalls(createVariant('A', { width: 6, depth: 6, type: 'island' }), [1, 2], [4, 2]);
const id = island.walls.at(-1)!.id;
const profiles = (rails: readonly { profile: string }[]) => rails.map((r) => r.profile);
const sectionsOf = (v: Variant) => {
  const b = run(v).built;
  const list = b.mods.filter((m) => m.wallId === id).map((m) => b.sections.get(m.key)!);
  expect(list.length).toBeGreaterThan(0);
  return list;
};

describe('the sections the calc builds', () => {
  it('a standard module: 91 at the bottom, 92 on top, the 2440 plate between, on the 2490 post (V5)', () => {
    const { standard } = run(island).built;
    expect(standard.height).toBe(2490);
    expect(profiles(standard.rails)).toEqual(['91', '92']);
    expect(standard.felts.map((f) => f.plate)).toEqual([2440]);
    for (const s of sectionsOf(island)) expect(s).toEqual({ wall: standard });
  });

  it('a lav vegg on its shorter post with 92 at the bottom and the top (V23)', () => {
    for (const s of sectionsOf(setWallTop(island, id, 1090, RULES))) {
      expect(s.wall.height).toBe(1040);
      expect(profiles(s.wall.rails)).toEqual(['92', '92']);
    }
  });

  it('a raised wall: the 94 joined on and the 292 on top (V18, V20), or 91 over the joint and 92 on top (V25)', () => {
    for (const s of sectionsOf(setWallTop(island, id, 3080, RULES))) {
      expect(s.wall.posts).toEqual([2490, 540]);
      expect(profiles(s.wall.rails)).toEqual(['91', '92', '292']);
      expect(s.wall.felts.filter((f) => f.upper)).toHaveLength(1);
    }
    for (const s of sectionsOf(setWallTop(island, id, 5030, RULES))) expect(profiles(s.wall.rails)).toEqual(['91', '92', '91', '92']);
  });

  it('a door has the header with 91 at the bottom, a curtain the 92 for its glider; a product the catalog does not know is a door, as the quote counts it (D2)', () => {
    const v = r2();
    const wall = v.walls.find((w) => w.id === 'side-back')!;
    const sectionOf = (product: string) => {
      const b = run(withOpenings(v, [{ id: 'o', wallId: wall.id, module: 1, product }])).built;
      return b.sections.get(b.mods.find((m) => m.opening)!.key)!;
    };
    const door = sectionOf(DOOR);
    expect(door.curtain).toBeUndefined();
    expect(profiles(door.header!.rails)).toEqual(['91', '92']);
    const curtain = sectionOf(CURTAIN);
    expect(curtain.curtain).toBe(true);
    expect(profiles(curtain.header!.rails)).toEqual(['92', '92']);
    expect(sectionOf('0000')).toEqual(door);
  });

  it('has one section for every module, by its key, and the keys are unique', () => {
    for (const x of EXAMPLES) {
      const b = calc(x.v(), STANDARD, x.terms).built;
      expect(new Set(b.mods.map((m) => m.key)).size).toBe(b.mods.length);
      expect([...b.sections.keys()].sort()).toEqual(b.mods.map((m) => m.key).sort());
    }
  });

  it('the textile walls as built are the frames on walls where the rules put them (X2, X19)', () => {
    for (const x of EXAMPLES) {
      const v = x.v();
      expect(calc(v, STANDARD, x.terms).built.textiles).toEqual(asBuilt(v, RULES).textiles);
    }
  });
});
