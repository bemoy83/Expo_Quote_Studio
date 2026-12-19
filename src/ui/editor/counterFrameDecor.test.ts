// Byggeregel K24, K20: a part of a counter that a textile frame covers takes no print or decal, what was there comes off
// when the frame is put on, and the side seen from outside shows the frame.
import { describe, expect, it } from 'vitest';
import { createVariant } from '../../domain/variant';
import type { PlacedObject, Variant } from '../../domain/types';
import { counterSides } from '../../domain/flexFaces';
import { addCounterTextile, framedParts } from '../../domain/textile/onCounter';
import { addPodiumDecal, clearFramedDecor, podiumDecals, podiumPrints, printCounterPlate, printCounterSide } from '../../domain/podiumDecor';
import { partKey, partsOn } from '../../domain/podiumFaces';
import { guarded } from './edits';
import { sideElevation, elevationFrames } from './plan/podiumDrawer/podiumView';
import { podiumSidesToDraw } from '../pages/workorder/podiumSideList';

// 1500 × 500
const one: PlacedObject = { kind: 'podium' as const, id: 'c1', product: '6571', x: 2, y: 2, rot: 0, sections: [{ x: [-750, 750], z: [-250, 250], h: 1000 }] };
const base: Variant = { ...createVariant('A', { width: 6, depth: 4, type: 'island' }), objects: [one] };
const front = counterSides(one).find((s) => s.axis === 'z' && s.out === 1)!;
const back = counterSides(one).find((s) => s.axis === 'z' && s.out === -1)!;
const ratio = () => 0;
const counter = (v: Variant) => v.objects.find((o) => o.id === 'c1')!;
const framed = (v: Variant, side = front) => {
  const r = addCounterTextile(v, 'c1', side);
  if ('error' in r) throw new Error(r.error.kode);
  return r.v;
};
const keysOn = (side = front) => partsOn(one.sections!, side).map(partKey);

describe('parts a frame covers (K24)', () => {
  it('none without a frame, every part of the side with one', () => {
    expect(framedParts(base, 'c1').size).toBe(0);
    expect([...framedParts(framed(base), 'c1')].sort()).toEqual(keysOn().sort());
  });
  it('not the side round the corner, though the frame reaches past it', () => {
    const v = framed(base);
    for (const k of keysOn(back)) expect(framedParts(v, 'c1').has(k)).toBe(false);
  });
});

describe('no print or decal behind a frame on a counter (K24, K20)', () => {
  const v = framed(base);
  it('the bucket, the brush and a new decal do nothing there', () => {
    expect(printCounterSide(v, 'c1', keysOn(), 'm1')).toBe(v);
    expect(printCounterPlate(v, 'c1', keysOn()[0], 0, 'm1')).toBe(v);
    expect(addPodiumDecal(v, 'c1', keysOn()[0], 'm1', 1).decal).toBeUndefined();
  });
  it('the bucket over all prints only the sides without a frame', () => {
    const x = printCounterSide(v, 'c1', 'all', 'm1');
    const on = new Set(podiumPrints(counter(x).sections!, () => 1).map((w) => partKey(w.part)));
    for (const k of keysOn()) expect(on.has(k)).toBe(false);
    expect(keysOn(back).every((k) => on.has(k))).toBe(true);
  });
  it('a frame put on takes off the print on the side, not that on another', () => {
    let x = printCounterSide(base, 'c1', keysOn(back), 'm1');
    x = printCounterSide(x, 'c1', keysOn(), 'm2');
    expect(podiumPrints(counter(x).sections!, () => 1).some((w) => w.motif === 'm2')).toBe(true);
    const prints = podiumPrints(counter(guarded(x, framed, ratio)).sections!, () => 1);
    expect(prints.some((w) => w.motif === 'm2')).toBe(false);
    expect(prints.filter((w) => w.motif === 'm1')).toHaveLength(keysOn(back).length);
  });
  it('and the decals on it', () => {
    const x = addPodiumDecal(base, 'c1', keysOn()[0], 'm3', 1).v;
    expect(podiumDecals(counter(x).sections!)).toHaveLength(1);
    expect(podiumDecals(counter(guarded(x, framed, ratio)).sections!)).toEqual([]);
  });
  it('v itself when nothing is behind a frame', () => {
    expect(clearFramedDecor(v)).toBe(v);
    expect(clearFramedDecor(base)).toBe(base);
  });
});

describe('the side seen from outside shows its frame (K24)', () => {
  const v = framed(base);
  it('over the whole side, as high as the counter', () => {
    const [f] = elevationFrames(v, counter(v), front);
    const el = sideElevation(counter(v), front);
    expect(f.x0).toBeCloseTo(0);
    expect(f.x1).toBeCloseTo(el.length);
    expect(f.h).toBe(1040);
    expect(f.fill).toBe('print');
  });
  it('none on a side without textile', () => expect(elevationFrames(v, counter(v), back)).toEqual([]));
  it('the work order draws a side with a frame', () => {
    expect(podiumSidesToDraw(base)).toEqual([]);
    expect(podiumSidesToDraw(v).map((s) => s.frames.length)).toEqual([1]);
  });
});
