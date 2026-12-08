import { describe, expect, it } from 'vitest'
import { channelDirs, cornerNode, nodeFor, nodeHalf, spanBetween, type NodeDir } from './nodes'
import { RECIPES } from './recipes'
import { openingSection } from './section'

const E: NodeDir = [1, 0]
const W: NodeDir = [-1, 0]
const N: NodeDir = [0, 1]
const S: NodeDir = [0, -1]

describe('nodes (plan step 3c): the profile in a node is the first the product wants with a channel toward every span', () => {
  it('a counter: 92L in a corner, 93 in a T, 94 where four meet, smooth faces out (K8)', () => {
    const c = RECIPES.counter.nodes
    expect(cornerNode(c)).toBe('92L')
    expect(nodeFor([E, N], c).profile).toBe('92L')
    expect(nodeFor([W, S], c).profile).toBe('92L')
    expect(nodeFor([E, W, N], c).profile).toBe('93')
    expect(nodeFor([E, W, N, S], c).profile).toBe('94')
    // In line the 92L has no channel straight across: the 93 stands there
    expect(nodeFor([E, W], c).profile).toBe('93')
  })

  it('turned so its channels face the spans', () => {
    const fit = nodeFor([W, S], ['92L'])
    expect(channelDirs(fit.profile, fit.turns)).toEqual(expect.arrayContaining([W, S]))
  })

  it('a wall: the 94 at every node, end, corner, T and cross', () => {
    for (const dirs of [[E], [E, W], [E, N], [E, W, N], [E, W, N, S]] as NodeDir[][]) expect(nodeFor(dirs, [RECIPES.wall.post]).profile).toBe('94')
  })

  it('a profile without a channel toward a span cannot be the node', () => {
    expect(() => nodeFor([E, W, N], ['92L'])).toThrow()
  })

  it('a span runs between the faces of its nodes: 1000 c/c between two 94 is 960', () => {
    expect(nodeHalf('94')).toBe(20)
    expect(spanBetween(1000, '94')).toBe(960)
  })
})

describe('the header over a door is a section too (D2)', () => {
  it('91 above the leaf, 92 at the top, a curtain 92 at the bottom too; plate = light + 16', () => {
    const door = openingSection(2490, false)
    expect(door.rails.map((x) => x.profile)).toEqual(['91', '92'])
    expect(openingSection(2490, true).rails.map((x) => x.profile)).toEqual(['92', '92'])
    const f = door.felts[0]
    expect(f.plate).toBe(f.y1 - f.y0 + 16)
  })
})
