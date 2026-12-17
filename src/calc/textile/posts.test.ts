// Byggeregel X23: the 194 post where textile walls meet without a 92LTX (Bjørn 6.12.2026).
import { describe, expect, it } from 'vitest';
import { createVariant } from '../../domain/variant';
import { placeTextileDoor, textileDoorEnd, textileDoorGap, textileDoors } from '../../domain/textile/door';
import { cornerEnds } from '../../domain/textile/corners';
import { freeCorners } from '../../domain/textile/cornerJoin';
import { textilePosts } from '../../domain/textile/posts';
import type { Variant } from '../../domain/types';
import { RULES } from '../../rules/rules';
import { addFreeTextile } from '../../domain/textile/free';
import { removeTextile } from '../../domain/textile/edit';
import { calc } from '../calc';
import { STANDARD, withRules } from '../grunnlag';

const run = (v: Variant) => calc(v, STANDARD, { payer: 'utstiller', ral: '9010' });
const base = createVariant('A', { width: 6, depth: 5, type: 'island' });
// An L: front along y = 2 to the corner (4, 2), side going back
const ell: Variant = {
  ...base,
  textiles: [
    { id: 'f', from: [1, 2], to: [4, 2] },
    { id: 's', from: [4, 2], to: [4, 4] },
  ],
};

describe('Byggeregel X23: stolpe 194', () => {
  it('in a corner seen only from inside: no 92LTX, the frames end against the post, bolted to it, held by it as by a corner', () => {
    // No textile on the outside of the corner (face B of both)
    const v: Variant = { ...ell, textiles: ell.textiles.map((t) => ({ ...t, b: { fill: 'none' as const } })) };
    expect(cornerEnds(v).get('f')).toEqual({});
    const res = run(v);
    expect(res.production.cornerPosts).toEqual([]);
    expect(res.production.textilePosts).toEqual([{ p: [4, 2], H: 2540 }]);
    const [f, s] = res.production.free;
    // 3 m drawn: 20 in at the free end, 20 short of the post's centre
    expect(f).toMatchObject({ length: 3000 - 20 - 20, postShare: 0.5 });
    expect(s).toMatchObject({ length: 2000 - 20 - 20, postShare: 0.5 });
    expect(f.parts.loose).toEqual(
      expect.arrayContaining([
        ['bolt-m8-tbd', 2],
        ['505', 2],
      ]),
    );
    // The post holds the end as a corner would: 3 m needs two supports, the post one of them
    expect(f.supports).toHaveLength(1);
    expect(res.bom.lines.find((l) => l.artnr === '873 074 22')).toMatchObject({ qty: 1, name: 'Stolpe 194' });
    // Textile outside again: a seamless 92LTX
    expect(run(ell).production.cornerPosts).toHaveLength(1);
  });
  it('X7: the 92LTX is as tall as the frames it joins with the project wall height for textile, not the default (bug 17.12.2026)', () => {
    const low = { ...RULES, textile: { ...RULES.textile, inFrame: { ...RULES.textile.inFrame, wallH: 2300 } } };
    const at = (r: typeof RULES) => calc(ell, withRules(STANDARD, r), { payer: 'utstiller', ral: '9010' }).production;
    const std = at(RULES);
    const lower = at(low);
    // Both frames as much lower as the wall, and the corner post with them (cut on its end caps, postPieces)
    const d = RULES.textile.inFrame.wallH - 2300;
    expect(lower.free.map((f) => f.H)).toEqual(std.free.map((f) => f.H - d));
    expect(lower.cornerPosts).toHaveLength(1);
    expect(lower.cornerPosts[0].H).toBe(std.cornerPosts[0].H - d);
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
    if ('error' in g) throw new Error(g.error.kode);
    const [d] = textileDoors(g.v);
    expect([d.a, d.b].map((p) => p[0]).sort()).toEqual([1.02, 1.98]);
    // The jamb's 194, the T of the back walls at (2, 1), always on a 194 (three ends, Bjørn 9.12.2026), and the door's
    // other jamb in the corner with the left wall's end (Bjørn 15.12.2026)
    expect([...textilePosts(g.v).values()].map((x) => x.p)).toEqual([
      [2, 1],
      [2, 2],
      [1, 2],
    ]);
    expect(freeCorners(g.v).find((c) => c.at[0] === 2 && c.at[1] === 2)).toMatchObject({ post: true, forced: 'door' });
    expect(run(g.v).production.doors).toHaveLength(1);
  });
});

describe('Byggeregel X23: T og kryss på 194', () => {
  const line: Variant = { ...base, textiles: [{ id: 'a', from: [1, 2], to: [5, 2] }] };
  it('a run drawn to the middle of another makes a T: the one passing through is split, a 194 at the point', () => {
    const r = addFreeTextile(line, RULES, [3, 4], [3, 2]);
    if ('error' in r) throw new Error(r.error.kode);
    const ends = r.v.textiles.map((t) => [t.id, t.from, t.to, t.posts]);
    expect(ends).toEqual([
      ['a', [1, 2], [3, 2], ['to']],
      ['ft2', [3, 2], [5, 2], ['from']],
      ['ft1', [3, 4], [3, 2], ['to']],
    ]);
    const res = run(r.v);
    expect(res.production.textilePosts).toEqual([{ p: [3, 2], H: 2540 }]);
    expect(res.production.cornerPosts).toEqual([]);
    // Each frame ends against the post, a third of it each
    expect(res.production.free.map((f) => f.postShare)).toEqual([1 / 3, 1 / 3, 1 / 3]);
    expect(res.production.free.map((f) => f.length)).toEqual([2000 - 20 - 20, 2000 - 20 - 20, 2000 - 20 - 20]);
  });
  it('a run crossing another makes a cross: both split, four ends on one 194', () => {
    const r = addFreeTextile(line, RULES, [3, 0], [3, 4]);
    if ('error' in r) throw new Error(r.error.kode);
    expect(r.v.textiles).toHaveLength(4);
    expect([...textilePosts(r.v).values()]).toEqual([{ p: [3, 2], ends: 4, forced: 'tee' }]);
  });
  it('drawn on in line from the T, it stays apart from the run across the post', () => {
    const t = addFreeTextile(line, RULES, [3, 4], [3, 2]);
    if ('error' in t) throw new Error(t.error.kode);
    const r = addFreeTextile(t.v, RULES, [3, 2], [3, 0]);
    if ('error' in r) throw new Error(r.error.kode);
    expect([...textilePosts(r.v).values()]).toEqual([{ p: [3, 2], ends: 4, forced: 'tee' }]);
  });
});

describe('Byggeregel X23: T tatt bort', () => {
  it('erasing the run of a T joins the two in line into one again, without a post', () => {
    const line: Variant = { ...base, textiles: [{ id: 'a', from: [1, 2], to: [5, 2] }] };
    const t = addFreeTextile(line, RULES, [3, 4], [3, 2]);
    if ('error' in t) throw new Error(t.error.kode);
    expect(freeCorners(t.v)[0]).toMatchObject({ post: true, forced: 'tee' });
    const back = removeTextile(t.v, t.id);
    expect(back.textiles).toEqual([{ id: 'a', from: [1, 2], to: [5, 2] }]);
  });
  it('a door out from a lone free end into open floor stands on its own 194 on a foot plate 750', () => {
    const v: Variant = { ...base, textiles: [{ id: 'w', from: [1, 2], to: [3, 2] }] };
    // In line past the end at (3, 2), pressed on the open floor
    const end = textileDoorEnd(v, RULES, { x: 3.5, y: 2.1 })!;
    expect(end.id).toBe('end:w:to:0');
    const g = placeTextileDoor(v, RULES, end.id, [3.5, 2.5], 'metre');
    if ('error' in g) throw new Error(g.error.kode);
    const [d] = textileDoors(g.v);
    expect(d.own).toEqual([[4, 2]]);
    const res = run(g.v);
    expect(res.production.doors[0].own).toEqual([{ p: [4, 2], H: 2540 }]);
    expect(res.production.textilePosts).toEqual([{ p: [4, 2], H: 2540 }]);
    expect(res.bom.lines.find((l) => l.artnr === '873 074 22')).toMatchObject({ qty: 1 });
    // Turned off the end too; nothing in the way
    expect(textileDoorEnd(v, RULES, { x: 3.1, y: 2.5 })?.id).toBe('end:w:to:1');
  });
  it('no door at a free end when something stands in the module', () => {
    const v: Variant = {
      ...base,
      textiles: [
        { id: 'w', from: [1, 2], to: [3, 2] },
        { id: 'x', from: [3.5, 1], to: [3.5, 3] },
      ],
    };
    expect(textileDoorEnd(v, RULES, { x: 3.5, y: 2 })).toBeUndefined();
  });
});

describe('Byggeregel X7, X23: 92LTX der hjørnet sees utenfra (Bjørn 12.12.2026)', () => {
  it('two free-standing walls with textile on both faces, the same height: a seamless 92LTX, 194 to choose', () => {
    expect(textilePosts(ell).size).toBe(0);
    expect(cornerEnds(ell).get('f')?.to).toBeDefined();
    expect(freeCorners(ell)[0]).toMatchObject({ post: false });
    expect(freeCorners(ell)[0].forced).toBeUndefined();
  });
  it('no textile on the inside of the corner (a lager’s inside): the outside is still seen, a 92LTX (Bjørn 12.12.2026)', () => {
    // f runs along x, s leaves the corner toward +y: the inside is face A of both
    const v: Variant = {
      ...ell,
      textiles: [
        { ...ell.textiles[0], a: { fill: 'none' } },
        { ...ell.textiles[1], a: { fill: 'none' } },
      ],
    };
    expect(textilePosts(v).size).toBe(0);
    expect(run(v).production.cornerPosts).toHaveLength(1);
  });
  it('no textile on the outside of the corner: it is seen only from inside, a 194, no choice', () => {
    const v: Variant = { ...ell, textiles: [ell.textiles[0], { ...ell.textiles[1], b: { fill: 'none' } }] };
    expect([...textilePosts(v).values()]).toEqual([{ p: [4, 2], ends: 2, forced: 'inside' }]);
    expect(cornerEnds(v).get('f')).toEqual({});
    expect(run(v).production.cornerPosts).toEqual([]);
    expect(run(v).production.textilePosts).toEqual([{ p: [4, 2], H: 2540 }]);
  });
  it('unequal heights meet on a 194 as tall as the lower frame: it only links the two', () => {
    const v: Variant = { ...ell, textiles: [ell.textiles[0], { ...ell.textiles[1], height: 3.04 }] };
    expect(freeCorners(v)[0]).toMatchObject({ post: true, forced: 'height' });
    expect(run(v).production.textilePosts).toEqual([{ p: [4, 2], H: 2540 }]);
  });
});
