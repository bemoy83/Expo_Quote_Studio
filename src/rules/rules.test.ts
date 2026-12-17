import { describe, expect, it } from 'vitest';
import { RULES } from './rules';

// The rules' measures of the build system are read from the profile library (plan step 7b). These are the values they
// had when they were written by hand: a change in an outline or in SYSTEM that moves one of them shows here.
describe('rules read from the profile library', () => {
  it('the wall: 94 posts, 92 top, 91 bottom, light 960 × 2420 at 1000 c/c', () => {
    const { post, profile, plate } = RULES.wall;
    expect({ post, profile, plate }).toEqual({
      post: 0.04,
      profile: { length: 0.96, top: 0.04, bottom: 0.03, thickness: 0.02 },
      plate: { width: 960, height: 2420 },
    });
  });

  it('the takdrager is a 292: 80 high, 20 thick', () => {
    expect([RULES.beam.height, RULES.beam.thickness]).toEqual([0.08, 0.02]);
  });

  it('the textile frame is a 43TX, 40 deep, its side ending at the 94 post’s face 20 from its centre', () => {
    expect([RULES.textile.depth, RULES.textile.inFrame.prof, RULES.textile.inFrame.side, RULES.textile.inFrame.wallH]).toEqual([0.04, 40, 20, 2490]);
  });
});
