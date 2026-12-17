import { describe, expect, it } from 'vitest';
import { inRange, PLATE_RANGE } from './plateRange';

describe('the plate range is read from the products (Bjørn 8.12.2026)', () => {
  it('every width a module takes, cc 250–1000 (light opening + 16), with every height a wall felt has', () => {
    for (const w of [226, 476, 726, 976]) for (const h of [2440, 476, 976, 1476, 1976, 406]) expect([w, h, inRange(w, h)]).toEqual([w, h, true]);
  });

  it('a plate has no way up: a fence 2000 c/c on 1040 takes the lav vegg plate turned', () => {
    expect(inRange(1976, 976)).toBe(true);
  });

  it("a counter adds its heights (CC 250–1000, split by shelves) and its sliding doors' leaves", () => {
    for (const [w, h] of [
      [976, 226],
      [976, 726],
      [476, 476],
      [476, 226],
      [500, 976],
      [250, 476],
    ])
      expect([w, h, inRange(w, h)]).toEqual([w, h, true]);
  });

  it('anything else is outside it: both sides over 976, or off the steps', () => {
    expect([inRange(1976, 1476), inRange(600, 600), inRange(976, 1000)]).toEqual([false, false, false]);
    expect([inRange(976, 396), PLATE_RANGE.length]).toEqual([false, 35]);
  });

  it('a fence adds its spans up to cc 2000 across its felts (V26)', () => {
    expect([inRange(1226, 476), inRange(1726, 976), inRange(1976, 976), inRange(1726, 1476)]).toEqual([true, true, true, false]);
  });
});
