// Byggeregel X23, T mot ramme på vegg (Bjørn 9.12.2026): a T always splits the wall that runs through it, a frame on a
// system wall too, on a 194; every textile groove stays reachable.
import { describe, expect, it } from 'vitest';
import { RULES } from '../../rules/rules';
import { createVariant } from '../variant';
import { drawTextile } from './brush';
import { placeTextileDoor, textileDoors } from './door';
import { textilePosts } from './posts';
import { freeCorners, setLoose } from './cornerJoin';
import { calc } from '../../calc/calc';
import { settle } from '../../ui/editor/edits';
import type { Point, Variant } from '../types';
import { STANDARD } from '../../calc/grunnlag';

const draw = (v: Variant, a: Point, b: Point, at: { x: number; y: number }) => {
  const r = drawTextile(v, RULES, a, b, at, 'metre');
  if ('error' in r) throw new Error(r.error.kode);
  return settle(r.v, () => 0);
};
const res = (v: Variant) => calc(v, STANDARD, { payer: 'utstiller', ral: '9010' });
const corner = () => createVariant('A', { width: 4, depth: 3, type: 'corner' });
/** A frame on the whole left stand wall, and a textile wall drawn to its middle at 1 m. */
const tee = () => draw(draw(corner(), [0, 3], [0, 0], { x: 0.05, y: 3 }), [0, 1], [1, 1], { x: 0, y: 1 });

describe('a T against a frame on a stand wall splits the frame on a 194', () => {
  it('the frame is split at the T, all three ends on one 194 where the centre lines meet', () => {
    const v = tee();
    expect(v.textiles.map((t) => [t.id, t.from, t.to])).toEqual([
      ['t1', [0.04, 0.015], [0.04, 0.985]],
      ['t2', [0.04, 1.015], [0.04, 2.985]],
      ['ft1', [0, 1], [1, 1]],
    ]);
    expect([...textilePosts(v).values()]).toEqual([{ p: [0.04, 1], ends: 3, forced: 'tee' }]);
    const r = res(v);
    // Each piece ends at the 194's side; the free run from its side too (not 60 mm from the wall line against the frame)
    expect(r.production.pieces.map((p) => [p.textileId, p.W, p.trim])).toEqual([
      ['t1', 960, { from: 0, to: 5 }],
      ['t2', 1960, { from: 5, to: 0 }],
    ]);
    expect(r.production.free.find((f) => f.textileId === 'ft1')).toMatchObject({ start: 60, length: 920 });
    expect(r.production.textilePosts).toEqual([{ p: [0.04, 1], H: 2540 }]);
  });
  it('whichever is drawn first', () => {
    const v = draw(draw(corner(), [0, 1], [1, 1], { x: 0, y: 1 }), [0, 3], [0, 0], { x: 0.05, y: 3 });
    expect(v.textiles.filter((t) => t.from[0] === 0.04).map((t) => [t.from, t.to])).toEqual([
      [
        [0.04, 0.015],
        [0.04, 0.985],
      ],
      [
        [0.04, 1.015],
        [0.04, 2.985],
      ],
    ]);
  });
  it("a door in the T's corner hangs on the 194 the frame is split on (the door wins)", () => {
    const r = placeTextileDoor(tee(), RULES, 'ft1', [0.5, 1]);
    if ('error' in r) throw new Error(r.error.kode);
    const s = settle(r.v, () => 0);
    const [d] = textileDoors(s);
    expect(d.posts).toEqual([[0.04, 1]]);
    expect(res(s).production.textilePosts).toContainEqual({ p: [0.04, 1], H: 2540, floor: true });
  });
  it('no split nearer a frame end than the shortest frame: it stays a corner or stops there', () => {
    const v = draw(draw(corner(), [0, 3], [0, 1.2], { x: 0.05, y: 3 }), [0, 1.1], [1, 1.1], { x: 0, y: 1.1 });
    expect(v.textiles.filter((t) => t.from[0] === 0.04)).toHaveLength(1);
  });
  it('«Løs opp» keeps the frame whole, the run standing against its face (X24, X11), and «Koble» splits it again', () => {
    const v = tee();
    const c = freeCorners(v).find((k) => k.ends.length === 3)!;
    expect(c).toMatchObject({ at: [0.04, 1], post: true, forced: 'tee', canLoose: true });
    const whole = settle(setLoose(v, c, true), () => 0);
    expect(whole.textiles.filter((t) => t.from[0] === 0.04).map((t) => [t.from, t.to])).toEqual([
      [
        [0.04, 0.015],
        [0.04, 2.985],
      ],
    ]);
    expect(textilePosts(whole).size).toBe(0);
    expect(res(whole).production.free.find((f) => f.textileId === 'ft1')).toMatchObject({ stopped: { from: true, to: false } });
    const l = freeCorners(whole).find((k) => k.loose)!;
    expect(l).toMatchObject({ at: [0, 1], ends: [{ id: 'ft1', e: 'from' }], canLoose: true });
    const split = settle(setLoose(whole, l, false), () => 0);
    expect(split.textiles.filter((t) => t.from[0] === 0.04)).toHaveLength(2);
    expect(split.textiles.find((t) => t.id === 'ft1')!.loose).toBeUndefined();
  });
});
