// Byggeregel K24, X13: a free-standing textile wall dragged up to a closed side of a counter is caught by the magnet and
// mounted there with the counter's sizes; a counter moved up to a free-standing one leaves it free.
import { describe, expect, it } from 'vitest';
import { createVariant } from '../variant';
import type { PlacedObject, Textile, Variant } from '../types';
import { RULES } from '../../rules/rules';
import { counterMountDrag } from './mount';
import { counterFaceNear, framesOnSide } from './onCounter';
import { counterTextiles, freeTextiles } from './mounts';

const one: PlacedObject = { kind: 'podium' as const, id: 'c1', product: '6571', x: 2, y: 2, rot: 0, sections: [{ x: [-500, 500], z: [-250, 250], h: 1000 }] };
const base: Variant = { ...createVariant('A', { width: 6, depth: 4, type: 'island' }), objects: [one] };
const with_ = (t: Textile, o: PlacedObject = one): Variant => ({ ...base, objects: [o], textiles: [t] });
// 2 m long, full height, parallel to the counter's long sides, 2.6 along y
const free = (y: number, extra: Partial<Textile> = {}): Textile => ({ id: 't1', from: [1, y], to: [3, y], ...extra });

/** The counter side the run at y lies by. */
const sideBy = (v: Variant, y: number) => {
  const host = counterFaceNear(v.objects, free(y), 1)!.face.host;
  if (host.kind !== 'counter') throw new Error('not a counter');
  return host.side;
};

describe('a free-standing textile wall dragged onto a counter (K24, X13)', () => {
  it('within the magnet: mounted on the side it lies by, with the counter sizes and a note saying so', () => {
    for (const y of [2.5, 1.5]) {
      const v = with_(free(y));
      const r = counterMountDrag(v, RULES, 't1', 0, 0);
      expect(r).not.toBeNull();
      expect(freeTextiles(r!.v)).toEqual([]);
      const [t] = counterTextiles(r!.v);
      expect(t.id).toBe('t1');
      expect(t.counter).toBe('c1');
      expect(t.height).toBeCloseTo(1.04);
      expect(Math.hypot(t.to[0] - t.from[0], t.to[1] - t.from[1])).toBeCloseTo(1.02);
      expect(r!.was).toEqual({ length: 2, height: 2.54 });
      expect(r!.now.length).toBeCloseTo(1.02);
      expect(r!.now.height).toBeCloseTo(1.04);
      expect(r!.more).toBe(0);
    }
  });
  it('outside the magnet it is not caught', () => {
    expect(counterMountDrag(with_(free(2.7)), RULES, 't1', 0, 0)).toBeNull();
    expect(counterMountDrag(with_(free(2.5)), RULES, 't1', 0, 0.5)).toBeNull();
  });
  it('dragged into the magnet it is', () => expect(counterMountDrag(with_(free(3)), RULES, 't1', 0, -0.5)).not.toBeNull());
  it('the face that looks out from the counter keeps its motif, the other is kept behind', () => {
    // Run from x 1 to 3 at y 2.5: face A (its normal (−dy, dx)) looks toward +y, out from the counter; B at it
    const v = with_(free(2.5, { a: { motif: 'm1' }, b: { fill: 'white' } }));
    const r = counterMountDrag(v, RULES, 't1', 0, 0)!;
    const side = sideBy(r.v, 2.5);
    const [f] = framesOnSide(r.v, 'c1', side);
    expect(f.face).toEqual({ motif: 'm1' });
    const t = r.v.textiles.find((x) => x.id === 't1')!;
    expect([t.a, t.b]).toContainEqual({ fill: 'white' });
  });
  it('not onto a side that is open', () => {
    const open: PlacedObject = { ...one, sections: [{ ...one.sections![0], sides: { 'z+': { lights: ['open'] } } }] };
    expect(counterMountDrag(with_(free(2.5), open), RULES, 't1', 0, 0)).toBeNull();
  });
  it('as long and high as its own sizes: the same sizes before and after', () => {
    const r = counterMountDrag(with_({ id: 't1', from: [1.49, 2.28], to: [2.51, 2.28], height: 1.04 }), RULES, 't1', 0, 0)!;
    expect(r.now.length).toBeCloseTo(r.was.length);
    expect(r.now.height).toBeCloseTo(r.was.height);
  });
});
