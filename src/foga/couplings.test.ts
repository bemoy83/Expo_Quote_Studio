// The coupling library (docs/foga-system.md): every coupling a recipe builds with is in it, and every joint the recipes
// make fits the profiles' seats: a coupling that locks in a channel meets a profile with one.
import { describe, expect, it } from 'vitest';
import { COUPLINGS, endSeats } from './couplings';
import { fogaPart } from './parts';
import { channelCount, type ProfileName } from './profiles';
import { RECIPES } from './recipes';
import { cornerNode } from './nodes';

const R = RECIPES;
const hasChannel = (code: string) => channelCount(code as ProfileName).flex > 0;

describe('the coupling library', () => {
  it('has every coupling the recipes use, each a part of the parts list', () => {
    const used = [
      R.wall.railCoupling,
      R.wall.raise.coupling,
      R.wall.raise.joint,
      R.wall.support.pin,
      ...R.wall.feet.map((f) => f.code).filter((c) => c in COUPLINGS),
      R.beam.coupling,
      R.beam.lift.post,
      R.beam.lift.hook,
      R.textileFrame.corner,
      R.textileFrame.braceCoupling,
      R.textileFrame.splice.thread,
      R.textileFrame.splice.slide.code,
      R.textileFrame.wall.fixing.code,
      R.textileDoor.hinge.code,
      R.textileDoor.joint.nut,
      R.shelf.coupling,
      R.counter.coupling,
    ];
    for (const c of used) {
      expect([c, c in COUPLINGS]).toEqual([c, true]);
      expect(fogaPart(c).code).toBe(c);
    }
  });

  it('a rail end takes as many end couplings as it has chambers: one, two in a 292', () => {
    expect(['92', '91', '93', '94', '90', '91F', '91FF'].map(endSeats)).toEqual([1, 1, 1, 1, 1, 1, 1]);
    expect(endSeats('292')).toBe(2);
    expect(() => endSeats('43TX')).toThrow();
  });

  it('every rail end coupling locks in a channel of the post or node it meets', () => {
    expect(COUPLINGS['600'].locks).toBe('channel');
    // Wall and beam rails on the wall post, counter rails on its nodes, a frame's brace in the 43TX
    const joints: [string[], string][] = [
      [[R.wall.topRail, R.wall.bottomRail, R.wall.raise.topRail, R.beam.profile], R.wall.post],
      [[R.counter.rail, R.counter.bottomRail, R.counter.innerRail], cornerNode(R.counter.nodes)],
      [[R.textileFrame.brace], R.textileFrame.profile],
      [[R.shelf.end, R.shelf.twin], R.wall.post],
    ];
    for (const [rails, node] of joints) {
      expect([node, hasChannel(node)]).toEqual([node, true]);
      for (const rail of rails) expect(endSeats(rail)).toBeGreaterThan(0);
    }
  });

  it('a textile frame couples to a post channel to channel (520), as Flex and Fabric share the channel', () => {
    expect(COUPLINGS[R.textileFrame.wall.fixing.code as '520']).toMatchObject({ sits: 'channel', locks: 'channel' });
    expect([hasChannel(R.textileFrame.profile), hasChannel(R.wall.post), hasChannel(R.textileFrame.feet.post)]).toEqual([true, true, true]);
  });
});
