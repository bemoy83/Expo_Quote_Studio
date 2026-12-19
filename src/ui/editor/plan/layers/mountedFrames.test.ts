// The plan draws every corner coupling of frames on system walls: the post where the two strokes meet (X7, X23).
import { describe, expect, it } from 'vitest';
import type { Stand, TextileWall } from '../../../../domain/types';
import { createVariant } from '../../../../domain/variant';
import { withOnWall } from '../../../../domain/textile/mounts';
import { asBuilt } from '../../../../domain/textile/asBuilt';
import { calc } from '../../../../calc/calc';
import { RULES } from '../../../../rules/rules';
import { paintWalls } from '../../../../domain/edit';
import { drawTextile } from '../../../../domain/textile/brush';
import { addFreeTextile } from '../../../../domain/textile/free';
import { placeTextileDoor, textileDoorEnd } from '../../../../domain/textile/door';
import { settle } from '../../edits';
import { postRuns } from '../../../../domain/textile/posts';
import { drawnFrames } from './mountedFrames';
import { STANDARD } from '../../../../calc/grunnlag';

const CORNER: Stand = { width: 4, depth: 3, type: 'corner', cornerSide: 'right' };
const frame = (id: string, wallId: string, from: number, width: number): TextileWall => ({ id, wallId, from, width });
const O = 0.1;
const drawn = (v: ReturnType<typeof createVariant>) => drawnFrames(asBuilt(v, RULES), calc(asBuilt(v, RULES), STANDARD), O);

describe('frames on walls in the plan', () => {
  it('an inner corner of frames on the back and left wall: a 194, drawn where the strokes meet (Bjørn 13.12.2026)', () => {
    const v = asBuilt(withOnWall(createVariant('A', CORNER), [frame('t1', 'side-back', 0, 4), frame('t2', 'side-left', 0, 3)]), RULES);
    const fs = drawnFrames(v, calc(v, STANDARD), O);
    const back = fs.find((f) => f.t.id === 't1')!;
    const left = fs.find((f) => f.t.id === 't2')!;
    // The post stands at the corner end of each, and the strokes meet there, O in front of both walls
    expect(back.c.lo).toBe(true);
    expect(left.c.lo).toBe(true);
    expect(back.a[0]).toBeCloseTo(O);
    expect(back.a[1]).toBeCloseTo(O);
    expect(left.a[0]).toBeCloseTo(O);
    expect(left.a[1]).toBeCloseTo(O);
    // The free ends carry no post
    expect(back.c.hi).toBe(false);
    expect(left.c.hi).toBe(false);
  });

  it('an outside corner of system walls: the 92LTX drawn where the strokes meet, outside both walls', () => {
    let v = createVariant('A', { width: 8, depth: 6, type: 'island' });
    v = paintWalls(paintWalls(v, [2, 2], [4, 2]), [2, 2], [2, 4]);
    const h = v.walls.find((x) => x.from[1] === 2 && x.to[1] === 2)!;
    const w = v.walls.find((x) => x.from[0] === 2 && x.to[0] === 2)!;
    const out = (x: typeof h, n: [number, number]) => {
      const [dx, dy] = [Math.sign(x.to[0] - x.from[0]), Math.sign(x.to[1] - x.from[1])];
      return -dy * n[0] + dx * n[1] > 0 ? 1 : -1;
    };
    v = withOnWall(v, [
      { ...frame('a', h.id, 0, 2), side: out(h, [0, -1]) },
      { ...frame('b', w.id, 0, 2), side: out(w, [-1, 0]) },
    ]);
    const [a, b] = drawn(v);
    expect([a.c, b.c]).toEqual([
      { lo: true, hi: false },
      { lo: true, hi: false },
    ]);
    for (const f of [a, b]) {
      expect(f.a[0]).toBeCloseTo(2 - O);
      expect(f.a[1]).toBeCloseTo(2 - O);
    }
  });

  it('a free-standing run drawn to a frame’s end: the 194 drawn at the frame’s stroke end, the run drawn to it', () => {
    const v0 = withOnWall(createVariant('A', CORNER), [frame('t1', 'side-back', 1, 2)]);
    const r = drawTextile(v0, RULES, [3, 0], [3, 2], { x: 3.1, y: 1 });
    if (!('free' in r)) throw new Error('not free');
    const [f] = drawn(r.v);
    expect(f.c).toEqual({ lo: false, hi: true });
    expect(f.b[0]).toBeCloseTo(3);
    expect(f.b[1]).toBeCloseTo(O);
    expect(f.joined.length).toBeGreaterThan(0);
  });

  it('a bakrom against frames on both walls: the side wall’s T and the door split the frames, each on ONE post (Bjørn 15.12.2026)', () => {
    let v = withOnWall(createVariant('A', CORNER), [frame('b', 'side-back', 0, 4), frame('l', 'side-left', 0, 3)]);
    const r = addFreeTextile(v, RULES, [0, 1], [1, 1]);
    if ('error' in r) throw new Error(r.error.kode);
    v = settle(r.v, () => 0);
    const d = placeTextileDoor(v, RULES, textileDoorEnd(v, RULES, { x: 1, y: 0.4 })!.id, [1, 0.4], 'metre');
    if ('error' in d) throw new Error(d.error.kode);
    const out = settle(d.v, () => 0);
    const fs = drawn(out);
    // The door's lower jamb in the corner with the side wall's end: a 194 they share (Bjørn 15.12.2026)
    expect(postRuns(out).map((x) => x.p)).toContainEqual([1, 1.04]);
    const at = (x: number, y: number) =>
      fs.flatMap((f) => [...(f.c.lo ? [f.a] : []), ...(f.c.hi ? [f.b] : [])]).filter((p) => Math.abs(p[0] - x) < 0.02 && Math.abs(p[1] - y) < 0.02);
    // The inner corner at the plan's offset; the T on the left wall and the door's 194 on the back wall where they stand,
    // both pieces of the split frame ending on the same point
    expect(at(O, O)).toHaveLength(2);
    const tee = at(O, 1.04);
    expect(tee).toHaveLength(2);
    expect(tee[0]).toEqual(tee[1]);
    const door = at(1, O);
    expect(door).toHaveLength(2);
    expect(door[0]).toEqual(door[1]);
  });
});
