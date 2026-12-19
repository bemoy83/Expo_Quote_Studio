// Byggeregel X24 «Løs opp» (Bjørn 9.12.2026): one switch for every coupling of textile walls. Let go, one frame stands
// against the other's face: the shorter in a corner, the branch in a T.
import { describe, expect, it } from 'vitest';
import { RULES } from '../../rules/rules';
import { createVariant } from '../variant';
import { drawTextile } from './brush';
import { freeCorners, setLoose } from './cornerJoin';
import { textilePosts } from './posts';
import { cornerEnds, cornerGroup } from './corners';
import { calc } from '../../calc/calc';
import { settle } from '../../ui/editor/edits';
import { frameCouplings, loosenCorner, loosenFrame } from '../../calc/textile/loosen';
import type { Point, Variant } from '../types';
import { STANDARD } from '../../calc/grunnlag';

const res = (v: Variant) => calc(v, STANDARD, { payer: 'utstiller', ral: '9010' });
const island = createVariant('A', { width: 6, depth: 5, type: 'island' });
const draw = (v: Variant, a: Point, b: Point, at: { x: number; y: number }) => {
  const r = drawTextile(v, RULES, a, b, at, 'metre');
  if ('error' in r) throw new Error(r.error.kode);
  return settle(r.v, () => 0);
};
const at = (v: Variant, p: Point) => freeCorners(v).find((c) => Math.abs(c.at[0] - p[0]) < 1e-6 && Math.abs(c.at[1] - p[1]) < 1e-6)!;
const loosen = (v: Variant, p: Point, on = true) => settle(setLoose(v, at(v, p), on), () => 0);
const frame = (v: Variant, id: string) => res(v).production.free.find((f) => f.textileId === id)!;

describe('Byggeregel X24: loose ends, where a frame cannot move off', () => {
  it('a 92LTX corner let go: the shorter frame stands against the longer one, clear of its foot plate', () => {
    const v: Variant = {
      ...island,
      textiles: [
        { id: 'f', from: [1, 2], to: [4, 2] },
        { id: 's', from: [4, 2], to: [4, 4] },
      ],
    };
    expect(cornerEnds(v).get('f')).toEqual({ to: [0, 1] });
    const l = loosen(v, [4, 2]);
    expect(l.textiles.map((t) => t.loose)).toEqual([['to'], ['from']]);
    expect(cornerEnds(l).get('f')).toEqual({});
    expect(res(l).production.cornerPosts).toEqual([]);
    // 3 m: a free end at the corner too; 2 m: stops where its plates are clear of the 3 m's plate at its end (740,
    // 400 across: 200 from its centre line), with a plate of its own there (Bjørn 9.12.2026: a plate holds only its frame)
    expect(frame(l, 'f').length).toBe(3000 - 2 * 20);
    expect(frame(l, 's')).toMatchObject({ length: 2000 - 20 - 200, stopped: { from: true, to: false } });
    expect(frame(l, 's').supports[0]).toBe(200);
    expect(at(l, [4, 2])).toMatchObject({ loose: true, canLoose: true });
    // «Koble»: the 92LTX again
    const back = loosen(l, [4, 2], false);
    expect(back.textiles.every((t) => !t.loose)).toBe(true);
    expect(res(back).production.cornerPosts).toHaveLength(1);
  });
  it('a T of free-standing walls let go: the wall running through is one again, the branch stands against it', () => {
    const v = draw(draw(island, [1, 2], [5, 2], { x: 1, y: 2 }), [3, 2], [3, 4], { x: 3, y: 4 });
    expect(v.textiles).toHaveLength(3);
    expect(textilePosts(v).size).toBe(1);
    const l = loosen(v, [3, 2]);
    expect(l.textiles.map((t) => [t.from, t.to, t.loose, t.posts])).toEqual([
      [[1, 2], [5, 2], undefined, undefined],
      [[3, 2], [3, 4], ['from'], undefined],
    ]);
    expect(textilePosts(l).size).toBe(0);
    // No plate of the 4 m wall where the branch meets it: the branch stands right against its face
    expect(frame(l, l.textiles[0].id).supports).toEqual([480, 3480]);
    expect(frame(l, l.textiles[1].id)).toMatchObject({ stopped: { from: true, to: false }, length: 2000 - RULES.textile.depth * 500 - 20 });
    // «Koble»: split on a 194 again
    const back = loosen(l, [3, 2], false);
    expect(back.textiles).toHaveLength(3);
    expect([...textilePosts(back).values()]).toEqual([{ p: [3, 2], ends: 3, forced: 'tee' }]);
  });
  it('a corner of frames on two stand walls let go: no 194, the frame on the shorter wall moved against the other (X10)', () => {
    const corner = createVariant('A', { width: 4, depth: 3, type: 'corner' });
    const v = draw(draw(corner, [0, 3], [0, 0], { x: 0.05, y: 2 }), [0, 0], [4, 0], { x: 2, y: 0.05 });
    expect(textilePosts(v).size).toBe(1);
    const c = freeCorners(v).find((k) => k.ends.length === 2)!;
    expect(c.canLoose).toBe(true);
    const l = settle(setLoose(v, c, true), () => 0);
    expect(textilePosts(l).size).toBe(0);
    const r = res(l);
    expect(r.production.textilePosts).toEqual([]);
    expect(r.production.pieces.every((p) => !p.postShare)).toBe(true);
    const lc = freeCorners(l).find((k) => k.loose)!;
    expect(lc.ends).toHaveLength(2);
    const back = settle(setLoose(l, lc, false), () => 0);
    expect(textilePosts(back).size).toBe(1);
  });
  it('a door at a loose corner stands on its own 194 on a foot plate, the frames against it', () => {
    const v: Variant = {
      ...island,
      textiles: [
        { id: 'f', from: [1, 2], to: [3, 2], loose: ['to'] },
        { id: 's', from: [3, 2], to: [3, 4], loose: ['from'] },
      ],
      textileDoors: [{ id: 'td1', from: [3, 2], to: [4, 2], swing: 1 }],
    };
    const r = res(v);
    expect(r.production.doors[0].own.map((o) => o.p)).toContainEqual([3, 2]);
    expect(frame(v, 'f')).toMatchObject({ stopped: { from: false, to: true } });
    expect(frame(v, 's')).toMatchObject({ stopped: { from: true, to: false } });
    expect(at(v, [3, 2]).canLoose).toBe(false);
  });
  it('a free-standing wall coupled to the end of a frame on a stand wall let go: it stands against the frame', () => {
    const corner = createVariant('A', { width: 4, depth: 3, type: 'corner' });
    const v = draw(draw(corner, [0, 3], [0, 1], { x: 0.05, y: 2 }), [0, 1], [1, 1], { x: 0.5, y: 1 });
    expect(textilePosts(v).size).toBe(1);
    const l = loosen(v, at(v, [...textilePosts(v).values()][0].p).at);
    expect(textilePosts(l).size).toBe(0);
    const f = frame(l, 'ft1');
    expect(f.stopped).toEqual({ from: true, to: false });
    expect(at(l, [0, 1])).toMatchObject({ loose: true, canLoose: true });
  });
  it('a branch let go where the wall running through has a plate stops clear of it (F2)', () => {
    const v = draw(draw(island, [1, 2], [5, 2], { x: 1, y: 2 }), [1.5, 2], [1.5, 4], { x: 1.5, y: 4 });
    const l = loosen(v, [1.5, 2]);
    const [through, branch] = l.textiles;
    expect(frame(l, through.id).supports).toEqual([480, 3480]);
    expect(frame(l, branch.id)).toMatchObject({ stopped: { from: true, to: false }, length: 2000 - 200 - 20 });
  });
});

describe('Byggeregel X24: løs opp moves the frame that yields off, its length kept (Bjørn 10.12.2026)', () => {
  const off = (v: Variant, p: Point) => settle(loosenCorner(v, RULES, at(v, p)), () => 0);
  it("a 92LTX corner: the shorter frame moves off clear of the other's foot plate, and both move on their own", () => {
    const v: Variant = {
      ...island,
      textiles: [
        { id: 'f', from: [1, 2], to: [4, 2] },
        { id: 's', from: [4, 2], to: [4, 4] },
      ],
    };
    const l = off(v, [4, 2]);
    // 740 is 400 across: 200 from the 3 m's line, less the 20 its own free end stands in
    expect(l.textiles.map((t) => [t.id, t.from, t.to, t.loose])).toEqual([
      ['f', [1, 2], [4, 2], undefined],
      ['s', [4, 2.18], [4, 4.18], undefined],
    ]);
    expect(cornerEnds(l).get('f')).toEqual({});
    expect([frame(l, 'f').length, frame(l, 's').length]).toEqual([2960, 1960]);
    expect(cornerGroup(l, 'f')).toEqual(['f']);
    expect(freeCorners(l)).toEqual([]);
  });
  it('a T: the wall running through is one again, the branch moves off its face', () => {
    const v = draw(draw(island, [1, 2], [5, 2], { x: 1, y: 2 }), [3, 2], [3, 4], { x: 3, y: 4 });
    const l = off(v, [3, 2]);
    expect(l.textiles.map((t) => [t.from, t.to, t.loose])).toEqual([
      [[1, 2], [5, 2], undefined],
      // Its free end stands in 20, as deep as half the wall's 40: it already stands at the face, so it stays
      // where it is drawn, loose (or it would couple again)
      [[3, 2], [3, 4], ['from']],
    ]);
    expect(textilePosts(l).size).toBe(0);
  });
  it('a T where the wall running through has a plate: the branch moves clear of it', () => {
    const v = draw(draw(island, [1, 2], [5, 2], { x: 1, y: 2 }), [1.5, 2], [1.5, 4], { x: 1.5, y: 4 });
    const l = off(v, [1.5, 2]);
    expect(l.textiles[1]).toMatchObject({ from: [1.5, 2.18], to: [1.5, 4.18] });
  });
  it('a free-standing wall coupled to a frame on a stand wall moves off its face', () => {
    const corner = createVariant('A', { width: 4, depth: 3, type: 'corner' });
    const v = draw(draw(corner, [0, 3], [0, 1], { x: 0.05, y: 2 }), [0, 1], [1, 1], { x: 0.5, y: 1 });
    const l = off(v, [...textilePosts(v).values()][0].p);
    expect(l.textiles.find((t) => t.id === 'ft1')).toMatchObject({ from: [0.04, 1], to: [1.04, 1] });
    // It stands at the frame's face, its end on that frame's line: loose there, or it would couple again
    expect(l.textiles.find((t) => t.id === 'ft1')?.loose).toEqual(['from']);
    expect(textilePosts(l).size).toBe(0);
  });
  it("where it cannot move off (the stand's edge), its end stays loose and it is built shorter", () => {
    const v: Variant = {
      ...island,
      textiles: [
        { id: 'f', from: [1, 2], to: [4, 2] },
        { id: 's', from: [4, 2], to: [4, 5] },
      ],
    };
    const l = off(v, [4, 2]);
    expect(l.textiles.find((t) => t.id === 's')).toMatchObject({ from: [4, 2], to: [4, 5], loose: ['from'] });
    expect(frame(l, 's')).toMatchObject({ stopped: { from: true, to: false } });
  });
  it('only the ends let go at that point move: a frame loose elsewhere stays where it stands', () => {
    const v: Variant = {
      ...island,
      textiles: [
        { id: 'f', from: [1, 2], to: [4, 2] },
        { id: 's', from: [4, 2], to: [4, 4], loose: ['from'] },
        { id: 'g', from: [1, 4], to: [2, 4] },
        { id: 'h', from: [2, 4], to: [2, 3] },
      ],
    };
    const l = off(v, [2, 4]);
    expect(l.textiles.find((t) => t.id === 's')).toEqual({ id: 's', from: [4, 2], to: [4, 4], loose: ['from'] });
    expect(frameCouplings(l, 'g')).toEqual([]);
  });
});

describe('Byggeregel M5, X24: «Løsne» on a frame lets all its couplings go, it yielding (Bjørn 10.12.2026)', () => {
  it('the frame chosen yields, even the longer one, and its length is kept', () => {
    const v: Variant = {
      ...island,
      textiles: [
        { id: 'f', from: [1, 2], to: [4, 2] },
        { id: 's', from: [4, 2], to: [4, 4] },
      ],
    };
    expect(frameCouplings(v, 'f')).toHaveLength(1);
    const l = settle(loosenFrame(v, RULES, 'f'), () => 0);
    expect(l.textiles.map((t) => [t.id, t.from, t.to, t.loose])).toEqual([
      ['f', [0.82, 2], [3.82, 2], undefined],
      ['s', [4, 2], [4, 4], undefined],
    ]);
    expect(frameCouplings(l, 'f')).toEqual([]);
  });
  it('a U: the middle one let go at both ends, moved where it can, loose where it cannot', () => {
    const v: Variant = {
      ...island,
      textiles: [
        { id: 'l', from: [1, 3], to: [1, 1] },
        { id: 'm', from: [1, 1], to: [3, 1] },
        { id: 'r', from: [3, 1], to: [3, 3] },
      ],
    };
    const l = settle(loosenFrame(v, RULES, 'm'), () => 0);
    expect(frameCouplings(l, 'm')).toEqual([]);
    expect(cornerEnds(l).get('m')).toEqual({});
    expect(l.textiles.find((t) => t.id === 'm')).toMatchObject({ from: [1, 1], to: [3, 1], loose: ['from', 'to'] });
  });
  it('in a T, Løsne on the wall running through lets the branch go: the wall is one again', () => {
    const v = draw(draw(island, [1, 2], [5, 2], { x: 1, y: 2 }), [3, 2], [3, 4], { x: 3, y: 4 });
    const l = settle(loosenFrame(v, RULES, v.textiles[0].id), () => 0);
    expect(l.textiles.map((t) => [t.from, t.to])).toEqual([
      [
        [1, 2],
        [5, 2],
      ],
      [
        [3, 2],
        [3, 4],
      ],
    ]);
  });
});
