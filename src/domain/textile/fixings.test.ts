// Byggeregel X19: a frame on a system wall stands there because it lies against the face, has room and can be fastened
// (Bjørn 29.11.2026): inside a span and gross over a free wall end are two outcomes of one rule.
import { describe, expect, it } from 'vitest';
import { production } from '../../calc/textile/production';
import { RULES } from '../../rules/rules';
import { fitDecor } from '../decor';
import { paintWalls } from '../edit';
import type { Variant } from '../types';
import { createVariant } from '../variant';
import { drawTextile } from './brush';
import { endBlocks, endReach, fixingPosts, fixingProblem } from './fixings';
import { faceProblem } from './inFrame';
import { wallTextiles } from './mounts';

const r3 = (x: number) => Math.round(x * 1000) / 1000;
// An island 8 × 6 with one 1 m inner wall (2,2)–(3,2), free at both ends
const lone = (): Variant => paintWalls(createVariant('A', { width: 8, depth: 6, type: 'island' }), [2, 2], [3, 2]);
const wallOf = (v: Variant) => v.walls.find((w) => w.from[1] === 2 && w.to[1] === 2)!;
const draw = (v: Variant, a: [number, number], b: [number, number], standard = true) => {
  const r = drawTextile(v, RULES, a, b, { x: 2.5, y: 2.2 }, standard);
  if ('error' in r) throw new Error(r.error);
  if (!('mounted' in r)) throw new Error('not mounted');
  return { v: r.v, piece: production(r.v, RULES, '').pieces.find((p) => p.textileId === r.mounted.id)! };
};
const loose = (p: { parts: { loose: readonly (readonly [string, number])[] } }, code: string) => p.parts.loose.find(([c]) => c === code)?.[1] ?? 0;

describe('X19: inside a span and gross are two positions of one frame', () => {
  it('drawn between the posts it is c/c − 30 on two 520', () => {
    const { piece } = draw(lone(), [2, 2], [3, 2]);
    expect(piece.W).toBe(970);
    expect(loose(piece, '520')).toBe(2);
    expect(loose(piece, 'kobling-tbd')).toBe(0);
  });

  it('drawn on past both free ends it stands gross, c/c + 40, flush with the end posts, on placeholder couplings', () => {
    const { piece } = draw(lone(), [1, 2], [4, 2]);
    expect(piece.W).toBe(1040);
    // The standing 43TX lies over the 94: 520 cannot go on (Bjørn 29.11.2026)
    expect(loose(piece, '520')).toBe(0);
    expect(loose(piece, 'kobling-tbd')).toBe(2);
  });

  it('with Fin it goes on past a free end as drawn, as far as it may reach past the post it is fastened to', () => {
    const { v } = draw(lone(), [2, 2], [3.3, 2], false);
    const t = wallTextiles(v)[0];
    // Along the wall from its start: 1 m wall, 0.3 m past it, plus half the side deduction and air
    expect(r3(t.from + t.width)).toBe(1.315);
    // 1 m past the post is the most (foot plate rule's maxEnd)
    expect(() => draw(lone(), [2, 2], [4.5, 2], false)).not.toThrow();
    expect(r3(wallTextiles(draw(lone(), [2, 2], [4.5, 2], false).v)[0].width)).toBe(2.015);
  });
});

describe('X19: a frame past a free end stays as drawn', () => {
  it('another edit on the stand keeps it (fitDecor reads the room, not only the span)', () => {
    const { v } = draw(lone(), [2, 2], [3.3, 2], false);
    const next = fitDecor(paintWalls(v, [5, 3], [6, 3]), RULES);
    expect(wallTextiles(next).map((t) => r3(t.from + t.width))).toEqual([1.315]);
  });
});

describe('X19: room is read from the walls around', () => {
  it('a wall leaving the end toward the face stops the frame; one leaving away from it does not', () => {
    // Inner wall (2,2)–(3,2) with a wall from (3,2) down to (3,3): it leaves toward +y
    const v = paintWalls(lone(), [3, 2], [3, 3]);
    const w = wallOf(v);
    const toward = (s: 1 | -1) => endBlocks(v, w, s, 'to');
    expect([toward(1), toward(-1)].filter(Boolean)).toHaveLength(1);
    expect(endBlocks(v, w, 1, 'from')).toBe(false);
  });

  it('a stand wall ending at the aisle lets a frame out only the 20 mm Flex builds with', () => {
    const v = createVariant('A', { width: 6, depth: 4, type: 'corner', cornerSide: 'right' });
    const back = v.walls.find((w) => w.id === 'side-back')!;
    const s = ([1, -1] as const).find((x) => !endBlocks(v, back, x, 'to'))!;
    expect(r3(endReach(v, RULES, back, s, 'to'))).toBe(0.02);
  });
});

describe('X19: fastened where the frame reaches over a post', () => {
  const posts = [0, 1, 2];
  it('520 where no standing 43TX covers the post, the placeholder where one does', () => {
    expect(fixingPosts(posts, 0.015, 0.985, RULES).map((f) => f.code)).toEqual(['520', '520']);
    expect(fixingPosts(posts, -0.02, 1.02, RULES).map((f) => f.code)).toEqual(['kobling-tbd', 'kobling-tbd']);
    expect(fixingPosts(posts, 0.015, 1.985, RULES).map((f) => [f.at, f.code])).toEqual([
      [0, '520'],
      [1, '520'],
      [2, '520'],
    ]);
  });

  it('a frame over only one post cannot be fastened, nor one reaching too far past its last post', () => {
    expect(fixingProblem(fixingPosts(posts, 0.015, 0.75, RULES), 0.015, 0.75)).toMatch(/nok stolper/);
    expect(fixingProblem(fixingPosts(posts, 0.015, 3.2, RULES), 0.015, 3.2)).toMatch(/for langt ut/);
    expect(fixingProblem(fixingPosts(posts, 0.015, 1.985, RULES), 0.015, 1.985)).toBeNull();
  });

  it('a frame on a wall that cannot be fastened is refused with the reason', () => {
    const v = lone();
    const w = wallOf(v);
    expect(faceProblem(v, RULES, { id: 'x', wallId: w.id, side: 1, from: 0, width: 0.75 })).toMatch(/nok stolper/);
  });
});
