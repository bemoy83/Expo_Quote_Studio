// Disker og podier (Byggeregler K10–K12): sections on the 250 grid, built tight, drawn from one section by a drag.
import { describe, expect, it } from 'vitest';
import { counterBuildOf } from './counterShape';
import { runNodes } from './podiumSections';
import { axisSpan } from './drawAxis';
import {
  dragLike,
  drawPodium,
  GRID,
  innerCorners,
  podiumAt,
  funcByShape,
  podiumSides,
  podiumSize,
  rebaseDrag,
  rectSections,
  startDrag,
  type PodiumDraw,
  type PodiumDrag,
} from './podiums';
import { moveObject, objectBoxes, type PlaceContext } from './objects';
import { createVariant } from './variant';
import { RULES } from '../rules/rules';
import type { CounterSection, PlacedObject, Podium, Variant } from './types';
import { stockOf } from './podiumStock';
import { feilTekst } from '../ui/feilTekster';

const ctx: PlaceContext = { rules: RULES, footprint: () => ({ w: 0.52, d: 0.52, h: 1.04 }), swings: () => false, isCounter: () => true };
const base: Variant = { ...createVariant('A', { width: 6, depth: 5, type: 'row' }), walls: [] };
const pen = { product: 'P' };
const sec = (x0: number, x1: number, z0: number, z1: number, h = 1000): CounterSection => ({ x: [x0, x1], z: [z0, z1], h });
const build = (sections: CounterSection[]) => counterBuildOf({ sections });
const count = (xs: string[]) => xs.reduce<Record<string, number>>((m, k) => ({ ...m, [k]: (m[k] ?? 0) + 1 }), {});

describe('sections on the 250 grid (K10)', () => {
  it('splits a length in whole metres first, the rest last, from the side it starts', () => {
    expect(runNodes(0, 1750)).toEqual([0, 1000, 1750]);
    expect(runNodes(0, 1750, 'hi')).toEqual([0, 750, 1750]);
    expect(runNodes(0, 1250)).toEqual([0, 1000, 1250]);
    expect(runNodes(0, 500)).toEqual([0, 500]);
  });

  it('cuts a rectangle into sections, at most 1000 each way', () => {
    const s = rectSections([0, 1500], [0, 1500], { x: 'lo', z: 'hi' });
    expect(s).toHaveLength(4);
    expect(s.map((x) => [x.x[1] - x.x[0], x.z[1] - x.z[0]])).toEqual(
      expect.arrayContaining([
        [1000, 1000],
        [500, 1000],
        [1000, 500],
        [500, 500],
      ]),
    );
    // The rest (500) is farthest from the side the drag started: z from hi, so the low z row is the narrow one
    expect(s.filter((x) => x.z[0] === 0).every((x) => x.z[1] === 500)).toBe(true);
  });
});

describe('tight build (K11)', () => {
  it('a podium 1000 × 1000: four 92L, four 93 on top, four 92 at the bottom, four plates and one top 976 × 976', () => {
    const b = build([sec(0, 1000, 0, 1000)]);
    expect([b.length, b.depth]).toEqual([1020, 1020]);
    const posts = b.profiles.filter((p) => p.role === 'post');
    expect(count(posts.map((p) => p.code))).toEqual({ '92L': 4 });
    expect(posts.every((p) => p.len === 1040)).toBe(true);
    expect(count(b.profiles.filter((p) => p.role === 'rail').map((p) => `${p.code}|${p.len}`))).toEqual({ '93|960': 4 });
    expect(count(b.profiles.filter((p) => p.role === 'bottomRail').map((p) => `${p.code}|${p.len}`))).toEqual({ '92|960': 4 });
    // No middle rail: the 93 sits at the top only
    expect(b.profiles.filter((p) => p.role === 'rail').every((p) => p.box.y[0] === 1000)).toBe(true);
    expect(b.plates.map((p) => `${p.w}×${p.h}|${p.level}`)).toEqual(Array(4).fill('976×976|full'));
    expect(b.boards.map((x) => `${x.role}|${x.w}×${x.d}`)).toEqual(['top|976×976']);
  });

  it('1500 × 500 in two sections: a 93 in each node where they meet, a 94 on top between them, no plate inside', () => {
    const b = build([sec(0, 1000, 0, 500), sec(1000, 1500, 0, 500)]);
    expect([b.length, b.depth]).toEqual([1520, 520]);
    expect(count(b.profiles.filter((p) => p.role === 'post').map((p) => p.code))).toEqual({ '92L': 4, '93': 2 });
    const inner = b.profiles.filter((p) => p.role === 'rail' && p.code === '94');
    expect(inner.map((p) => [p.len, p.box.y[0]])).toEqual([[460, 1000]]);
    expect(b.profiles.filter((p) => p.role === 'bottomRail')).toHaveLength(6);
    expect(b.plates).toHaveLength(6);
    expect(b.boards.map((x) => `${x.w}×${x.d}`).sort()).toEqual(['476×476', '976×476']);
  });

  it("two heights (K12): the low part's 94 under its top, the high part's 93 facing it, the step closed by a plate", () => {
    const b = build([sec(0, 1000, 0, 500, 1000), sec(1000, 1500, 0, 500, 500)]);
    const at = (p: { box: { x: readonly [number, number] } }) => p.box.x[0] < 1000 && p.box.x[1] > 1000;
    const inner = b.profiles.filter((p) => p.role === 'rail' && at(p));
    expect(inner.map((p) => [p.code, p.box.y[0]]).sort()).toEqual([
      ['93', 1000],
      ['94', 500],
    ]);
    // The step: CC 1000 − 500, less 24, as a plate (K10)
    expect(b.plates.filter((p) => p.level === 'step').map((p) => `${p.w}×${p.h}`)).toEqual(['476×476']);
    // The posts where the two meet reach the high top; the low end's only the low
    expect(b.profiles.filter((p) => p.role === 'post' && at(p)).map((p) => p.len)).toEqual([1040, 1040]);
    expect(b.profiles.filter((p) => p.role === 'post' && p.box.x[0] > 1400).map((p) => p.len)).toEqual([540, 540]);
    // Each top in the notch of its own rails
    expect(b.boards.map((x) => x.box.y[0])).toEqual([1030, 530]);
  });

  it('an L of 500 × 500 with two legs of 1000 has a 94 in the inner corner', () => {
    const b = build([sec(0, 500, 0, 500), sec(500, 1500, 0, 500), sec(0, 500, 500, 1500)]);
    const inner = b.profiles.find((p) => p.role === 'post' && p.box.x[0] < 500 && p.box.x[1] > 500 && p.box.z[0] < 500 && p.box.z[1] > 500)!;
    expect(inner.code).toBe('94');
    expect(innerCorners([sec(0, 500, 0, 500), sec(500, 1500, 0, 500), sec(0, 500, 500, 1500)])).toBe(1);
  });

  it('a T joins three ways in its stem (K8): 93 where the stem meets the bar', () => {
    const t = [sec(0, 500, 0, 500), sec(500, 1000, 0, 500), sec(1000, 1500, 0, 500), sec(500, 1000, 500, 1500)];
    const b = build(t);
    expect(count(b.profiles.filter((p) => p.role === 'post').map((p) => p.code))).toEqual({ '92L': 6, '93': 2, '94': 2 });
    expect(innerCorners(t)).toBe(2);
  });

  it('is «Disk» when no deeper than 500 anywhere, else «Podie»', () => {
    expect(funcByShape([sec(0, 1000, 0, 500), sec(1000, 1500, 0, 500)])).toBe('disker');
    expect(funcByShape([sec(0, 500, 0, 500), sec(500, 1500, 0, 500), sec(0, 500, 500, 1500)])).toBe('disker');
    expect(funcByShape([sec(0, 1000, 0, 1000)])).toBe('podier');
    expect(funcByShape([sec(0, 750, 0, 750)])).toBe('podier');
  });
});

describe('the pen (PR 1)', () => {
  const at = (q: [number, number], v = base) => {
    const r = podiumAt(v, ctx, pen, q);
    if ('error' in r) throw new Error(r.error.kode);
    return r.o;
  };
  const drawn = (start: Podium, q: [number, number], v = base) => {
    const r = drawPodium(v, ctx, startDrag(start, [start.x, start.y], false), q);
    if ('error' in r) throw new Error(r.error.kode);
    return r.o;
  };
  const size = (o: PlacedObject) => {
    const s = podiumSize(o);
    return [s.length, s.depth];
  };

  it('shows one section 500 × 500 round the pointer', () => {
    const o = at([2, 2]);
    expect([o.x, o.y, o.rot]).toEqual([2, 2, 0]);
    expect(size(o)).toEqual([520, 520]);
  });

  it('moves in against the stand edge within 10 cm, and stays inside it', () => {
    expect(at([0.33, 2]).x).toBe(0.26);
    expect(at([0.1, 4.9]).y).toBe(4.74);
    expect(at([0.45, 2]).x).toBe(0.45);
  });

  it('moves in against a counter without sections within 10 cm, and shows nothing where it has no room', () => {
    // The counter in stock as a placed object: no påbygg on it, only against it (by one of its own sections, PR 3)
    const one = { ...base, objects: [{ kind: 'furniture' as const, id: 'c1', product: '6560', x: 2, y: 2, rot: 0 }] };
    expect(at([2.6, 2], one).x).toBe(2.52);
    expect('error' in podiumAt(one, ctx, pen, [2.3, 2])).toBe(true);
  });

  it('a press in the middle dragged 1,2 m right gives 1500 × 500 (1 520 × 520) in two sections, 1000 + 500', () => {
    const start = at([2, 2]);
    const o = drawn(start, [3.2, 2]);
    expect(size(o)).toEqual([1520, 520]);
    expect(o.sections!.map((s) => s.x[1] - s.x[0])).toEqual([1000, 500]);
    // The section pressed stays put: its left edge where it was
    expect(Math.min(...objectBoxes(ctx, o).map((b) => b.x0))).toBeCloseTo(1.74, 6);
  });

  it('grows each way on its own in 500 steps; inside the section nothing changes', () => {
    const start = at([2, 2]);
    expect(size(drawn(start, [2.2, 2.2]))).toEqual([520, 520]);
    expect(size(drawn(start, [2.4, 2]))).toEqual([520, 520]);
    expect(size(drawn(start, [2.6, 2]))).toEqual([1020, 520]);
    expect(size(drawn(start, [1, 3]))).toEqual([1520, 1520]);
    // Left: the rest is farthest from the section pressed
    expect(drawn(start, [0.8, 2]).sections!.map((s) => s.x[1] - s.x[0])).toEqual([500, 1000]);
  });

  it('is refused where it has no room, with the reason', () => {
    const one = podiumAt(base, ctx, pen, [3, 2]);
    if ('error' in one) throw new Error(one.error.kode);
    const r = drawPodium(one.v, ctx, startDrag(at([1, 2], one.v), [1, 2], false), [3, 2]);
    expect('error' in r && feilTekst(r.error)).toBe('Ikke plass til disken her');
  });

  it('a drag without Shift follows the reference: past an edge whole steps of 500, inside nothing changes', () => {
    const dragSpan = (lo: number, hi: number, v: number) => axisSpan({ lo: lo / GRID, hi: hi / GRID, v0: 0, g: 0 }, v / GRID, false).map((x) => x * GRID);
    expect(dragSpan(-250, 250, 1200)).toEqual([-250, 1250]);
    expect(dragSpan(-250, 250, 400)).toEqual([-250, 250]);
    expect(dragSpan(-250, 250, -600)).toEqual([-750, 250]);
  });
});

describe('Shift: the pen shows and draws in 250 (Bjørn 14.11.2026)', () => {
  // With Shift the section shown is 250 × 250 round (2, 2): what a press there and a move (mm) gives, c/c
  const fineStart = (() => {
    const r = podiumAt(base, ctx, pen, [2, 2], true);
    if ('error' in r) throw new Error(r.error.kode);
    return r.o;
  })();
  const start = (() => {
    const r = podiumAt(base, ctx, pen, [2, 2]);
    if ('error' in r) throw new Error(r.error.kode);
    return r.o;
  })();
  const cc = (d: PodiumDrag, q: [number, number]) => {
    const r = drawPodium(base, ctx, d, q);
    if ('error' in r) throw new Error(r.error.kode);
    const s = podiumSize(r.o);
    return [s.length - 20, s.depth - 20];
  };
  const left = (d: PodiumDrag, q: [number, number]) => {
    const r = drawPodium(base, ctx, d, q);
    if ('error' in r) throw new Error(r.error.kode);
    return Math.round(Math.min(...objectBoxes(ctx, r.o).map((b) => b.x0)) * 1000) + 10;
  };
  const press = (dx: number, dy: number) => startDrag(fineStart, [2 + dx / 1000, 2 + dy / 1000], true);
  const move = (dx: number, dy: number): [number, number] => [2 + dx / 1000, 2 + dy / 1000];

  it('shows 250 × 250 round the pointer', () => {
    expect(podiumSize(fineStart).length - 20).toBe(250);
    expect(podiumSize(fineStart).depth - 20).toBe(250);
  });

  it.each([
    ['80 right', [80, 0], [250, 250]],
    ['400 right', [400, 0], [500, 250]],
    ['650 right and 300 down', [650, 300], [750, 500]],
    ['400 left', [-400, 0], [500, 250]],
  ] as const)('a drag %s grows it past its edges in 250', (_name, d, want) => {
    expect(cc(press(0, 0), move(d[0], d[1]))).toEqual(want);
  });

  it('the section shown stays: grown left, its right edge is where it was', () => {
    expect(left(press(0, 0), move(-400, 0))).toBe(1650); // the section shown with its node lines on 5 cm (K10): 1 900–2 150
  });

  it('Shift during a drag locks what is drawn and goes on from the pointer', () => {
    const p = (mm: number): [number, number] => [2 + mm / 1000, 2];
    let d = startDrag(start, p(0), false);
    expect(cc(d, p(1200))[0]).toBe(1500);
    d = rebaseDrag(d, p(1200), true);
    expect(cc(d, p(1200))[0]).toBe(1500);
    expect(cc(d, p(1280))[0]).toBe(1500);
    expect(cc(d, p(1350))[0]).toBe(1750);
    expect(cc(d, p(950))[0]).toBe(1250);
    d = rebaseDrag(d, p(950), false);
    expect(cc(d, p(950))[0]).toBe(1250);
    expect(cc(d, p(1600))[0]).toBe(1750);
  });
});

describe('påbygg (PR 3)', () => {
  // A counter 1500 × 1000 c/c (1 520 × 1 020 outer), front toward +y, its middle at (3, 2.5)
  const counter: Podium = {
    kind: 'podium' as const,
    id: 'i1',
    product: 'P',
    x: 3,
    y: 2.5,
    rot: 0,
    ral: '3002',
    sections: [sec(-750, 250, -500, 500), sec(250, 750, -500, 500)],
  };
  const v: Variant = { ...base, objects: [counter] };
  const ok = (r: PodiumDraw) => {
    if ('error' in r) throw new Error(r.error.kode);
    return r;
  };
  const outer = (o: PlacedObject) => [podiumSize(o).length, podiumSize(o).depth];
  /** The sections added, in plan mm round the counter's old middle (unturned). */
  const added = (o: PlacedObject) => {
    const old = new Set(counter.sections!.map((s) => JSON.stringify([s.x.map((n) => n + 3000), s.z.map((n) => n + 2500)])));
    return o.sections!.map((s) => [s.x.map((n) => n + o.x * 1000), s.z.map((n) => n + o.y * 1000)]).filter((s) => !old.has(JSON.stringify(s)));
  };

  it('finds the sides of the outline, joined where they run on', () => {
    const ell = [sec(0, 1000, 0, 500), sec(0, 500, 500, 1000)];
    expect(podiumSides(ell)).toEqual(
      expect.arrayContaining([
        { axis: 'z', out: -1, at: 0, a: 0, b: 1000 },
        { axis: 'z', out: 1, at: 500, a: 500, b: 1000 },
        { axis: 'x', out: 1, at: 500, a: 500, b: 1000 },
        { axis: 'x', out: -1, at: 0, a: 0, b: 1000 },
      ]),
    );
    expect(podiumSides(ell)).toHaveLength(6);
  });

  it('lies against a side within 300 mm and becomes part of the counter: + 500 × 500 · 2 020 × 1 020', () => {
    const r = ok(podiumAt(v, ctx, pen, [3.95, 2.2]));
    expect(r.onto?.id).toBe('i1');
    expect(r.id).toBe('i1');
    expect(r.v.objects).toHaveLength(1);
    expect(outer(r.o)).toEqual([2020, 1020]);
    expect(added(r.o)).toEqual([
      [
        [3750, 4250],
        [2000, 2500],
      ],
    ]);
    expect(r.o.ral).toBe('3002');
  });

  it('not past 300 mm from the outer face: a section of its own', () => {
    expect(ok(podiumAt(v, ctx, pen, [3.76 + 0.29, 2.5])).onto).toBeDefined();
    expect(ok(podiumAt(v, ctx, pen, [3.76 + 0.31, 2.5])).onto).toBeUndefined();
  });

  it('slides along in 500 steps from the end, 250 with Shift, and at most 250 past either end', () => {
    // The front side runs x 2250–3750; the pointer 100 below it
    const along = (x: number, fine = false) => added(ok(podiumAt(v, ctx, pen, [x / 1000, 3.11], fine)).o)[0][0];
    expect(along(2500)).toEqual([2250, 2750]);
    expect(along(2800)).toEqual([2750, 3250]);
    expect(along(2800, true)).toEqual([2750, 3000]);
    expect(along(3700)).toEqual([3250, 3750]);
    expect(along(3900)).toEqual([3500, 4000]);
    expect(along(2100)).toEqual([2000, 2500]);
  });

  it('takes the height of the section it lies against', () => {
    const low = { ...counter, sections: [sec(-750, 250, -500, 500, 500), sec(250, 750, -500, 500)] };
    const r = ok(podiumAt({ ...base, objects: [low] }, ctx, pen, [1.95, 2.5]));
    expect(r.o.sections!.map((s) => s.h)).toEqual([500, 1000, 500]);
  });

  it('never over the counter itself', () => {
    // An L: the pointer just below the bottom of its long leg, by the short one, would stick 250 into it
    const ell: PlacedObject = { ...counter, x: 3, y: 2, sections: [sec(-500, 500, -500, 0), sec(-500, 0, 0, 500)] };
    const r = podiumAt({ ...base, objects: [ell] }, ctx, pen, [2.8, 2.02]);
    expect(r).toMatchObject({ error: { kode: 'disk-over-seg-selv' } });
  });

  it('is refused where it has no room', () => {
    const edge = { ...counter, x: 5.2 };
    expect(podiumAt({ ...base, objects: [edge] }, ctx, pen, [6, 2.5])).toMatchObject({ error: { kode: 'disk-ikke-plass' } });
  });

  it('a drag grows it away from the counter; the edge against it stays wherever it is pressed', () => {
    const r = ok(podiumAt(v, ctx, pen, [3.95, 2.2]));
    const drag = (fine: boolean, q: [number, number], p: [number, number] = [3.95, 2.2]) => ok(drawPodium(v, ctx, startDrag(r.cell, p, fine, r.onto), q));
    // 1,2 m out from the middle of the section: 1500 = 1000 + 500, the whole metre against the counter
    expect(outer(drag(false, [5.15, 2.2]).o)).toEqual([3020, 1020]);
    expect(added(drag(false, [5.15, 2.2]).o).map((s) => s[0])).toEqual([
      [3750, 4750],
      [4750, 5250],
    ]);
    // Toward the counter, nothing changes
    expect(outer(drag(false, [3.4, 2.2]).o)).toEqual([2020, 1020]);
    // Out and down: 1000 × 1500 c/c from the side, past the counter's front
    expect(outer(drag(false, [4.5, 3.4]).o)).toEqual([2520, 1520]);
    // With Shift, pressed by the edge against the counter, it is still the far edge that grows, in 250
    expect(outer(drag(true, [4.55, 2.2], [3.8, 2.2]).o)).toEqual([2270, 1020]);
    expect(drag(true, [4.55, 2.2], [3.8, 2.2]).o.ral).toBe('3002');
  });

  it('a part that would no longer touch the side is refused', () => {
    // Stuck 250 past the end, then with Shift its inner end dragged off the side
    const r = ok(podiumAt(v, ctx, pen, [3.9, 3.11]));
    expect(added(r.o)[0][0]).toEqual([3500, 4000]);
    const d = rebaseDrag(startDrag(r.cell, [3.52, 3.4], false, r.onto), [3.52, 3.4], true);
    expect(drawPodium(v, ctx, d, [3.77, 3.4])).toMatchObject({ error: { kode: 'disk-del-løs' } });
  });

  it('works the same on a turned counter', () => {
    const turned = { ...counter, rot: 90 };
    // Turned a quarter, its 1 520 runs along plan y, from 1.74 to 3.26; the pointer 190 past the end
    const r = ok(podiumAt({ ...base, objects: [turned] }, ctx, pen, [3, 3.45]));
    expect(r.o.rot).toBe(90);
    expect(outer(r.o)).toEqual([2020, 1020]);
    const b = objectBoxes(ctx, r.o);
    expect(Math.max(...b.map((x) => x.y1))).toBeCloseTo(3.76);
  });
});

describe('Disk in hand draws a disk built as 6560 (K22, Bjørn 16.11.2026)', () => {
  const disk = { product: 'P', stock: '6560' };
  const start = (turn = 0) => {
    const r = podiumAt(base, ctx, { ...disk, turn }, [3, 2]);
    if ('error' in r) throw new Error(r.error.kode);
    return r.o;
  };
  const drag = (o: Podium, q: [number, number]) => {
    const r = drawPodium(base, ctx, startDrag(o, [o.x, o.y], true, undefined, dragLike('6560')), q);
    if ('error' in r) throw new Error(r.error.kode);
    return r.o;
  };

  it('repeats only a disk; a podie draws freely', () => {
    expect(dragLike('6560')?.shelves).toEqual([750]);
    expect(dragLike('5450-1')).toBeUndefined();
    expect(dragLike(undefined)).toBeUndefined();
  });

  it('grows in half metres along its length, open at the back with the shelf in every section, depth kept', () => {
    const o = drag(start(), [5.0, 3.5]);
    expect(podiumSize(o)).toMatchObject({ length: 2520, depth: 520, height: 1040 });
    expect(o.sections!.map((s) => s.x[1] - s.x[0]).sort((a, b) => b - a)).toEqual([1000, 1000, 500]);
    for (const s of o.sections!) {
      expect(s.h).toBe(1000);
      expect(s.shelves).toEqual([750]);
      expect(s.sides?.['z-']?.lights).toEqual(['open', 'open']);
    }
    expect(stockOf(o.sections)).toBeUndefined();
  });

  it('a drag that stays within one metre is the stock 6560, Fin and Shift do not change the step', () => {
    expect(stockOf(drag(start(), [3.2, 3.5]).sections)?.artnr).toBe('6560');
  });

  it('turns 90° on top of the turn toward the aisle', () => {
    expect((start(90).rot - start().rot + 360) % 360).toBe(90);
  });
});

describe('node lines on whole 5 cm (K10, Bjørn 16.11.2026)', () => {
  const nodes = (o: PlacedObject) => {
    const b = objectBoxes(ctx, o);
    return [Math.min(...b.map((x) => x.x0)) + 0.01, Math.min(...b.map((x) => x.y0)) + 0.01].map((n) => Math.round(n * 1000));
  };
  it('a click puts them on 5 cm; against the stand edge it stays flush', () => {
    const r = podiumAt(base, ctx, { product: 'P', stock: '6560' }, [2.013, 2.537]);
    if ('error' in r) throw new Error(r.error.kode);
    expect(nodes(r.o).map((n) => n % 50)).toEqual([0, 0]);
    const e = podiumAt(base, ctx, { product: 'P', stock: '6560' }, [2.013, 0.3]);
    if ('error' in e) throw new Error(e.error.kode);
    expect(Math.min(...objectBoxes(ctx, e.o).map((x) => x.y0))).toBeCloseTo(0);
  });

  it('a move puts them on 5 cm too, also turned', () => {
    for (const rot of [0, 90]) {
      const o: Podium = { kind: 'podium' as const, id: 'm', product: 'P', x: 3, y: 2.5, rot, sections: [sec(-500, 500, -250, 250)] };
      const w = moveObject({ ...base, objects: [o] }, ctx, 'm', 2.437, 2.618);
      expect(nodes(w.objects[0]).map((n) => n % 50)).toEqual([0, 0]);
    }
  });
});
