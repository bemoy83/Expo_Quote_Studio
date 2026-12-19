import { describe, expect, it } from 'vitest';
import { paintWalls } from '../../../domain/edit';
import { createVariant } from '../../../domain/variant';
import { faceAt } from '../../../domain/faces';
import { isStandWall } from '../../../domain/walls';
import { counterChains, mm, placementRow, planDims, totalSides } from './dims';
import { addShelfRow } from '../../../domain/shelves/edit';
import { RULES } from '../../../rules/rules';
import { withTextiles } from '../../../test/textiles';
import { calc } from '../../../calc/calc';
import { drawTextile } from '../../../domain/textile/brush';
import { MOUNT_OFFSET } from '../../../domain/textile/mounts';
import { settle } from '../edits';
import { frameSize } from '../../../calc/textile/production';
import { frameLength, resizeTextile } from '../../../domain/textile/edit';
import type { Point, Variant } from '../../../domain/types';
import { STANDARD } from '../../../calc/grunnlag';

const built = (v: Variant) => calc(v, STANDARD);

describe('plan dimensions', () => {
  const corner = () => createVariant('A', { width: 6, depth: 4, type: 'corner' });

  it('totals on the closed sides, and always a width and a depth', () => {
    expect(totalSides(corner())).toEqual(['back', 'left']);
    expect(totalSides(createVariant('A', { width: 6, depth: 4, type: 'row' }))).toEqual(['back', 'left', 'right']);
    // An island has no stand walls: width on the back, depth on the left
    expect(totalSides(createVariant('A', { width: 6, depth: 4, type: 'island' }))).toEqual(['back', 'left']);
  });

  it('a placement row marks where an inner wall meets the side, and is empty when nothing does', () => {
    const v = corner();
    expect(placementRow(v, 'back')).toEqual([]);
    const w = paintWalls(v, [2, 0], [2, 2]);
    expect(placementRow(w, 'back')).toEqual([0, 2, 6]);
    expect(placementRow(w, 'left')).toEqual([]);
  });

  it('a selected stand wall shows its modules in place of the placement row; compact shows none', () => {
    const v = paintWalls(corner(), [2, 0], [2, 2]);
    const back = v.walls.find((w) => isStandWall(w) && w.from[1] === 0 && w.to[1] === 0)!;
    const sel = { wallId: back.id };
    const row = planDims(v, built(v), sel, false).sides.find((s) => s.side === 'back')!;
    expect(row.near).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(row.total).toEqual([0, 6]);
    expect(planDims(v, built(v), sel, true).sides.find((s) => s.side === 'back')!.near).toEqual([0, 2, 6]);
  });

  it('a selected inner wall gets its module chain on the side toward the stand centre', () => {
    const v = paintWalls(corner(), [1, 3], [4, 3]);
    const w = v.walls.find((x) => !isStandWall(x))!;
    const { inner } = planDims(v, built(v), { wallId: w.id }, false);
    expect(inner).toMatchObject({ axis: 'x', at: 3, dir: -1, ts: [1, 2, 3, 4] });
    expect(planDims(v, built(v), { wallId: w.id }, true).inner).toBeNull();
  });

  it('writes millimetres with a space every thousand', () => {
    expect(mm(6).replace(/\s/g, ' ')).toBe('6 000');
    expect(mm(2.35).replace(/\s/g, ' ')).toBe('2 350');
  });
  it('a selected textile on a wall face is measured on its own, in front of that face', () => {
    const v = corner();
    const back = v.walls.find((w) => w.from[1] === 0 && w.to[1] === 0)!;
    const t = { id: 't1', wallId: back.id, side: faceAt(v, back, { x: 1, y: 0.5 }), from: 1, width: 2 };
    const x = withTextiles(v, [t]);
    const d = planDims(x, built(x), { wallId: back.id, textileId: 't1' }, false);
    expect(d.inner).toMatchObject({ axis: 'x', at: 0, dir: 1, clear: 'mounted' });
    // Only the frame: 2 000 span − 40 = 1 960, centred
    expect(d.inner!.ts).toEqual([1.02, 2.98]);
    // The wall's module chain is not shown
    expect(d.sides.find((s) => s.side === 'back')!.near).not.toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});

describe('dimensions with shelves (Bjørn 9.11.2026)', () => {
  it('a chosen shelf row gets its own chain beyond the boards; the wall its chain only when chosen itself', () => {
    const v0 = paintWalls(createVariant('A', { width: 6, depth: 3, type: 'row' }), [1, 2], [5, 2]);
    const inner = v0.walls.find((w) => w.from[1] === 2 && w.to[1] === 2)!;
    const v = addShelfRow(v0, RULES, inner.id, 1, 2, 1, 1.3).v;
    expect(planDims(v, built(v), { wallId: inner.id, side: 1 }, false).inner).toMatchObject({ clear: 'wall' });
    const d = planDims(v, built(v), { wallId: inner.id, side: 1, shelfId: 'h1' }, false).inner!;
    expect(d.clear).toBe('shelf');
    // The wall's outer post faces, and the row's felts 1–2 from post 2 to post 4 (x = 2 … 4)
    expect(d.ts).toEqual(expect.arrayContaining([2, 4]));
    expect(d.ts).not.toContain(3);
  });
});

describe('a chosen counter is measured (K7)', () => {
  it('by its whole outer size, an L by its two outer lengths', () => {
    const c = counterChains([
      { x0: 0.99, y0: 1.74, x1: 2.01, y1: 2.26 },
      { x0: 0.99, y0: 0.74, x1: 1.51, y1: 1.76 },
    ])!;
    expect(c).toEqual({ x: [0.99, 2.01], y: [0.74, 2.26] });
  });
});

describe('a textile frame measured as the calc built it (Bjørn 16.12.2026)', () => {
  // A Bakrom in the back left corner: frames on the back and left stand walls, a free run from the left one at 1 m (a T)
  function bakrom(): Variant {
    let v = createVariant('A', { width: 6, depth: 3, type: 'row' });
    const strokes: [Point, Point][] = [
      [
        [0, 0],
        [0, 3],
      ],
      [
        [0, 0],
        [2, 0],
      ],
      [
        [MOUNT_OFFSET, 1],
        [1.2, 1],
      ],
    ];
    for (const [a, b] of strokes) {
      const r = drawTextile(v, RULES, a, b, { x: a[0] + 0.2, y: a[1] + 0.5 }, 'metre');
      if ('error' in r) throw new Error(r.error.kode);
      v = settle(r.v, () => 0);
    }
    return v;
  }

  it('in at the 194 in the corner and at the T, as on the picking list: not the drawn run', () => {
    const v = bakrom();
    const res = built(v);
    const left = v.walls.find((w) => w.id === 'side-left')!;
    const t = v.textiles.find((x) => x.from[0] === MOUNT_OFFSET && x.to[1] < 1)!;
    const p = res.production.pieces.find((x) => x.textileId === t.id)!;
    expect(p.W).toBe(920);
    const ts = planDims(v, res, { wallId: left.id, textileId: t.id }, false).inner!.ts;
    // Only the frame, 920, as the decor follows it (Bjørn 16.12.2026): not 945 drawn, nothing to the wall's ends
    expect(ts).toEqual([0.06, 0.98]);
    expect(frameSize(res.production, t.id)).toBe(920);
  });

  it('a free-standing frame by its length as built, stopping at the frame on the wall (X11)', () => {
    const v = bakrom();
    const res = built(v);
    const f = res.production.free[0];
    const ts = planDims(v, res, { textileId: f.textileId }, false).inner!.ts;
    expect(Math.round((ts[ts.length - 1] - ts[0]) * 1000)).toBe(f.length);
  });

  it('a frame length typed in the drawer is the frame built: the drawn run follows by what the build takes off', () => {
    const v = bakrom();
    const t = v.textiles.find((x) => x.from[0] === MOUNT_OFFSET && x.to[1] > 1)!;
    const res = built(v);
    const size = frameSize(res.production, t.id)! / 1000;
    // As TextileSettings does: the drawn length less what the build takes off (a span on a wall in 100 mm steps)
    const next = resizeTextile(v, RULES, t.id, 1.46 + frameLength(v, t.id) - size)!;
    expect(frameSize(built(next).production, t.id)).toBe(1460);
  });
});
