// Byggeregel X23: the 194 post where textile walls meet without a 92LTX (Bjørn 6.12.2026).
import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG } from '../../catalog/defaultCatalog';
import { createVariant } from '../../domain/variant';
import { placeTextileDoor, textileDoorGap, textileDoors } from '../../domain/textile/door';
import { cornerEnds } from '../../domain/textile/corners';
import { freeCorners } from '../../domain/textile/cornerJoin';
import { setTextilePost, textilePosts } from '../../domain/textile/posts';
import type { Variant } from '../../domain/types';
import { RULES } from '../../rules/rules';
import { calc } from '../calc';

const run = (v: Variant) => calc(v, RULES, DEFAULT_CATALOG, { payer: 'utstiller', ral: '9010' });
const base = createVariant('A', { width: 6, depth: 5, type: 'island' });
// An L: front along y = 2 to the corner (4, 2), side going back
const ell: Variant = { ...base, textiles: [{ id: 'f', from: [1, 2], to: [4, 2] }, { id: 's', from: [4, 2], to: [4, 4] }] };

describe('Byggeregel X23: stolpe 194', () => {
  it('chosen in a corner: no 92LTX, the frames end against the post, bolted to it, held by it as by a corner', () => {
    const v = setTextilePost(ell, [4, 2], true);
    expect(v.textiles.map((t) => t.posts)).toEqual([['to'], ['from']]);
    expect(cornerEnds(v).get('f')).toEqual({});
    const res = run(v);
    expect(res.production.cornerPosts).toEqual([]);
    expect(res.production.textilePosts).toEqual([{ p: [4, 2], H: 2540 }]);
    const [f, s] = res.production.free;
    // 3 m drawn: 15 in at the free end, 20 short of the post's centre
    expect(f).toMatchObject({ length: 3000 - 15 - 20, postShare: 0.5 });
    expect(s).toMatchObject({ length: 2000 - 15 - 20, postShare: 0.5 });
    expect(f.parts.loose).toEqual(expect.arrayContaining([['bolt-m8-tbd', 2], ['505', 2]]));
    // The post holds the end as a corner would: 3 m needs two supports, the post one of them
    expect(f.supports).toHaveLength(1);
    expect(res.bom.lines.find((l) => l.artnr === '873 074 22')).toMatchObject({ qty: 1, name: 'Stolpe 194' });
    // And back: a seamless 92LTX
    const back = setTextilePost(v, [4, 2], false);
    expect(back.textiles.every((t) => !t.posts)).toBe(true);
    expect(run(back).production.cornerPosts).toHaveLength(1);
  });
  it('a door with its jamb in a corner of two walls gets a 194 there, which is the jamb', () => {
    // Two 1 × 1 lagers side by side sharing the wall at x = 2; the left one's front left open
    const v: Variant = {
      ...base,
      textiles: [
        { id: 'l', from: [1, 2], to: [1, 1] },
        { id: 't', from: [1, 1], to: [2, 1] },
        { id: 'm', from: [2, 1], to: [2, 2] },
        { id: 'b', from: [2, 2], to: [3, 2] },
        { id: 'r', from: [3, 2], to: [3, 1] },
        { id: 'rt', from: [3, 1], to: [2, 1] },
      ],
    };
    // The door closes the left lager's front: its jamb at (2, 2) is the corner of the middle wall and the right front
    const gap = textileDoorGap(v, RULES, { x: 1.5, y: 2.2 })!;
    const g = placeTextileDoor(v, RULES, gap.id, [1.5, 2], 'metre');
    if ('error' in g) throw new Error(g.error);
    const [d] = textileDoors(g.v);
    expect([d.a, d.b].map((p) => p[0]).sort()).toEqual([1.02, 1.98]);
    expect([...textilePosts(g.v).values()].map((x) => x.p)).toEqual([[2, 2]]);
    expect(freeCorners(g.v).find((c) => c.at[0] === 2 && c.at[1] === 2)).toMatchObject({ post: true, forced: true });
    expect(run(g.v).production.doors).toHaveLength(1);
  });
});
