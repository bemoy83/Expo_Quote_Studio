import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG } from '../../catalog/defaultCatalog';
import { createVariant } from '../../domain/variant';
import { doorEnds, flipTextileHinge, placeTextileDoor, removeTextileDoor, textileDoors } from '../../domain/textile/door';
import type { FreeTextile, Variant } from '../../domain/types';
import { RULES } from '../../rules/rules';
import { calc } from '../calc';

const EXHIBITOR = { payer: 'utstiller', ral: '9010' } as const;
const run = (v: Variant) => calc(v, RULES, DEFAULT_CATALOG, EXHIBITOR);
const base = createVariant('A', { width: 10, depth: 8, type: 'island' });
// An L: a front run along y = 2 meeting a side wall going back at x = 4, a 92LTX corner
const ell: Variant = {
  ...base,
  textiles: [
    { id: 'f1', from: [1, 2], to: [4, 2] },
    { id: 'f2', from: [4, 2], to: [4, 4] },
  ],
};
// A 1 × 1 lager: the front between the two side walls is exactly one door module
const lager: Variant = {
  ...base,
  textiles: [
    { id: 's1', from: [1, 3], to: [1, 2] },
    { id: 'fr', from: [1, 2], to: [2, 2] },
    { id: 's2', from: [2, 2], to: [2, 3] },
    { id: 'bk', from: [2, 3], to: [1, 3] },
  ],
};
const put = (v: Variant, id: string, q: [number, number], aim?: [number, number]) => {
  const r = placeTextileDoor(v, RULES, id, q, 'metre', aim);
  if ('error' in r) throw new Error(r.error);
  return r;
};
const runs = (v: Variant) => v.textiles.map((t) => [t.id, (t as FreeTextile).from, (t as FreeTextile).to]);

describe('Byggeregel X21: tekstildør i hjørne (Bjørn 6.12.2026)', () => {
  it('pressed less than half a door from a corner, it goes into the corner: the wall there is its jamb, 1000 c/c', () => {
    const r = put(ell, 'f1', [3.6, 2]);
    // From the corner point (4, 2) half a 94 in: the opening 3,02–3,98, and the run's piece between is gone
    expect([r.a, r.b]).toEqual([[3.02, 2], [3.98, 2]]);
    expect(runs(r.v)).toEqual([['f1', [1, 2], [3.02, 2]], ['f2', [4, 2], [4, 4]]]);
    const [d] = textileDoors(r.v);
    expect(d.other?.id).toBe('f2');
    expect(d.jambs[1]).toMatchObject({ end: 'from', corner: true });
    // Hung on the jamb in line, the wall in the corner is the strike jamb: it stands on the corner point
    expect(doorEnds(r.v).get('f2')).toMatchObject({ from: true, trim: { from: 0 } });
    expect(run(r.v).production.doors[0].post).toBeUndefined();
  });
  it('hung in the corner it hangs on a 94 with its foot, and the wall there stops against the post', () => {
    const v = flipTextileHinge(put(ell, 'f1', [3.6, 2]).v, 'f1:to');
    expect(doorEnds(v).get('f2')).toMatchObject({ from: true, trim: { from: 0.02 } });
    const res = run(v);
    expect(res.production.doors[0].post).toEqual({ at: [4, 2], H: 2490 });
    const side = res.production.free.find((f) => f.textileId === 'f2')!;
    // 2 m drawn: 20 off at the post, 15 in at the free end
    expect(side.length).toBe(2000 - 20 - 15);
    const posts = res.bom.lines.filter((l) => l.name.startsWith('Stolpe 94 med justeringsfot'));
    expect(posts.reduce((a, l) => a + l.qty, 0)).toBe(1);
  });
  it('a corner at the run start works the same way, the door stored at that end', () => {
    const v: Variant = { ...base, textiles: [{ id: 'f2', from: [1, 4], to: [1, 2] }, { id: 'f1', from: [1, 2], to: [4, 2] }] };
    const r = put(v, 'f1', [1.3, 2], [1.2, 2.6]);
    expect(runs(r.v)).toEqual([['f2', [1, 4], [1, 2]], ['f1', [1.98, 2], [4, 2]]]);
    const [d] = textileDoors(r.v);
    expect(d).toMatchObject({ id: 'f1:from', a: [1.98, 2], b: [1.02, 2], other: { id: 'f2' } });
    // Aimed into +y near the corner: swings that way, hung in the corner
    expect(d.door.hinge).toBe(-1);
    const pose = run(r.v).production.doors[0];
    expect(pose.pose.normal[1]).toBeGreaterThan(0);
    expect(pose.post?.at).toEqual([1, 2]);
  });
  it('a front exactly one module between two corners becomes the door, and taking it away draws the front again', () => {
    const r = put(lager, 'fr', [1.5, 2], [1.5, 1.4]);
    expect(r.v.textiles.map((t) => t.id)).toEqual(['s1', 's2', 'bk']);
    const [d] = textileDoors(r.v);
    expect(d).toMatchObject({ owner: { id: 's1' }, a: [1.02, 2], b: [1.98, 2], other: { id: 's2' } });
    expect(d.jambs.map((x) => x?.corner)).toEqual([true, true]);
    const res = run(r.v);
    // Swings out of the lager (−y), the face toward the room on each frame is the side wall's inner face
    expect(res.production.doors[0].pose.normal[1]).toBeLessThan(0);
    expect(res.production.doors[0].faces.map((x) => x.side)).toEqual([1, 1, -1, -1]);
    const back = removeTextileDoor(r.v, d.id);
    expect(runs(back).at(-1)?.slice(1)).toEqual([[1, 2], [2, 2]]);
    expect(textileDoors(back)).toEqual([]);
  });
  it('a corner door that would leave a piece shorter than a textile wall is refused', () => {
    const v: Variant = { ...base, textiles: [{ id: 'f1', from: [1, 2], to: [2.1, 2] }, { id: 'f2', from: [2.1, 2], to: [2.1, 4] }] };
    expect(placeTextileDoor(v, RULES, 'f1', [1.8, 2], 'metre')).toMatchObject({ error: expect.any(String) });
  });
});
