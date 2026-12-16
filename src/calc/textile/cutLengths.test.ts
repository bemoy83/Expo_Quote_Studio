// Byggeregel X9: 43TX in a standard length is rented per metre; any other length is cut for the job (cost rule 2).
import { describe, expect, it } from 'vitest';
import { innerCornerGap, RECIPES, standardLengths } from '../../foga/recipes';
import { ITEM } from '../../pricing/data';
import { DEFAULT_PRICING } from '../../pricing/data';
import { EXAMPLE_BASIS } from '../../cost/basis';
import { cutMaterial, labourCost } from '../../cost/model';
import { frameParts, isStandardLength, splitRail } from './common';
import { frameUses } from './lines';
import { lengthKind, standardChoices } from './standard';
import { framePiece } from './inFrame';
import { RULES } from '../../rules/rules';

const R = RECIPES.textileFrame;
const qty = (uses: { id: string; qty: number }[], id: string) => uses.find((u) => u.id === id)?.qty ?? 0;

describe('Byggeregel X9: standard lengths and cuts', () => {
  // Bjørn 29.11.2026, 16.12.2026: standard textile walls on Flex follow Flex's c/c: c/c − 40 inside a span (between
  // posts, 194s or free ends alike), c/c + 40 gross, c/c − 80 into an inner corner of walls
  it('the standard lengths follow Flex c/c: inside a span, gross and into an inner corner, every 500', () => {
    expect(R.standard).toEqual([
      420, 460, 540, 920, 960, 1040, 1420, 1460, 1540, 1920, 1960, 2040, 2420, 2460, 2540, 2920, 2960, 3040, 3420, 3460,
      3540, 3920, 3960, 4040, 4420, 4460, 4540, 4920, 4960,
    ]);
    for (const l of [970, 1000, 1030, 2500, 3000, 5040]) expect(isStandardLength(l)).toBe(false);
  });
  it('the lengths are derived: a wider profile or a coarser step gives others', () => {
    expect(standardLengths({ step: 1000, max: 3000 }, 30, 40, 5000)).toEqual([970, 1040, 1970, 2040, 2970, 3040]);
    expect(standardLengths({ step: 1000, max: 2000 }, 30, 50, 5000)).toEqual([970, 1050, 1970, 2050]);
    expect(standardLengths({ step: 1000, max: 2000 }, 40, 40, 5000, 80)).toEqual([920, 960, 1040, 1920, 1960, 2040]);
  });
  it('the inner corner is derived: half the gap, the other frame\'s centre line and the 194\'s reach', () => {
    expect(innerCornerGap(RULES.textile.inFrame)).toBe(20 + 40 + 20);
    expect(innerCornerGap({ ...RULES.textile.inFrame, air: 10 })).toBe(15 + 40 + 20);
  });
  it('a frame filling a span of whole Flex modules is standard', () => {
    for (const cc of [500, 1000, 1500, 2000, 3000, 5000]) expect(isStandardLength(framePiece(cc, RULES.textile.inFrame).W)).toBe(true);
  });

  it('a frame on standard lengths has no cut', () => {
    const p = frameParts(R, [2960], { qty: 2, cuts: [2540] }, { qty: 1, length: 2460 }, []);
    const u = frameUses(p);
    expect(qty(u, ITEM.frameProfileM)).toBeCloseTo((2 * 2960 + 2 * 2540) / 1000);
    expect(qty(u, ITEM.frameCutM)).toBe(0);
    expect(qty(u, ITEM.frameCut)).toBe(0);
    expect(qty(u, ITEM.frameCutSetup)).toBe(0);
  });

  it('a length outside the list is cut: its metres and one cut per piece', () => {
    // 4960 + a 1000 splice piece in both rails, two uprights 2540
    const p = frameParts(R, [4960, 1000], { qty: 2, cuts: [2540] }, { qty: 4, length: 2460 }, []);
    const u = frameUses(p);
    expect(qty(u, ITEM.frameProfileM)).toBeCloseTo((2 * 4960 + 2 * 2540) / 1000);
    expect(qty(u, ITEM.frameCutM)).toBeCloseTo((2 * 1000) / 1000);
    expect(qty(u, ITEM.frameCut)).toBe(2);
    // One kapptillegg per cut frame, however many cuts: the incentive to use standard lengths (Bjørn 27.11.2026)
    expect(qty(u, ITEM.frameCutSetup)).toBe(1);
  });

  // Bjørn 16.12.2026: the splice is mitred, so a splice piece at a standard length is picked like any other
  it('a splice piece at a standard length is picked, not cut', () => {
    const p = frameParts(R, [4920, 1040], { qty: 2, cuts: [2540] }, { qty: 4, length: 2460 }, []);
    const u = frameUses(p);
    expect(qty(u, ITEM.frameProfileM)).toBeCloseTo((2 * 4920 + 2 * 1040 + 2 * 2540) / 1000);
    expect(qty(u, ITEM.frameCutM)).toBe(0);
    expect(qty(u, ITEM.frameCut)).toBe(0);
    expect(qty(u, ITEM.frameCutSetup)).toBe(0);
  });
  it('a long rail is made of two standard lengths where they add up, the longest first', () => {
    // 6 m free-standing: 5960 = 4920 + 1040, nothing cut; 5130 has no such pair, so 4960 and a cut 130
    expect(framePiece(6000, RULES.textile.inFrame).railCuts).toEqual([4920, 1040]);
    expect(splitRail(5090, R.maxRail)).toEqual([4960, 130]);
  });

  it('cost rule 2: the cut metre is material with waste and reuse, the cut is labour', () => {
    const p = EXAMPLE_BASIS.params;
    const metre = DEFAULT_PRICING.items.get(ITEM.frameCutM)!;
    const cut = DEFAULT_PRICING.items.get(ITEM.frameCut)!;
    const row = metre.trace!.rows[0];
    expect(row.how).toMatchObject({ kind: 'cut', waste: p.cut.waste, reuse: p.cut.reuse });
    expect(metre.cost).toBeCloseTo(cutMaterial(row.how.kind === 'cut' ? row.how.buy : 0, p), 2);
    expect(cut.cost).toBeCloseTo(labourCost(p.cut.minutes, Number(EXAMPLE_BASIS.date.slice(0, 4)), p), 2);
    // A cut piece costs more than the same metres rented, by its cut (Bjørn 27.11.2026: more, not disproportionately)
    const rented = DEFAULT_PRICING.items.get(ITEM.frameProfileM)!.price;
    expect(metre.price + cut.price).toBeGreaterThan(rented);
    expect(metre.price + cut.price).toBeLessThan(2 * rented);
  });
});

describe('Byggeregel X9: a short splice piece takes 604', () => {
  it('too short for 609: 604 in pairs, as when held at both ends', () => {
    const short = framePiece(5130, RULES.textile.inFrame);
    expect(short.railCuts).toEqual([4960, 130]);
    expect(short.parts.loose).toContainEqual(['604', 4]);
    const long = framePiece(6000, RULES.textile.inFrame);
    expect(long.railCuts).toEqual([4920, 1040]);
    expect(long.parts.loose).toContainEqual(['609', 2]);
  });
});

describe('Byggeregel X9: suggesting a standard length', () => {
  const f = (railCuts: number[], nCorners = 0) => ({ length: railCuts.reduce((a, x) => a + x, 0), nCorners, railCuts });
  it('a cut frame gets the nearest standard length on each side', () => {
    expect(lengthKind(f([2500]))).toBe('kapp');
    expect(standardChoices(f([2500]), 250)).toEqual([2460, 2540]);
    expect(standardChoices(f([3000]), 250)).toEqual([2960, 3040]);
    expect(standardChoices(f([250]), 250)).toEqual([420]);
  });
  it('none for a standard frame, or one that is always cut (92LTX corner, spliced)', () => {
    expect(lengthKind(f([2960]))).toBe('standard');
    expect(standardChoices(f([2960]), 250)).toEqual([]);
    expect(lengthKind(f([2463], 1))).toBeNull();
    expect(lengthKind(f([4960, 1000]))).toBeNull();
  });
});
