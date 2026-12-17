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
import type { TextileStep } from './limits';
import { endBlocks, endReach, fixingPosts, fixingProblem, frameHold } from './fixings';
import { faceProblem } from './inFrame';
import { wallTextiles } from './mounts';
import { feilTekst } from '../../ui/feilTekster';

const r3 = (x: number) => Math.round(x * 1000) / 1000;
// An island 8 × 6 with one 1 m inner wall (2,2)–(3,2), free at both ends
const lone = (): Variant => paintWalls(createVariant('A', { width: 8, depth: 6, type: 'island' }), [2, 2], [3, 2]);
const wallOf = (v: Variant) => v.walls.find((w) => w.from[1] === 2 && w.to[1] === 2)!;
const draw = (v: Variant, a: [number, number], b: [number, number], step: TextileStep = 'metre') => {
  const r = drawTextile(v, RULES, a, b, { x: 2.5, y: 2.2 }, step);
  if ('error' in r) throw new Error(r.error.kode);
  if (!('mounted' in r)) throw new Error('not mounted');
  return { v: r.v, piece: production(r.v, RULES, '').pieces.find((p) => p.textileId === r.mounted.id)! };
};
const loose = (p: { parts: { loose: readonly (readonly [string, number])[] } }, code: string) => p.parts.loose.find(([c]) => c === code)?.[1] ?? 0;

describe('X19: inside a span and gross are two positions of one frame', () => {
  it('drawn between the posts it is c/c − 40, against their faces: the placeholder, as 520 needs its rail to cross a post', () => {
    const { piece } = draw(lone(), [2, 2], [3, 2]);
    expect(piece.W).toBe(960);
    // Bjørn 16.12.2026: 520 only where the rail's underside crosses a 94; no solution against its face yet
    expect(loose(piece, '520')).toBe(0);
    expect(loose(piece, 'kobling-tbd')).toBe(2);
  });

  it('drawn on past both free ends it stands gross, c/c + 40, flush with the end posts, on placeholder couplings', () => {
    const { piece } = draw(lone(), [1, 2], [4, 2]);
    expect(piece.W).toBe(1040);
    // The standing 43TX lies over the 94: 520 cannot go on (Bjørn 29.11.2026)
    expect(loose(piece, '520')).toBe(0);
    expect(loose(piece, 'kobling-tbd')).toBe(2);
  });

  it('with Fri it goes on past a free end as drawn; up to 1 m past its post it stands by itself (S4, X8)', () => {
    const { v, piece } = draw(lone(), [2, 2], [3.3, 2], 'free');
    const t = wallTextiles(v)[0];
    // Along the wall from its start: 1 m wall, 0.3 m past it, plus half the side deduction and air
    expect(r3(t.from + t.width)).toBe(1.315);
    expect(piece.feetAt).toBeUndefined();
    expect([loose(piece, '520'), loose(piece, 'kobling-tbd')]).toEqual([1, 1]);
  });

  it('more than 1 m past its post it gets a foot plate flush with its end, as a free end (Bjørn 29.11.2026)', () => {
    const { piece } = draw(lone(), [2, 2], [4.5, 2], 'free');
    expect(piece.W).toBe(2480);
    expect(piece.feetAt).toEqual([2280]);
    expect(piece.foot?.code).toBe('740');
    expect(loose(piece, '740')).toBe(1);
    expect([loose(piece, '520'), loose(piece, 'kobling-tbd')]).toEqual([1, 1]);
  });

  it('under a metre one post holds it, 520 as one foot plate (Bjørn 29.11.2026: one guard against toppling)', () => {
    // A 750 frame from the wall's end post and 0.6 m out: one post, no foot
    const r = frameHold(lone(), RULES, wallOf(lone()), 0.85, 1.6);
    expect(r.problem).toBeNull();
    expect(r.fixings.map((f) => f.at)).toEqual([1]);
    expect(r.feet).toEqual([]);
  });

  it('a metre or more over one post only, it stands with a foot plate past the end, where there is room for one', () => {
    // A 1050 frame from the wall's end post and 0.9 m out: one post, a 740 flush with its free end
    const v = lone();
    const w = wallOf(v);
    const r = frameHold(v, RULES, w, 0.85, 1.9);
    expect(r.problem).toBeNull();
    expect(r.fixings.map((f) => f.at)).toEqual([1]);
    expect(r.feet.map(r3)).toEqual([1.7]);
    expect(r.foot.code).toBe('740');
    // Too close to the end post's adjustable foot there is no room for the plate
    expect(feilTekst(frameHold(v, RULES, w, 0.2, 1.25).problem)).toMatch(/fotplate/);
  });
});

describe('X19: a frame past a free end stays as drawn', () => {
  it('another edit on the stand keeps it (fitDecor reads the room, not only the span)', () => {
    const { v } = draw(lone(), [2, 2], [3.3, 2], 'free');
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
  it('520 where the post\'s whole channel is free of the standing 43TX, the placeholder where it is not (Bjørn 16.12.2026)', () => {
    // Against the end posts' faces (960) or 5 mm over them (970): the uprights are on the channel
    expect(fixingPosts(posts, 0.02, 0.98, RULES).map((f) => f.code)).toEqual(['kobling-tbd', 'kobling-tbd']);
    expect(fixingPosts(posts, 0.015, 0.985, RULES).map((f) => f.code)).toEqual(['kobling-tbd', 'kobling-tbd']);
    // Gross: the upright lies over the post
    expect(fixingPosts(posts, -0.02, 1.02, RULES).map((f) => f.code)).toEqual(['kobling-tbd', 'kobling-tbd']);
    // A post the rail runs over, the upright 25 or more past c/c with it (its inside 5 past the post's centre): 520
    expect(fixingPosts(posts, 0.02, 1.98, RULES).map((f) => [f.at, f.code])).toEqual([
      [0, 'kobling-tbd'],
      [1, '520'],
      [2, 'kobling-tbd'],
    ]);
    expect(fixingPosts(posts, -0.045, 0.98, RULES).map((f) => f.code)).toEqual(['520', 'kobling-tbd']);
    expect(fixingPosts(posts, -0.04, 0.98, RULES).map((f) => f.code)).toEqual(['kobling-tbd', 'kobling-tbd']);
  });

  it('a frame over only one post cannot be fastened, nor one reaching too far past its last post', () => {
    expect(feilTekst(fixingProblem(fixingPosts(posts, 0.015, 0.75, RULES), 0.015, 0.75))).toMatch(/nok stolper/);
    // Under a metre one is enough (supportsNeeded)
    expect(fixingProblem(fixingPosts(posts, 0.015, 0.75, RULES), 0.015, 0.75, undefined, 1)).toBeNull();
    expect(feilTekst(fixingProblem(fixingPosts(posts, 0.015, 3.2, RULES), 0.015, 3.2))).toMatch(/for langt ut/);
    expect(fixingProblem(fixingPosts(posts, 0.015, 1.985, RULES), 0.015, 1.985)).toBeNull();
  });

  it('a frame on a wall that cannot be fastened is refused with the reason; under a metre one post holds it', () => {
    const v = lone();
    const w = wallOf(v);
    expect(faceProblem(v, RULES, { id: 'x', wallId: w.id, side: 1, from: 0, width: 0.75 })).toBeNull();
    expect(feilTekst(faceProblem(v, RULES, { id: 'x', wallId: w.id, side: 1, from: 0.1, width: 0.7 }))).toMatch(/stolpe/);
  });
});
