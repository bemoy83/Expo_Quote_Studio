// What the preview dims: only what the pen's edit draws differently, thing by thing (layers/parts.tsx), the floor by
// cell (nextArea.ts). Nothing beside it.
import { describe, expect, it } from 'vitest';
import { calc } from '../../../calc/calc';
import { DOOR } from '../../../catalog/defaultCatalog';
import { drawOpening } from '../../../domain/doors';
import { paintWalls } from '../../../domain/edit';
import { applyFloor, floorAction } from '../../../domain/floor/brush';
import { conflicts } from '../../../domain/objects';
import { drawTextile } from '../../../domain/textile/brush';
import { addTextile } from '../../../domain/textile/inFrame';
import type { Variant } from '../../../domain/types';
import { createVariant } from '../../../domain/variant';
import { builtModules } from '../../../domain/walls';
import { parse } from '../../../persistence/file';
import { editResult } from '../edits';
import { current } from '../../grunnlag';
import { withRules } from '../../../calc/grunnlag';
import { beamParts } from './layers/BeamLayer';
import { objectParts } from './layers/ObjectLayer';
import { changedParts, type LayerCtx, type PartGroup } from './layers/parts';
import { roomParts } from './layers/RoomLayer';
import { shelfParts } from './layers/ShelfLayer';
import { textileParts } from './layers/TextileLayer';
import { wallParts } from './layers/WallLayer';
import { floorDiff, type PlanState } from './nextArea';
import { textileFollows } from './nextFollow';

const TEXTS = import.meta.glob<string>('../../../test/fixtures/*.json', { query: '?raw', import: 'default', eager: true });
const sketch = (name: string): Variant => {
  const r = parse(TEXTS[`../../../test/fixtures/${name}.json`]);
  if (!r.ok) throw new Error(r.error.kode);
  return r.sketch.variants[0];
};
const state = (v: Variant, r = current().rules): PlanState => ({
  v,
  res: calc(v, withRules(current().grunnlag, r)),
  mods: builtModules(v),
  bad: conflicts(v, current().place),
});
/** Air 10, the rules before Bjørn 16.12.2026: a free end stands 15 mm in, a frame stopped by a wall 20 (F1). */
const AIR10 = { ...current().rules, textile: { ...current().rules.textile, inFrame: { ...current().rules.textile.inFrame, air: 10 } } };
const ctx: LayerCtx = { gone: () => false, hatch: 'none', sc: { u: 0.01, lw: 1, detail: 'full' }, uid: 't' };
const opts = { selection: {}, dim: () => 1, tool: 'select' as const, off: () => false };
const layers = (s: PlanState): PartGroup[] =>
  [wallParts, textileParts, shelfParts, beamParts, objectParts, roomParts].flatMap((f, i) => f(s, ctx, opts).map((g) => ({ ...g, key: `${i}:${g.key}` })));
/** The parts the preview draws dimmed or as a consequence: `layer:group/part`. */
const changed = (v: Variant, next: Variant) => [...changedParts(layers(state(v)), layers(state(next)))];
const has = (xs: string[], part: string) => xs.some((x) => x.endsWith(`/${part}`));

/** A corner stand 4 × 3 with textile on both its stand walls (left and back). */
const dressed = (): Variant => {
  let v = createVariant('A', { width: 4, depth: 3, type: 'corner', cornerSide: 'right' });
  for (const w of v.walls) for (const s of [1, -1] as const) for (const at of [0.5, 1.5, 2.5, 3.5]) v = addTextile(v, current().rules, w.id, s, at)?.v ?? v;
  return v;
};
const stroke = (v: Variant, a: [number, number], b: [number, number]) => {
  const r = drawTextile(v, current().rules, a, b, { x: a[0], y: a[1] });
  if ('error' in r) throw new Error(r.error.kode);
  return editResult(v, () => r.v, undefined);
};

describe('what the preview dims', () => {
  it('nothing when the variant is the same, and every part has a key of its own', () => {
    for (const k of Object.keys(TEXTS)) {
      const v = sketch(k.replace(/^.*\/(.*)\.json$/, '$1'));
      expect(changed(v, v)).toEqual([]);
      for (const g of layers(state(v))) expect(new Set(g.parts.map((p) => p.key)).size).toBe(g.parts.length);
    }
  });

  it('a new wall: its modules and posts, nothing else', () => {
    const v = sketch('01-hjorne-arrangor');
    const next = paintWalls(v, [5, 1], [5, 3]);
    const c = changed(v, next);
    expect(c.some((x) => x.startsWith('0:walls/'))).toBe(true);
    expect(c.some((x) => x.startsWith('3:frame/p'))).toBe(true);
    expect(
      c.filter((x) => x.startsWith('0:walls/')).every((x) => builtModules(next).some((m) => x.endsWith(`/${m.key}`) && m.a[0] === 5 && m.b[0] === 5)),
    ).toBe(true);
    expect(c.some((x) => x.startsWith('4:'))).toBe(false);
    expect(floorDiff(v, next).clip).toEqual([]);
  });

  it('a new wall through furniture: the furniture that now conflicts', () => {
    const v = sketch('10-mobler-utstyr');
    const o = v.objects[0];
    const x = Math.round(o.x);
    const next = paintWalls(v, [x, 0], [x, v.stand.depth]);
    const hit = conflicts(next, current().place).size > conflicts(v, current().place).size;
    expect(changed(v, next).some((k) => k.startsWith('4:'))).toBe(hit);
  });

  it('a carpet tile laid over others: only the cells it covers', () => {
    const v = sketch('01-hjorne-arrangor');
    const product = v.floor.tiles.length ? v.floor.tiles[0].product : 'x';
    const other = current().catalog.products.find((p) => p.tiles && p.variants.some((x) => x.artnr !== product))!;
    const artnr = other.variants.find((x) => x.artnr !== product)!.artnr;
    const act = floorAction(v, { x: 2.4, y: 2.4, size: { w: 2, h: 2 }, product: artnr, anchor: null });
    const area = floorDiff(v, applyFloor(v, act, artnr)).clip.reduce((s, b) => s + (b.x1 - b.x0 - 0.04) * (b.y1 - b.y0 - 0.04), 0);
    expect(area).toBeCloseTo(1, 5);
  });

  it('a wall that makes a room of a door drawn first: the new wall and the door, never the stand walls by it', () => {
    const corner = createVariant('A', { width: 4, depth: 3, type: 'corner', cornerSide: 'right' });
    const v = drawOpening(corner, [1, 0], [1, 1], DOOR);
    const next = editResult(v, (x) => paintWalls(x, [0, 1], [1, 1]), undefined);
    expect(next.rooms).toHaveLength(1);
    const c = changed(v, next).filter((x) => x.startsWith('0:walls/'));
    const stand = builtModules(v).filter((m) => m.a[1] === 0 && m.b[1] === 0 && !m.opening);
    expect(stand.length).toBeGreaterThan(0);
    for (const m of stand) expect(c).not.toContain(`0:walls/${m.key}`);
  });

  it('a wall that shortens one arm of a free-standing corner: that arm follows, the other arm stays as it is', () => {
    const s = createVariant('A', { width: 4, depth: 3, type: 'corner', cornerSide: 'right' });
    const v: Variant = {
      ...s,
      textiles: [
        { id: 't1', from: [1, 2], to: [2, 2] },
        { id: 't2', from: [2, 2], to: [2, 3] },
      ],
    };
    const next = editResult(v, (x) => paintWalls(x, [1, 2], [1, 3]), undefined);
    // With today's rules the arm's free end and its stop at the wall both stand 20 mm in: nothing follows
    expect(has(changed(v, next), 'free:t1')).toBe(false);
    // With air 10 (15 mm at a free end) the arm is shortened 5 mm and follows
    const c = [...changedParts(layers(state(v, AIR10)), layers(state(next, AIR10)))];
    expect(has(c, 'free:t1')).toBe(true);
    expect(textileFollows(state(v, AIR10), state(next, AIR10)).map((f) => f.id)).toEqual(['t1']);
    expect(has(c, 'free:t2')).toBe(false);
  });

  it('a new run 1 m from another dims neither that run nor the textile on the stand wall behind it', () => {
    // Bjørn 15.12.2026: a room's side from the stand wall, and a new run drawn 1 m past its end
    const v = stroke(dressed(), [0, 1], [1, 1]);
    const next = stroke(v, [2, 1], [2, 2]);
    const c = changed(v, next);
    const added = next.textiles.find((t) => !v.textiles.some((x) => x.id === t.id))!;
    expect(has(c, `free:${added.id}`)).toBe(true);
    expect(c.some((x) => x.includes('/frame:') || (x.includes('/free:') && !x.endsWith(added.id)))).toBe(false);
  });

  it('a run drawn on from the end of another dims the run it shortens, not the stand wall textile beside it', () => {
    // Bjørn 15.12.2026, his back room without its door: with the door, the door drops out of the calc here (a fault of
    // its own), and the frames at its jambs and the room's corner then truly end elsewhere, so they are dimmed as they
    // will be
    const v = stroke(dressed(), [0, 1], [1, 1]);
    const next = stroke(v, [1, 1], [1, 2]);
    const c = changed(v, next);
    expect(has(c, 'free:ft1')).toBe(true);
    expect(c.some((x) => x.includes('/frame:'))).toBe(false);
  });
});
