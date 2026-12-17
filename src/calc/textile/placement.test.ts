// Byggeregler X10, X11: frames never overlap. In an inner corner the frame on the shorter wall moves as far as the frames
// overlap (40 mm with today's sizes), with the frames after it; a free-standing run stops at a frame on the wall it ends at.
import { describe, expect, it } from 'vitest';
import type { FreeTextile, InnerBeam, Point, Stand, TextileWall, Variant } from '../../domain/types';
import { createVariant } from '../../domain/variant';
import { builtModules, wallPoints } from '../../domain/walls';
import { RECIPES } from '../../foga/recipes';
import { RULES } from '../../rules/rules';
import { liftBeams } from '../beams/beamLift';
import { variantBeams } from '../beams/beams';
import { production } from './production';
import { freeFrames } from './free';
import { overlaps, placeFrames } from './placement';
import { runEnds } from './ends';
import { withTextiles } from '../../test/textiles';

const CORNER: Stand = { width: 6, depth: 4, type: 'corner', cornerSide: 'right' };
const SQUARE: Stand = { width: 4, depth: 4, type: 'corner', cornerSide: 'right' };
const ROW: Stand = { width: 6, depth: 4, type: 'row' };
const frame = (id: string, wallId: string, from: number, width: number): TextileWall => ({ id, wallId, from, width });
const free = (id: string, from: Point, to: Point): FreeTextile => ({ id, from, to });
type Draft = Omit<Partial<Variant>, 'textiles'> & { textiles?: (TextileWall | FreeTextile)[] };
const variant = (stand: Stand, { textiles = [], ...x }: Draft): Variant => withTextiles({ ...createVariant('A', stand), ...x }, textiles);
const shifts = (v: Variant) => Object.fromEntries(placeFrames(v, RULES).map((f) => [f.t.id, Math.round(f.shift * 1000)]));

describe('rammer i et innvendig hjørne (X10)', () => {
  // Corner stand 6 × 4: back wall (0,0)–(6,0), left wall (0,0)–(0,4)
  it('the frame on the shorter wall moves away from the corner until it stands against the other frame (40 mm today); the longer wall keeps its frame', () => {
    const v = variant(CORNER, { textiles: [frame('t1', 'side-back', 0, 2), frame('t2', 'side-left', 0, 1)] });
    expect(shifts(v)).toEqual({ t1: 0, t2: 40 });
    // The back frame stands 20–60 mm out from its wall; the moved one starts at 60, touching, not overlapping (Bjørn 21.11.2026)
    const [a, b] = placeFrames(v, RULES).map((f) => f.box);
    expect([a.y1, b.y0].map((x) => Math.round(x * 1000))).toEqual([60, 60]);
    expect(overlaps(a, b)).toBe(false);
  });

  it('the move follows the frames’ volume, not a number: a deeper frame moves further and still only touches', () => {
    const deep = { ...RULES, textile: { ...RULES.textile, depth: 0.06 } };
    const v = variant(CORNER, { textiles: [frame('t1', 'side-back', 0, 2), frame('t2', 'side-left', 0, 1)] });
    const [a, b] = placeFrames(v, deep).map((f) => f.box);
    expect(overlaps(a, b)).toBe(false);
    expect(Math.round(b.y0 * 1000)).toBe(Math.round(a.y1 * 1000));
    expect(Math.round(placeFrames(v, deep)[1].shift * 1000)).toBeGreaterThan(40);
  });

  it('the frames after it on the same face move with it, as far as they would clash', () => {
    const v = variant(CORNER, {
      textiles: [frame('t1', 'side-back', 0, 2), frame('t2', 'side-left', 0, 1), frame('t3', 'side-left', 1, 1), frame('t4', 'side-left', 3, 1)],
    });
    // With today's sizes the move (40) is the gap between two frames on a face (2 × 20): the next one is only touched
    expect(shifts(v)).toEqual({ t1: 0, t2: 40, t3: 0, t4: 0 });
    // A deeper frame moves further and takes the next one with it, where they would clash
    const deep = { ...RULES, textile: { ...RULES.textile, depth: 0.06 } };
    const moved = Object.fromEntries(placeFrames(v, deep).map((f) => [f.t.id, Math.round(f.shift * 1000)]));
    expect(moved.t2).toBeGreaterThan(40);
    expect(moved.t3).toBe(moved.t2);
    expect(moved.t4).toBe(0);
  });

  it('no clash, no move: a frame that does not reach the corner, or a wall without a frame there', () => {
    expect(shifts(variant(CORNER, { textiles: [frame('t1', 'side-back', 0, 2), frame('t2', 'side-left', 1, 1)] }))).toEqual({ t1: 0, t2: 0 });
    expect(shifts(variant(CORNER, { textiles: [frame('t2', 'side-left', 0, 1)] }))).toEqual({ t2: 0 });
  });

  it('equal walls: the one along x (the back wall) stays', () => {
    expect(shifts(variant(SQUARE, { textiles: [frame('t1', 'side-back', 0, 2), frame('t2', 'side-left', 0, 2)] }))).toEqual({ t1: 0, t2: 40 });
  });

  it('the frame keeps its standard length; production and plan get the move', () => {
    const p = production(variant(CORNER, { textiles: [frame('t1', 'side-back', 0, 2), frame('t2', 'side-left', 0, 1)] }), RULES, '');
    const t2 = p.pieces.find((x) => x.textileId === 't2')!;
    expect([t2.W, t2.shift]).toEqual([960, 40]);
    expect(p.pieces.find((x) => x.textileId === 't1')!.shift).toBeUndefined();
  });

  it('a moved frame past a post lifts the takdrager resting there (T13)', () => {
    // A drawn beam from the left wall's post at y = 1 across the stand
    const beam: InnerBeam = { id: 'b1', from: [0, 1], to: [5, 1] };
    const lifted = (v: Variant) => {
      const mods = builtModules(v);
      const points = wallPoints(mods);
      return liftBeams(v, RULES, variantBeams(v, mods, points, RULES.beam).all, points, mods).segments.size;
    };
    expect(lifted(variant(CORNER, { innerBeams: [beam], textiles: [frame('t2', 'side-left', 0, 1)] }))).toBe(0);
    expect(lifted(variant(CORNER, { innerBeams: [beam], textiles: [frame('t1', 'side-back', 0, 2), frame('t2', 'side-left', 0, 1)] }))).toBeGreaterThan(0);
  });
});

describe('frittstående mot ramme (X11)', () => {
  // Row stand 6 × 4: back wall (0,0)–(6,0); a free-standing run from the back wall into the stand
  const run = free('f1', [3, 0], [3, 2]);
  const frames = (v: Variant) => freeFrames(v, RECIPES.textileFrame, RULES.textile.inFrame, '', runEnds(v, RULES, placeFrames(v, RULES)));

  it('stops at the frame’s face, 60 mm from the wall line, and is that much shorter; the free end 20 mm in', () => {
    const v = variant(ROW, { textiles: [frame('t1', 'side-back', 2, 2), run] });
    const [f] = frames(v);
    // The other end is free: half the side deduction and air in (X8)
    expect([f.length, f.start]).toEqual([1920, 60]);
  });

  it('without a frame there it stops at the face of the posts and feet, 20 mm from the wall line (F1)', () => {
    const [f] = frames(variant(ROW, { textiles: [run] }));
    expect([f.length, f.start]).toEqual([1960, 20]);
    // A frame on the other face of the wall is not in its way
    const [g] = frames(variant(ROW, { textiles: [{ ...frame('t1', 'side-back', 2, 2), side: -1 }, run] }));
    expect(g.length).toBe(1960);
  });
});
