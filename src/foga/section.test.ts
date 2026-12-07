import { describe, expect, it } from 'vitest';
import { upperFeltOf, wallSection } from './section';

describe('wallSection (motor 2): one module at a height, from the post foot up', () => {
  it('a standard wall: post 2490, 91 at the bottom, 92 at the top, one felt with the 2440 plate', () => {
    expect(wallSection(2490, 2490)).toEqual({
      height: 2490,
      posts: [2490],
      rails: [
        { profile: '91', role: 'bottom', y0: 0, y1: 30 },
        { profile: '92', role: 'top', y0: 2450, y1: 2490 },
      ],
      felts: [{ y0: 30, y1: 2450, plate: 2440, upper: false }],
    });
  });

  it('raised (V18, V20): the 94 joined on, the old top rail the middle rail, 292 at the top and an upper felt', () => {
    const s = wallSection(2490 + 540, 2490);
    expect(s.posts).toEqual([2490, 540]);
    expect(s.rails.map((r) => [r.profile, r.role])).toEqual([['91', 'bottom'], ['92', 'middle'], ['292', 'top']]);
    expect(s.felts[1]).toEqual({ y0: 2490, y1: 2950, plate: 480, upper: true });
    expect(upperFeltOf(2490, 540)).toEqual(s.felts[1]);
  });
});
