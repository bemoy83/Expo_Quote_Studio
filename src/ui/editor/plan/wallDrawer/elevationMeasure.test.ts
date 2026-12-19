import { describe, expect, it } from 'vitest';
import { createVariant } from '../../../../domain/variant';
import { isStandWall } from '../../../../domain/walls';
import { RULES } from '../../../../rules/rules';
import { framePiece } from '../../../../calc/textile/inFrame';
import { textileNote } from '../../textileNote';
import { elevationItems, frame, leaders, MIN_VIEW, lysmal, row, shelfChains, textileLabel } from './elevationMeasure';
import { elevationHeading } from './face';

describe('wall drawing dimensions', () => {
  it("the drawers' one zoom rule: the height fills the drawing, the floor stays put, zoomed in and out alike (docs/pille-og-skuff.md, Slik er det i dag)", () => {
    const size = { w: 900, h: 400 };
    const floorPx = (f: ReturnType<typeof frame>, H: number) => (H - f.y0) / f.u;
    const at = frame(size, 2, 2.54, []);
    // Taller zooms out, lower zooms in: the top always at the same place, the floor too
    const tall = frame(size, 2, 2.54, [], { above: 2 });
    const low = frame(size, 2, 1, []);
    expect(tall.u).toBeGreaterThan(at.u);
    expect(low.u).toBeLessThan(at.u);
    for (const [f, H, top] of [
      [at, 2.54, 0],
      [tall, 2.54, -2],
      [low, 1, 0],
    ] as const) {
      expect(floorPx(f, H)).toBeCloseTo(floorPx(at, 2.54));
      expect((top - f.y0) / f.u).toBeCloseTo(-at.y0 / at.u);
    }
    // Back to where it began: the same drawing, so nothing jumps on release
    expect(frame(size, 2, 2.54, []).viewBox).toBe(at.viewBox);
  });

  it('a wide wall is held by its width, its floor still at the bottom', () => {
    const size = { w: 400, h: 400 };
    const wide = frame(size, 12, 2.54, []);
    const higher = frame(size, 12, 2.54, [], { above: 0.5 });
    expect(higher.u).toBeCloseTo(wide.u);
    expect((2.54 - higher.y0) / higher.u).toBeCloseTo((2.54 - wide.y0) / wide.u);
    // The heading over the wall, not up at the svg's top
    expect(wide.top).toBeGreaterThan(wide.y0);
  });

  it("each drawer's least height is a limit on top: lower things stand on the floor of a drawing that high", () => {
    const size = { w: 900, h: 400 };
    const podium = (cc: number) => frame(size, 1, cc, [], { minView: MIN_VIEW.podium });
    // A 290 podium is drawn at the 1 040 counter's scale, not filling the drawer
    expect(podium(0.29).u).toBeCloseTo(podium(1.04).u);
    expect(podium(0.29).u).toBeGreaterThan(frame(size, 1, 0.29, []).u);
    // A textile frame lower than 2 540 likewise in the wall and textile drawers
    expect(frame(size, 3, 1.5, [], { minView: MIN_VIEW.wall }).u).toBeCloseTo(frame(size, 3, 2.54, [], { minView: MIN_VIEW.wall }).u);
  });

  it('lysmål: 960 per plate between the posts, 2 420 high, 80 and 2 500 over the floor', () => {
    const r = (n: number) => Math.round(n * 1000);
    const { along, heights } = lysmal(RULES, [0, 1, 3], 2.54);
    expect(along.map(r)).toEqual([20, 980, 1020, 1980, 3020, 3980]);
    expect(heights.map((h) => r(2.54 - h))).toEqual([2500, 80, 0]);
  });

  it('one scale per wall: the same whatever on it is chosen, named or painted, on either face', () => {
    const size = { w: 900, h: 300 };
    const frameItem = { kind: 'textile' as const, x0: 1, x1: 3, bottom: 0.1, top: 2.4, uprights: [1, 2, 3], label: 'Tekstil 1 970 × 2 300' };
    const decal = { kind: 'decal' as const, x0: 3.2, x1: 3.6, bottom: 1, top: 1.4 };
    const steady = [[frameItem], [decal]];
    const k = (items: (typeof frameItem | typeof decal)[], labels: (typeof frameItem | typeof decal)[]) => frame(size, 4, 2.54, items, { labels, steady }).u;
    const wall = k([], [frameItem]);
    expect(k([frameItem], [])).toBe(wall);
    expect(k([decal], [])).toBe(wall);
    expect(k([], [])).toBe(wall);
    expect(k([], [decal])).toBe(wall);
    // Without it the wall shrinks or grows as things are chosen
    expect(frame(size, 4, 2.54, [frameItem], {}).u).not.toBe(frame(size, 4, 2.54, [], { labels: [frameItem] }).u);
  });

  it('a row runs through both ends and every edge, once each', () => {
    expect(row([0, 4], [0.3, 1.7, 1.7, 4])).toEqual([0, 0.3, 1.7, 4]);
  });

  it('a leader text that would run into the one before goes a line up', () => {
    const it = (x0: number, x1: number) => ({ kind: 'decal' as const, x0, x1, bottom: 1, top: 2 });
    // 1 cm per px: «Dekal» takes about 0,4 m
    expect(leaders([it(0, 0.2), it(2, 3)], 2.54, 0.01).map((l) => l.level)).toEqual([0, 0]);
    expect(leaders([it(0.2, 0.4), it(0, 0.2)], 2.54, 0.01).map((l) => [l.x, l.level])).toEqual([
      [0.1, 0],
      [0.30000000000000004, 1],
    ]);
  });

  it('on a raised wall each felt names its own: under the middle rail, or over the wall (V20)', () => {
    const it = (x0: number, x1: number, bottom: number, top: number) => ({ kind: 'decal' as const, x0, x1, bottom, top });
    const ls = leaders([it(0, 0.2, 2.8, 3.2), it(0.1, 0.3, 1, 1.4), it(0.2, 0.4, 0.5, 0.9), it(2, 2.2, 1, 2.54)], 2.54, 0.01, true);
    // The upper decal over the wall, the lower ones under the rail, stacking down when they run into each other
    expect(ls.map((l) => [!!l.under, l.level])).toEqual([
      [false, 0],
      [true, 0],
      [true, 1],
      [true, 0],
    ]);
    // A wall that is not raised names everything over it, as before
    expect(leaders([it(0.1, 0.3, 1, 1.4)], 2.54, 0.01).some((l) => l.under)).toBe(false);
  });

  it('the heading names the face and where each end points', () => {
    const v = createVariant('A', { width: 6, depth: 4, type: 'corner' });
    const left = v.walls.find((w) => isStandWall(w) && w.from[0] === 0 && w.to[0] === 0)!;
    const h = elevationHeading(left, 1, 'Venstre');
    expect(h.title).toBe('Venstre · sett innenfra');
    expect([h.left, h.right].sort()).toEqual(['bakkant', 'front']);
  });

  it('a textile frame is measured at its physical width, as in production', () => {
    const [t] = elevationItems(RULES, [{ id: 't1', wallId: 'w', side: 1, from: 1, width: 4 }], [], new Set(), (x) => x);
    expect(t.x0).toBeCloseTo(1.02);
    expect(t.x1 - t.x0).toBeCloseTo(3.96);
  });

  it('a spliced frame is drawn as built: braces, the splice, moved in a corner (X10), and named in the leader', () => {
    const p = { ...framePiece(6000, RULES.textile.inFrame), shift: 40, runAt: 1020, railStart: 0 };
    const [t] = elevationItems(
      RULES,
      [{ id: 't1', wallId: 'w', side: 1, from: 1, width: 6 }],
      [],
      new Set(),
      (x) => x,
      () => p,
    );
    const r = (n: number) => Math.round(n * 1000);
    expect(r(t.x0)).toBe(1060);
    // Between the uprights: none more than 3 000 apart, 150 each side of the splice at 4920 (X9: two standard lengths)
    expect(t.uprights!.map((x) => r(x - t.x0))).toEqual([0, 2385, 4770, 5070, 5960]);
    expect(textileLabel(p)).toBe('Tekstil 5\u00a0960 × 2\u00a0540');
  });

  it("the note on a textile: a print without motif, the customer's own, never on white or a chosen motif", () => {
    expect(textileNote('print', false)?.text).toBe('Husk valg av motiv');
    expect(textileNote('reuse', false)?.text).toBe('Kundens egen duk');
    expect(textileNote('white', false)).toBeNull();
    expect(textileNote('print', true)).toBeNull();
  });
});

describe('shelves on the wall drawing (Byggeregler H4, H5, H8)', () => {
  it('a felt reads from the floor to the lowest board, then the lysmål up to each board over it', () => {
    const f = (id: string, y: number) => ({ id, wallId: 'w', module: 2, y });
    const [c] = shelfChains(RULES, [[f('h1', 1), f('h2', 1.5)]], (t) => t);
    expect(c).toMatchObject({ x0: 2, x1: 3 });
    // 1 000 from the floor, 482 clear under the upper board (1 500 − 18 − 1 000)
    expect(c.ts.map((t) => Math.round(t * 1000))).toEqual([0, 1000, 1482, 1500]);
  });

  it('seen from the other face the felt runs the other way', () => {
    const [c] = shelfChains(RULES, [[{ id: 'h1', wallId: 'w', module: 0, y: 1.5 }]], (t) => 6 - t);
    expect(c).toMatchObject({ x0: 5, x1: 6 });
  });
});
