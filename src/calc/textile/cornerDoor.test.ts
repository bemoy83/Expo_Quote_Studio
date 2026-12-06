import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG } from '../../catalog/defaultCatalog';
import { createVariant } from '../../domain/variant';
import { doorEnds, flipTextileHinge, placeTextileDoor, removeTextileDoor, textileDoorGap, textileDoors } from '../../domain/textile/door';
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
    // From the corner point (4, 2) half a profile in: the opening 3,02–3,98, and the run's piece between is gone
    expect([r.a, r.b]).toEqual([[3.02, 2], [3.98, 2]]);
    expect(runs(r.v)).toEqual([['f1', [1, 2], [3.02, 2]], ['f2', [4, 2], [4, 4]]]);
    const [d] = textileDoors(r.v);
    expect(d.other?.id).toBe('f2');
    expect(d.jambs[1]).toMatchObject({ end: 'from', corner: true });
    // The wall in the corner is the jamb: it stands on the corner point
    expect(doorEnds(r.v).get('f2')).toMatchObject({ from: true });
  });
  it('hung in the corner it hangs straight on the end upright of the wall there, no post of its own', () => {
    const v = flipTextileHinge(put(ell, 'f1', [3.6, 2]).v, 'f1:to');
    const res = run(v);
    const side = res.production.free.find((f) => f.textileId === 'f2')!;
    // 2 m drawn: half a profile past the corner point at the door, so its end is flush with the door's face, and 15
    // in at the free end
    expect(side).toMatchObject({ length: 2000 + 20 - 15, start: -20 });
    expect(res.bom.lines.filter((l) => l.name.startsWith('Stolpe 94')).reduce((a, l) => a + l.qty, 0)).toBe(0);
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
    expect(pose.pose.hinge.a).toEqual([1.02, 2]);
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
  it('a door goes into an open gap of one door module: three walls round a 1 × 1, or two walls in line', () => {
    // Three sides drawn, the front left open
    const three: Variant = { ...base, textiles: lager.textiles.filter((t) => t.id !== 'fr') };
    const g = textileDoorGap(three, { x: 1.5, y: 2.05 })!;
    expect(g).toMatchObject({ a: [1.02, 2], b: [1.98, 2] });
    const r = placeTextileDoor(three, RULES, g.id, [1.5, 2], 'metre', [1.5, 1.4]);
    if ('error' in r) throw new Error(r.error);
    const [d] = textileDoors(r.v);
    expect(d.jambs.map((x) => x?.corner)).toEqual([true, true]);
    const res = run(r.v);
    expect(res.production.doors[0].pose.normal[1]).toBeLessThan(0);
    // The door's header holds the side walls in the corner as a 92LTX would: no foot plates on a 1 × 1 (X8)
    expect(res.production.free.map((f) => [f.textileId, f.supports.length])).toEqual([['s1', 0], ['s2', 0], ['bk', 0]]);
    // In line: 960 between two ends
    const line: Variant = { ...base, textiles: [{ id: 'l', from: [1, 2], to: [2, 2] }, { id: 'r', from: [2.96, 2], to: [4, 2] }] };
    const h = textileDoorGap(line, { x: 2.5, y: 2 })!;
    expect(h).toMatchObject({ id: 'gap:l:to:0', a: [2, 2], b: [2.96, 2] });
    // Not one module: nothing
    expect(textileDoorGap({ ...base, textiles: [{ id: 'l', from: [1, 2], to: [2, 2] }, { id: 'r', from: [3, 2], to: [4, 2] }] }, { x: 2.5, y: 2 })).toBeUndefined();
  });
});
