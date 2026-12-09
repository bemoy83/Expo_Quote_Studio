// Checks Byggeregler X6, X7, X8, X16 og P2 (docs/byggeregler.md).
import { describe, expect, it } from 'vitest';
import { addFreeTextile } from '../domain/textile/free';
import type { Point, Variant } from '../domain/types';
import { createVariant } from '../domain/variant';
import { RECIPES } from '../foga/recipes';
import { runEnds } from './textile/ends';
import { placeFrames } from './textile/placement';
import { RULES } from '../rules/rules';
import { bracePoints, freeFrames, splitRail, supportPoints } from './textile/free';
import { freeTextiles } from '../domain/textile/mounts';

const S = RECIPES.textileFrame.feet.support;
const draw = (v: Variant, a: Point, b: Point) => {
  const r = addFreeTextile(v, RULES, a, b);
  if ('error' in r) throw new Error(r.error);
  return r.v;
};
const island = () => createVariant('A', { width: 10, depth: 8, type: 'island' });
const frames = (v: Variant) => freeFrames(v, RECIPES.textileFrame, RULES.textile.inFrame, 'Firma', runEnds(v, RULES, placeFrames(v, RULES)));

describe('feet and braces', () => {
  // Bjørn 1.11.2026: a foot right at each free end, pulled in (at most 1 m) only where the gaps would be over 3 m
  // Bjørn 29.11.2026: 1 m is the standard 1 m frame, 970 (1000 − 30 in the building system)
  it('at least two from 1 m (970), at the ends', () => {
    expect(supportPoints(970, S)).toEqual([0, 970]);
    expect(supportPoints(1000, S)).toEqual([0, 1000]);
    expect(supportPoints(3000, S)).toEqual([0, 3000]);
  });
  it('one, in the middle, under 1 m', () => {
    expect(supportPoints(250, S)).toEqual([125]);
    expect(supportPoints(750, S)).toEqual([375]);
  });
  it('pulled in from the ends only as far as the 3 m gap needs, evenly over the length', () => {
    expect(supportPoints(4000, S)).toEqual([500, 3500]);
    expect(supportPoints(5000, S)).toEqual([1000, 4000]);
    // 6 m: two would need 1,5 m in each end, so three, at the ends
    expect(supportPoints(6000, S)).toEqual([0, 3000, 6000]);
    expect(supportPoints(7000, S)).toEqual([500, 3500, 6500]);
    expect(supportPoints(8000, S)).toEqual([1000, 4000, 7000]);
  });
  it('with an inset, a foot at a free end stays flush with the frame end', () => {
    expect(supportPoints(3000, S, undefined, 200)).toEqual([200, 2800]);
    expect(supportPoints(5000, S, undefined, 200)).toEqual([1000, 4000]);
    expect(supportPoints(2000, S, { from: true, to: false }, 200)).toEqual([1800]);
  });
  it('a corner post is a support', () => {
    // Up to 1 m out from a corner post it stands by itself (Bjørn 3.11.2026)
    expect(supportPoints(1000, S, { from: true, to: false })).toEqual([]);
    expect(supportPoints(750, S, { from: false, to: true })).toEqual([]);
    // Corner at one end: one foot, at the free end
    expect(supportPoints(2000, S, { from: true, to: false })).toEqual([2000]);
    expect(supportPoints(2000, S, { from: false, to: true })).toEqual([0]);
    // 4 m from the corner: pulled 1 m in
    expect(supportPoints(4000, S, { from: true, to: false })).toEqual([3000]);
    // 5 m from the corner: two feet, the end one at the end, evenly toward the corner
    expect(supportPoints(5000, S, { from: true, to: false })).toEqual([2500, 5000]);
    // Posts at both ends: feet only where they would be more than 3 m apart
    expect(supportPoints(3000, S, { from: true, to: true })).toEqual([]);
    expect(supportPoints(4000, S, { from: true, to: true })).toEqual([2000]);
  });
});

describe('braces', () => {
  const R = RECIPES.textileFrame;
  // Not at the feet: a foot plate has no brace (Bjørn 7.11.2026)
  it('evenly, so no two uprights are more than 2 m apart', () => {
    expect(bracePoints(2000, [], 2000, R.spliceBrace)).toEqual([]);
    expect(bracePoints(3000, [], 2000, R.spliceBrace)).toEqual([1500]);
    expect(bracePoints(4000, [], 2000, R.spliceBrace)).toEqual([2000]);
    expect(bracePoints(4500, [], 2000, R.spliceBrace)).toEqual([1500, 3000]);
  });
  it('one 150 mm each side of a splice', () => {
    expect(bracePoints(7000, [3500], 2000, R.spliceBrace)).toEqual([1675, 3350, 3650, 5325]);
  });
});

describe('rails', () => {
  it('Byggeregel X9: past 5 m the longest standard length, then a splice piece, always cut', () => {
    expect(splitRail(5000, 5000)).toEqual([5000]);
    expect(splitRail(7000, 5000)).toEqual([4970, 2030]);
    // The splice piece is cut even at a standard length: two standard lengths cannot be spliced onto each other
    expect(splitRail(5940, 5000)).toEqual([4970, 970]);
    // The splice piece is at least minSplice (50) over its two mitres (2 × 40): 4970 leaves 230, 5040 would leave 30
    expect(splitRail(5200, 5000)).toEqual([4970, 230]);
    expect(splitRail(5100, 5000)).toEqual([4970, 130]);
    // The next standard down is 4540, a tall frame's upright (X14), and fits as a rail piece too
    expect(splitRail(5090, 5000)).toEqual([4540, 550]);
    // Past one pair: equal pairs, standard and splice piece in turn, never two standard lengths side by side
    expect(splitRail(10250, 5000)).toEqual([4970, 155, 4970, 155]);
  });
});

describe('free-standing frame', () => {
  it('a straight run: two free ends, textile both sides', () => {
    const [f] = frames(draw(island(), [1, 2], [7, 2]));
    // A 6 m stroke is a 5970 frame, 15 in at each free end (X8), H = 2540. Rails 1 × 5970 is more than 5000: 4970 and a
    // 1000 splice piece (X9)
    expect(f).toMatchObject({ pos: 'T1', length: 5970, H: 2540, railCuts: [4970, 1000], uprights: 2, supports: [200, 2985, 5770], braceLength: 2460 });
    // The splice at 4970 gets a brace 150 each side; between, braces by the foot plate rule, none more than 3 m apart
    // (Bjørn 28.11.2026). The feet get none (Bjørn 7.11.2026)
    expect(f.braces).toEqual([2410, 4820, 5120]);
    // Both ends free: the splice is threaded with 609
    expect(f.spliceCode).toBe('609');
    // Couplings: 2 × 2 corner 617 + 3 braces × 2 × 600 + 2 × 609
    expect(f.parts.couplings).toBe(4 + 6 + 2);
    expect(f.parts.loose).toEqual([
      ['617', 4],
      ['609', 2],
      ['740', 3],
    ]);
    // 43TX: rails 2 × (4970 + 1000) and the two uprights
    expect(f.parts.cuts).toEqual([
      [4970, 2],
      [1000, 2],
      [2540, 2],
    ]);
    expect(f.parts.braces).toEqual({ qty: 3, length: 2460 });
    expect(f.faces.map((x) => [x.pos, x.W, x.pw, x.ph, x.fill])).toEqual([
      ['T1A', 5970, 6010, 2580, 'print'],
      ['T1B', 5970, 6010, 2580, 'print'],
    ]);
    expect(f.faces[0].fileName).toBe('Firma_T1A_5970x2540mm.pdf');
    expect(f.faces[0].perimeter).toBeCloseTo(2 * (5.97 + 2.54));
  });
  it('a splice between held ends is a 604 in the channel, not a threaded 609', () => {
    const v = draw(island(), [1, 2], [7, 2]);
    const id = freeTextiles(v)[0].id;
    const held = (from: boolean, to: boolean) => {
      const e = runEnds(v, RULES, [])
      const x = e.get(id)!
      return new Map([[id, { from: { ...x.from, held: from }, to: { ...x.to, held: to } }]])
    }
    const [f] = freeFrames(v, RECIPES.textileFrame, RULES.textile.inFrame, 'Firma', held(true, true));
    expect(f.spliceCode).toBe('604');
    // Two 604 in each of the two rails
    expect(f.parts.loose).toContainEqual(['604', 4]);
    // Held at one end only: still 609
    const [g] = freeFrames(v, RECIPES.textileFrame, RULES.textile.inFrame, 'Firma', held(true, false));
    expect(g.spliceCode).toBe('609');
  });
  it('a corner: shared post, outer face longer, inner face shorter', () => {
    // L: (1,2) → (4,2) then (4,2) → (4,5). The second run leaves the corner toward +y.
    let v = draw(island(), [1, 2], [4, 2]);
    v = draw(v, [4, 2], [4, 5]);
    const [f1, f2] = frames(v);
    expect(f1.corners).toEqual({ from: false, to: true });
    // The 92LTX leg reaches 57 from the outer corner, 20 outside the centre line, and the free end stands 15 in (X8):
    // rails 3000 − 37 − 15
    expect(f1.railCuts).toEqual([2948]);
    expect(f1.uprights).toBe(1);
    expect(f1.nCorners).toBe(1);
    expect(f1.parts.cuts).toEqual([
      [2948, 2],
      [2540, 1],
    ]);
    // Both rails are cut straight at the corner post, mitred at the free end; a splice is butt too (Bjørn 8.11.2026)
    expect(f1.parts.butt).toEqual([[2948, 1, 2]]);
    // The post is the support at the corner: one foot, flush with the free end
    expect(f1.supports).toEqual([200]);
    // Under 3 m from the free end to the corner post: no brace between (foot plate rule, Bjørn 28.11.2026)
    expect(f1.braces).toEqual([]);
    // Face A of (1,2) → (4,2) is the left normal (0, 1): the inner face, toward the other run
    expect(f1.faces.map((x) => [x.pos, x.W])).toEqual([
      ['T1A', 2965],
      ['T1B', 3005],
    ]);
    expect(f2.corners).toEqual({ from: true, to: false });
    expect(f2.railStart).toBe(37);
    // Run (4,2) → (4,5): face A is the left normal (−1, 0), toward where the first run comes from: inner
    expect(f2.faces.map((x) => x.W)).toEqual([2965, 3005]);
    expect(f2.supports).toEqual([2785]);
    expect(f2.braces).toEqual([]);
    // 617 into the post top and bottom, plus at the free end; no brace under 3 m
    expect(f2.parts.couplings).toBe(2 + 2);
  });
  it('X8: a standard 1 m frame (970) is 1 m and stands on two 740, flush with its ends', () => {
    const [f] = frames(draw(island(), [1, 2], [2, 2]));
    expect(f).toMatchObject({ supports: [200, 770], foot: { code: '740' } });
  });
  it('a short wall stands on one small foot plate', () => {
    const [f] = frames(draw(island(), [1, 2], [1.5, 2]));
    expect(f).toMatchObject({ supports: [235], foot: { code: '730' } });
  });
  it('white and the customer’s own textile have no print file', () => {
    let v = draw(island(), [1, 2], [3, 2]);
    v = { ...v, textiles: [{ ...freeTextiles(v)[0], a: { fill: 'white' }, b: { fill: 'reuse' } }] };
    const [f] = frames(v);
    expect(f.faces.map((x) => [x.fill, x.fileName])).toEqual([
      ['white', null],
      ['reuse', null],
    ]);
  });
});
