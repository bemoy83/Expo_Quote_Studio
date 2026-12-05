// Byggeregel K24: a textile frame on the outside of a counter of Disker og podier, read from where it stands, built
// as the rules say after every edit, and carried with its counter.
import { describe, expect, it } from 'vitest';
import { createVariant } from '../variant';
import type { CounterSection, PlacedObject, Textile, Variant } from '../types';
import { addCounterTextile, carryCounterTextiles, counterSideAt, settleCounterTextiles } from './onCounter';
import { counterSides } from '../flexFaces';
import { counterTextiles, freeTextiles } from './mounts';

const sec = (x0: number, x1: number, z0: number, z1: number, h = 1000, extra: Partial<CounterSection> = {}): CounterSection => ({ x: [x0, x1], z: [z0, z1], h, ...extra });
const counter = (sections: CounterSection[], rot = 0): PlacedObject => ({ id: 'c1', product: '6571', x: 2, y: 2, rot, sections });
const base = (c: PlacedObject): Variant => ({ ...createVariant('A', { width: 6, depth: 4, type: 'island' }), objects: [c] });
const side = (c: PlacedObject, axis: 'x' | 'z', out: -1 | 1) => counterSides(c).find((s) => s.axis === axis && s.out === out)!;
const len = (t: Textile) => Math.round(Math.hypot(t.to[0] - t.from[0], t.to[1] - t.from[1]) * 1000);
const add = (v: Variant, axis: 'x' | 'z', out: -1 | 1) => {
  const r = addCounterTextile(v, 'c1', side(v.objects[0], axis, out));
  if ('error' in r) throw new Error(r.error);
  return r.v;
};

describe('a frame on a counter (K24)', () => {
  const one = counter([sec(-500, 500, -250, 250)]);

  it('covers the side flush with the corners, as high as the counter, against its outer face', () => {
    const v = add(base(one), 'z', 1);
    const [t] = counterTextiles(v);
    expect(len(t)).toBe(1020);
    expect(t.height).toBeCloseTo(1.04, 9);
    // Centre line half a frame out from the outer face: 10 + 20 mm from the node line at 250
    expect(t.from[1]).toBeCloseTo(2 + 0.28, 9);
    expect(freeTextiles(v)).toEqual([]);
  });

  it('round a corner the longer side lies outside and runs a frame depth past it; the other stays flush', () => {
    const v = add(add(base(one), 'z', 1), 'x', 1);
    const [front, end] = counterTextiles(v);
    expect(len(front)).toBe(1060);
    expect(len(end)).toBe(520);
    // Equal sides: the front (across z) lies outside
    const sq = add(add(base(counter([sec(-250, 250, -250, 250)])), 'x', 1), 'z', 1);
    expect(counterTextiles(sq).map(len).sort()).toEqual([520, 560]);
  });

  it('one frame per height, meeting butt to butt at the node', () => {
    const v = add(base(counter([sec(-500, 0, -250, 250), sec(0, 500, -250, 250, 750)])), 'z', 1);
    expect(counterTextiles(v).map((t) => [len(t), t.height])).toEqual([
      [510, 1.04],
      [510, 0.79],
    ]);
  });

  it('never over an open light opening or a sliding door: it ends flush with the post edge there', () => {
    const open = { sides: { 'z+': { lights: ['open' as const] } } };
    const v = add(base(counter([sec(-500, 0, -250, 250, 1000, open), sec(0, 500, -250, 250)])), 'z', 1);
    expect(counterTextiles(v).map(len)).toEqual([530]);
    const all = counter([sec(-500, 500, -250, 250, 1000, { sides: { 'z+': { lights: ['door'] } } })]);
    expect(addCounterTextile(base(all), 'c1', side(all, 'z', 1))).toHaveProperty('error');
  });

  it('a frame removed from one stretch stays removed; the pen on the side puts it back', () => {
    const v = add(base(counter([sec(-500, 0, -250, 250), sec(0, 500, -250, 250, 750)])), 'z', 1);
    const one = { ...v, textiles: v.textiles.slice(0, 1) };
    expect(settleCounterTextiles(one)).toBe(one);
    expect(counterTextiles(add(one, 'z', 1))).toHaveLength(2);
    expect(addCounterTextile(v, 'c1', side(v.objects[0], 'z', 1))).toEqual({ error: 'Siden har tekstilvegg fra før' });
  });

  it('the pen takes the side it points at', () => {
    const v = base(one);
    expect(counterSideAt(v, [2, 2.4])?.side).toMatchObject({ axis: 'z', out: 1 });
    expect(counterSideAt(v, [2.6, 2])?.side).toMatchObject({ axis: 'x', out: 1 });
    expect(counterSideAt(v, [4, 3])).toBeNull();
  });

  it('goes with its counter when it is moved or turned, and away with it', () => {
    const v = add(base(one), 'z', 1);
    const moved = settleCounterTextiles(carryCounterTextiles(v, { ...v, objects: [{ ...one, x: 3 }] }));
    const [t] = counterTextiles(moved);
    expect(t.id).toBe(v.textiles[0].id);
    expect(t.from[0] - v.textiles[0].from[0]).toBeCloseTo(1, 9);
    const turned = settleCounterTextiles(carryCounterTextiles(v, { ...v, objects: [{ ...one, rot: 90 }] }));
    expect(counterTextiles(turned)).toHaveLength(1);
    expect(carryCounterTextiles(v, { ...v, objects: [] }).textiles).toEqual([]);
  });

  it('follows its side when a grip moves the side out, and the frame grows with it', () => {
    const v = add(base(one), 'z', 1);
    const deeper = { ...one, sections: [sec(-500, 500, -250, 750)] };
    const r = settleCounterTextiles(carryCounterTextiles(v, { ...v, objects: [deeper] }));
    const [t] = counterTextiles(r);
    expect(t.from[1]).toBeCloseTo(2 + 0.78, 9);
    const longer = { ...one, sections: [sec(-500, 500, -250, 250), sec(500, 1000, -250, 250)] };
    expect(counterTextiles(settleCounterTextiles(carryCounterTextiles(v, { ...v, objects: [longer] }))).map(len)).toEqual([1520]);
  });
});
