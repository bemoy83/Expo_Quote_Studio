// The shared room grips on an outline (Byggeregel R8; Bjørn 11.12.2026: one grip engine for every profile).
import { describe, expect, it } from 'vitest';
import { areaGone, areaGrips, gripArea, insideOf } from './areaGrips';
import type { Point } from './types';

const rect: Point[] = [
  [1, 1],
  [3.37, 1],
  [3.37, 3],
  [1, 3],
];

describe('area grips', () => {
  it('one in the middle of each side and one in each corner of the box, also off the 250 grid', () => {
    const g = areaGrips(rect);
    expect(g.filter((x) => x.grip.kind === 'side').map((x) => x.at)).toEqual([
      [2.185, 1],
      [3.37, 2],
      [2.185, 3],
      [1, 2],
    ]);
    expect(g.filter((x) => x.grip.kind === 'corner')).toHaveLength(4);
  });
  it('a side grip goes across its side only, the furthest step the room takes', () => {
    const seen: number[] = [];
    const r = gripArea(rect, { kind: 'side', side: 1 }, [3.37, 2], [5.6, 9], 1, (moves) => {
      seen.push(moves[0].k);
      return moves[0].k <= 1 ? moves : null;
    });
    expect(r).toEqual({ value: [{ side: 1, k: 1 }] });
    expect(seen).toEqual([2, 1]);
    expect(gripArea(rect, { kind: 'side', side: 1 }, [3.37, 2], [3.4, 5], 1, () => [])).toBe('still');
  });
  it('a corner grip moves the two box sides that meet there', () => {
    const r = gripArea(rect, { kind: 'corner', x: 1, y: 1 }, [3.37, 3], [3.62, 3.5], 0.25, (m) => m);
    expect(r).toEqual({
      value: [
        { side: 1, k: 0.25 },
        { side: 2, k: 0.5 },
      ],
    });
  });
  it('what the room gives up, cut on the outlines own corner lines', () => {
    const after: Point[] = [
      [1, 1],
      [2.5, 1],
      [2.5, 3],
      [1, 3],
    ];
    expect(areaGone(rect, after)).toEqual([{ x0: 2.5, y0: 1, x1: 3.37, y1: 3 }]);
    expect(areaGone(after, rect)).toEqual([]);
    expect(insideOf(rect, 2, 2)).toBe(true);
    expect(insideOf(rect, 4, 2)).toBe(false);
  });
});
