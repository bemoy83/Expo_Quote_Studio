import { describe, expect, it } from 'vitest';
import { channelDirs, cornerNode, nodeFor, nodePoint, nodeReach, spanBetween, type NodeDir } from './nodes';
import { RECIPES } from './recipes';
import { openingSection } from './section';

const E: NodeDir = [1, 0];
const W: NodeDir = [-1, 0];
const N: NodeDir = [0, 1];
const S: NodeDir = [0, -1];

describe('nodes (plan step 3c): the profile in a node is the first the product wants with a channel toward every span', () => {
  it('a counter: 92L in a corner, 93 in a T, 94 where four meet, smooth faces out (K8)', () => {
    const c = RECIPES.counter.nodes;
    expect(cornerNode(c)).toBe('92L');
    expect(nodeFor([E, N], c).profile).toBe('92L');
    expect(nodeFor([W, S], c).profile).toBe('92L');
    expect(nodeFor([E, W, N], c).profile).toBe('93');
    expect(nodeFor([E, W, N, S], c).profile).toBe('94');
    // In line the 92L has no channel straight across: the 93 stands there
    expect(nodeFor([E, W], c).profile).toBe('93');
  });

  it('turned so its channels face the spans', () => {
    const fit = nodeFor([W, S], ['92L']);
    expect(channelDirs(fit.profile, fit.turns)).toEqual(expect.arrayContaining([W, S]));
  });

  it('a wall: the 94 at every node, end, corner, T and cross', () => {
    for (const dirs of [[E], [E, W], [E, N], [E, W, N], [E, W, N, S]] as NodeDir[][]) expect(nodeFor(dirs, [RECIPES.wall.post]).profile).toBe('94');
  });

  it('a profile without a channel toward a span cannot be the node', () => {
    expect(() => nodeFor([E, W, N], ['92L'])).toThrow();
  });

  it('a span runs between the faces of its nodes: 1000 c/c between two 94 is 960', () => {
    expect(spanBetween(1000, { profile: '94', turns: 0 })).toBe(960);
  });

  it('the node point is where the channels cross; the reach to each face from there is read off the outline', () => {
    expect(nodePoint('94')).toEqual([20, 20]);
    for (const d of [E, W, N, S]) expect(nodeReach({ profile: '94', turns: 0 }, d)).toBe(20);
    // A counter corner (K8): 20 toward each rail it takes, 10 out to its closed faces, however it is turned
    for (const dirs of [
      [E, N],
      [W, N],
      [W, S],
      [E, S],
    ] as NodeDir[][]) {
      const fit = nodeFor(dirs, ['92L']);
      for (const d of [E, W, N, S]) expect([d, nodeReach(fit, d)]).toEqual([d, dirs.some((x) => x[0] === d[0] && x[1] === d[1]) ? 20 : 10]);
    }
    // A T (93): 20 toward its three rails, 10 out
    const tee = nodeFor([E, W, N], ['93']);
    expect([E, W, N, S].map((d) => nodeReach(tee, d))).toEqual([20, 20, 20, 10]);
    // The 92LTX reaches 37 toward its frame (the node offset of the textile corner)
    expect(nodeReach({ profile: '92LTX', turns: 0 }, E)).toBeCloseTo(37, 0);
  });
});

describe('the header over a door is a section too (D2)', () => {
  it('91 above the leaf, 92 at the top, a curtain 92 at the bottom too; plate = light + 16', () => {
    const door = openingSection(2490, false);
    expect(door.rails.map((x) => x.profile)).toEqual(['91', '92']);
    expect(openingSection(2490, true).rails.map((x) => x.profile)).toEqual(['92', '92']);
    const f = door.felts[0];
    expect(f.plate).toBe(f.y1 - f.y0 + 16);
  });
});
