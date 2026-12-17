import { describe, expect, it } from 'vitest';
import { cutInto, raiseRails, upperFeltOf, wallSection } from './section';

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
    expect(s.rails.map((r) => [r.profile, r.role])).toEqual([
      ['91', 'bottom'],
      ['92', 'middle'],
      ['292', 'top'],
    ]);
    expect(s.felts[1]).toEqual({ y0: 2490, y1: 2950, plate: 476, upper: true });
    expect(upperFeltOf(2490, 540)).toEqual(s.felts[1]);
  });
});

describe('lav vegg: a shorter post, 92 top and bottom, the counter plate', () => {
  it.each([
    [540, 476],
    [1040, 976],
    [1540, 1476],
    [2040, 1976],
  ])('post %i: plate %i', (post, plate) => {
    const s = wallSection(post, 2490);
    expect(s.posts).toEqual([post]);
    expect(s.rails.map((r) => r.profile)).toEqual(['92', '92']);
    expect(s.felts).toEqual([{ y0: 40, y1: post - 40, plate, upper: false }]);
  });
});

describe('V24 plates we cut ourselves: the light opening + 16', () => {
  it('the standard plate goes 20 (2440 in 2420), a cut plate 16', () => {
    expect(cutInto()).toBe(16);
    const s = wallSection(2540, 2490);
    expect(s.felts[0].plate - (s.felts[0].y1 - s.felts[0].y0)).toBe(20);
    const up = wallSection(4530, 2490).felts[1];
    expect(up.plate - (up.y1 - up.y0)).toBe(16);
  });
});

describe('V25 a raise as long as the post: a whole wall on top', () => {
  it('2490 on 2490: 91 over the joint, 92 on top and the uncut standard plate', () => {
    const s = wallSection(4980, 2490);
    expect(s.rails.map((r) => [r.profile, r.role, r.y0, r.y1])).toEqual([
      ['91', 'bottom', 0, 30],
      ['92', 'middle', 2450, 2490],
      ['91', 'middle', 2490, 2520],
      ['92', 'top', 4940, 4980],
    ]);
    expect(s.felts[1]).toEqual({ y0: 2520, y1: 4940, plate: 2440, upper: true });
    expect(raiseRails(2490, 2040).map((r) => r.profile)).toEqual(['292']);
  });
});
