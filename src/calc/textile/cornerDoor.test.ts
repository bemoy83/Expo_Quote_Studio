import { describe, expect, it } from 'vitest';
import { createVariant } from '../../domain/variant';
import { doorEnds, flipTextileHinge, placeTextileDoor, removeTextileDoor, textileDoorGap, textileDoors } from '../../domain/textile/door';
import type { FreeTextile, Variant } from '../../domain/types';
import { RULES } from '../../rules/rules';
import { clearTextileSwing } from '../../domain/doors';
import { calc } from '../calc';
import { textilePosts } from '../../domain/textile/posts';
import { freeGripEnds, runNormal } from '../../domain/textile/free';
import { STANDARD } from '../grunnlag';

const EXHIBITOR = { payer: 'utstiller', ral: '9010' } as const;
const run = (v: Variant) => calc(v, STANDARD, EXHIBITOR);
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
  if ('error' in r) throw new Error(r.error.kode);
  return r;
};
const runs = (v: Variant) => v.textiles.map((t) => [t.id, (t as FreeTextile).from, (t as FreeTextile).to]);

describe('Byggeregel X21: tekstildør i hjørne (Bjørn 6.12.2026)', () => {
  it('pressed less than half a door from a corner, it goes into the corner: the wall there is its jamb, 1000 c/c', () => {
    const r = put(ell, 'f1', [3.6, 2]);
    // The module 3–4, the opening half a profile in at each end: 3,02–3,98, and the run's piece between is gone
    expect([r.a, r.b]).toEqual([
      [3.02, 2],
      [3.98, 2],
    ]);
    expect(runs(r.v)).toEqual([
      ['f1', [1, 2], [3, 2]],
      ['f2', [4, 2], [4, 4]],
    ]);
    const [d] = textileDoors(r.v);
    expect(d.jambs[1]).toMatchObject({ run: { id: 'f2' }, end: 'from', corner: true, at: 'to' });
    // In the corner the door and the wall share a 194 on the corner point: textile on the wall's side toward the door,
    // its groove kept free (Bjørn 15.12.2026); the wall's end is no jamb of its own
    expect([...textilePosts(r.v).values()]).toEqual([{ p: [4, 2], ends: 1, forced: 'door' }]);
    expect(doorEnds(r.v).get('f2')).toBeUndefined();
  });
  it('Byggeregel M7: the side of the wall’s end turned to the door without textile is a channel the door couples to: no 194 (Bjørn 15.12.2026)', () => {
    // f2 leaves the corner (4, 2) toward +y; the door lies toward −x of it: its face toward the door is the one whose
    // normal points to −x
    const face = (['a', 'b'] as const).find((k) => runNormal(ell.textiles[1] as FreeTextile, k)[0] < 0)!;
    const other = face === 'a' ? 'b' : 'a';
    const bare = (k: 'a' | 'b'): Variant => ({ ...ell, textiles: [ell.textiles[0], { ...ell.textiles[1], [k]: { fill: 'none' } }] });
    // No textile toward the door: the frame's end is the jamb, as in a lager (X21)
    const lager = put(bare(face), 'f1', [3.6, 2]).v;
    expect([...textilePosts(lager).values()]).toEqual([]);
    expect(doorEnds(lager).get('f2')).toMatchObject({ from: true });
    // Textile toward the door, none on the far side: its groove stays free, the door stands its own 194 there
    const seen = put(bare(other), 'f1', [3.6, 2]).v;
    expect([...textilePosts(seen).values()]).toEqual([{ p: [4, 2], ends: 1, forced: 'door' }]);
    expect(doorEnds(seen).get('f2')).toBeUndefined();
    // Still the door's jamb: no end grip there (X12)
    expect(freeGripEnds(seen, seen.textiles.find((t) => t.id === 'f2') as FreeTextile)).toEqual(['to']);
  });
  it('hung in the corner it hangs on the 194 it shares with the wall there, which stops at the post’s face', () => {
    const v = flipTextileHinge(put(ell, 'f1', [3.6, 2]).v, 'td1');
    const res = run(v);
    const side = res.production.free.find((f) => f.textileId === 'f2')!;
    // 2 m drawn: half a profile short of the corner point at the post, and 20 in at the free end
    expect(side).toMatchObject({ length: 2000 - 20 - 20, start: 20 });
    expect(res.bom.lines.filter((l) => l.name.startsWith('Stolpe 94')).reduce((a, l) => a + l.qty, 0)).toBe(0);
    expect(res.bom.lines.filter((l) => l.name.startsWith('Stolpe 194')).reduce((a, l) => a + l.qty, 0)).toBe(1);
  });
  it('a corner at the run start works the same way', () => {
    const v: Variant = {
      ...base,
      textiles: [
        { id: 'f2', from: [1, 4], to: [1, 2] },
        { id: 'f1', from: [1, 2], to: [4, 2] },
      ],
    };
    const r = put(v, 'f1', [1.3, 2], [1.2, 2.6]);
    expect(runs(r.v)).toEqual([
      ['f2', [1, 4], [1, 2]],
      ['f1', [2, 2], [4, 2]],
    ]);
    const [d] = textileDoors(r.v);
    expect(d).toMatchObject({ id: 'td1', a: [1.02, 2], b: [1.98, 2] });
    expect(d.jambs.map((j) => [j.run.id, j.corner])).toEqual([
      ['f2', true],
      ['f1', false],
    ]);
    // Aimed into +y near the corner: swings that way, hung in the corner
    expect(d.door).toMatchObject({ swing: 1 });
    expect(d.door.hinge).toBeUndefined();
    const pose = run(r.v).production.doors[0];
    expect(pose.pose.normal[1]).toBeGreaterThan(0);
    expect(pose.pose.hinge.a).toEqual([1.02, 2]);
  });
  it('a front exactly one module between two corners becomes the door, and taking it away draws the front again', () => {
    const r = put(lager, 'fr', [1.5, 2], [1.5, 1.4]);
    expect(r.v.textiles.map((t) => t.id)).toEqual(['s1', 's2', 'bk']);
    const [d] = textileDoors(r.v);
    expect(d).toMatchObject({ a: [1.02, 2], b: [1.98, 2] });
    expect(d.jambs.map((j) => j.run.id)).toEqual(['s1', 's2']);
    expect(d.jambs.map((x) => x?.corner)).toEqual([true, true]);
    const res = run(r.v);
    // Swings out of the lager (−y), the face toward the room on each frame is the side wall's inner face
    expect(res.production.doors[0].pose.normal[1]).toBeLessThan(0);
    expect(res.production.doors[0].faces.map((x) => x.side)).toEqual([1, 1, -1, -1]);
    const back = removeTextileDoor(r.v, d.id);
    expect(runs(back).at(-1)?.slice(1)).toEqual([
      [1, 2],
      [2, 2],
    ]);
    expect(textileDoors(back)).toEqual([]);
  });
  it('a corner door that would leave a piece shorter than a textile wall is refused', () => {
    const v: Variant = {
      ...base,
      textiles: [
        { id: 'f1', from: [1, 2], to: [2.1, 2] },
        { id: 'f2', from: [2.1, 2], to: [2.1, 4] },
      ],
    };
    expect(placeTextileDoor(v, RULES, 'f1', [1.8, 2], 'metre')).toMatchObject({ error: expect.any(Object) });
  });
  it('a door goes into an open gap of one door module: three walls round a 1 × 1, or two walls in line', () => {
    // Three sides drawn, the front left open
    const three: Variant = { ...base, textiles: lager.textiles.filter((t) => t.id !== 'fr') };
    const g = textileDoorGap(three, RULES, { x: 1.5, y: 2.3 })!;
    expect(g).toMatchObject({ a: [1.02, 2], b: [1.98, 2] });
    const r = placeTextileDoor(three, RULES, g.id, [1.5, 2], 'metre', [1.5, 1.4]);
    if ('error' in r) throw new Error(r.error.kode);
    const [d] = textileDoors(r.v);
    expect(d.jambs.map((x) => x?.corner)).toEqual([true, true]);
    const res = run(r.v);
    expect(res.production.doors[0].pose.normal[1]).toBeLessThan(0);
    // The door's header holds the side walls in the corner as a 92LTX would: no foot plates on a 1 × 1 (X8)
    expect(res.production.free.map((f) => [f.textileId, f.supports.length])).toEqual([
      ['s1', 0],
      ['s2', 0],
      ['bk', 0],
    ]);
    // In line: also 1000 between the drawn ends, the uprights centred on them
    const line: Variant = {
      ...base,
      textiles: [
        { id: 'l', from: [1, 2], to: [2, 2] },
        { id: 'r', from: [3, 2], to: [4, 2] },
      ],
    };
    const h = textileDoorGap(line, RULES, { x: 2.5, y: 2 })!;
    expect(h).toMatchObject({ id: 'gap:l:to:0:p', a: [2.02, 2], b: [2.98, 2] });
    // Shorter than one module: nothing
    expect(
      textileDoorGap(
        {
          ...base,
          textiles: [
            { id: 'l', from: [1, 2], to: [2, 2] },
            { id: 'r', from: [2.96, 2], to: [4, 2] },
          ],
        },
        RULES,
        { x: 2.5, y: 2 },
      ),
    ).toBeUndefined();
  });
  it('a run in line ending one module short of a wall at a right angle takes a door (Bjørn 6.12.2026)', () => {
    // The front from the left to 2, the side wall coming forward to 3: one module between the drawn points
    const v: Variant = {
      ...base,
      textiles: [
        { id: 'h', from: [0, 2], to: [2, 2] },
        { id: 's', from: [3, 0], to: [3, 2] },
      ],
    };
    const g = textileDoorGap(v, RULES, { x: 2.5, y: 2.35 })!;
    expect(g).toMatchObject({ a: [2.02, 2], b: [2.98, 2] });
    const r = placeTextileDoor(v, RULES, g.id, [2.5, 2], 'metre');
    if ('error' in r) throw new Error(r.error.kode);
    const [d] = textileDoors(r.v);
    expect(d.jambs.map((x) => x && [x.run.id, x.corner])).toEqual([
      ['h', false],
      ['s', true],
    ]);
    // In line the frame is the jamb, reaching half a profile past its drawn point; in the corner a 194 shared with the
    // side wall (Bjørn 15.12.2026)
    expect(doorEnds(r.v).get('h')).toMatchObject({ to: true, trim: { to: -0.02 }, corner: { to: false } });
    expect(doorEnds(r.v).get('s')).toBeUndefined();
    expect([...textilePosts(r.v).values()].map((x) => x.p)).toEqual([[3, 2]]);
  });
  it('a gap longer than one module takes the door at the end nearest the pointer and fills the rest with textile wall', () => {
    const v: Variant = {
      ...base,
      textiles: [
        { id: 'h', from: [0, 2], to: [1, 2] },
        { id: 's', from: [3, 0], to: [3, 2] },
      ],
    };
    // Near the run in line: the door after it, a new run from the door to the corner
    const near = placeTextileDoor(v, RULES, textileDoorGap(v, RULES, { x: 1.4, y: 2 })!.id, [1.4, 2], 'metre');
    if ('error' in near) throw new Error(near.error.kode);
    expect(runs(near.v)).toEqual([
      ['h', [0, 2], [1, 2]],
      ['s', [3, 0], [3, 2]],
      ['ft1', [2, 2], [3, 2]],
    ]);
    expect(textileDoors(near.v)[0]).toMatchObject({ a: [1.02, 2], b: [1.98, 2] });
    expect(textileDoors(near.v)[0].jambs.map((j) => j.run.id)).toEqual(['h', 'ft1']);
    // Near the corner: the run in line reaches on to the door
    const far = placeTextileDoor(v, RULES, textileDoorGap(v, RULES, { x: 2.6, y: 2 })!.id, [2.6, 2], 'metre');
    if ('error' in far) throw new Error(far.error.kode);
    expect(runs(far.v)).toEqual([
      ['h', [0, 2], [2, 2]],
      ['s', [3, 0], [3, 2]],
    ]);
    expect(textileDoors(far.v)[0]).toMatchObject({ a: [2.02, 2], b: [2.98, 2] });
    expect(textileDoors(far.v)[0].jambs.map((j) => j.run.id)).toEqual(['h', 's']);
    // A rest shorter than a textile wall: no door there
    const tight: Variant = {
      ...base,
      textiles: [
        { id: 'h', from: [0, 2], to: [1.9, 2] },
        { id: 's', from: [3, 0], to: [3, 2] },
      ],
    };
    expect(textileDoorGap(tight, RULES, { x: 2.5, y: 2 })).toBeUndefined();
  });
});

describe('Byggeregel X21: tekstildør mot en Flex-stolpe (Bjørn 6.12.2026)', () => {
  // A 4 × 3 corner stand: stand walls left (x = 0) and back (y = 0); a textile wall from the back to the front at x = 1
  const stand: Variant = {
    ...createVariant('A', { width: 4, depth: 3, type: 'island' }),
    walls: [
      { id: 'w1', from: [0, 3], to: [0, 0] },
      { id: 'w2', from: [0, 0], to: [4, 0] },
    ],
    textiles: [{ id: 't', from: [1, 0.06], to: [1, 3] }],
  };
  it('the end post of the stand wall is a jamb: the door 1000 c/c from its centre to the textile wall', () => {
    const g = textileDoorGap(stand, RULES, { x: 0.5, y: 2.8 })!;
    expect(g).toMatchObject({ a: [0.98, 3], b: [0.02, 3] });
    const r = placeTextileDoor(stand, RULES, g.id, [0.5, 3], 'metre', [0.5, 3.6]);
    if ('error' in r) throw new Error(r.error.kode);
    const [d] = textileDoors(r.v);
    // The Flex post at one end; at the textile wall's end, in a corner, a 194 they share (Bjørn 15.12.2026)
    expect(d).toMatchObject({
      posts: [
        [1, 3],
        [0, 3],
      ],
      own: [],
    });
    expect(d.jambs.map((j) => j.run.id)).toEqual(['t']);
    const res = run(r.v);
    // Built, the leaf and header as against a textile wall; the textile wall meets the door on their 194, no jamb of its own
    expect(res.production.doors).toHaveLength(1);
    expect(res.production.doors[0].header.W).toBe(960);
    expect(doorEnds(r.v).get('t')).toBeUndefined();
  });
  it('on the stand edge it swings into the stand, aimed out or not (D7: no floor outside the stand)', () => {
    const g = textileDoorGap(stand, RULES, { x: 0.5, y: 3 })!;
    const r = placeTextileDoor(stand, RULES, g.id, [0.5, 3], 'metre', [0.5, 3.6]);
    if ('error' in r) throw new Error(r.error.kode);
    const v = clearTextileSwing(r.v, r.door)!;
    expect(run(v).production.doors[0].pose.normal[1]).toBeLessThan(0);
  });
  it('a post in a T or in line works too, and a longer gap puts the door at the post, the textile wall filling the rest', () => {
    // An inner Flex wall across the front at x = 3, the textile wall ending 2 m from it: in a T on its end post
    const t: Variant = { ...stand, walls: [...stand.walls, { id: 'w3', from: [3, 0], to: [3, 3] }] };
    const r = placeTextileDoor(t, RULES, textileDoorGap(t, RULES, { x: 1.4, y: 3 })!.id, [1.4, 3], 'metre');
    if ('error' in r) throw new Error(r.error.kode);
    const [d] = textileDoors(r.v);
    expect(d).toMatchObject({ a: [2.02, 3], b: [2.98, 3], posts: [[3, 3]] });
    expect(runs(r.v)).toEqual([
      ['t', [1, 0.06], [1, 3]],
      ['ft1', [1, 3], [2, 3]],
    ]);
    // In line: a Flex wall going on beyond the door
    const line: Variant = { ...base, walls: [{ id: 'w', from: [3, 2], to: [5, 2] }], textiles: [{ id: 'l', from: [0, 2], to: [2, 2] }] };
    expect(textileDoorGap(line, RULES, { x: 2.5, y: 2 })).toMatchObject({ a: [2.02, 2], b: [2.98, 2] });
    // A Flex wall across the opening: nothing
    const across: Variant = { ...line, walls: [...line.walls, { id: 'x', from: [2.5, 1], to: [2.5, 3] }] };
    expect(textileDoorGap(across, RULES, { x: 2.7, y: 2 })).toBeUndefined();
  });
});
