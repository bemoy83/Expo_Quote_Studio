// Checks Byggeregel T8 (docs/byggeregler.md).
import { describe, expect, it } from 'vitest';
import type { Point, Variant } from './types';
import { createVariant } from './variant';
import { drawInnerBeam, eraseInnerBeams, innerBeamAt, moveInnerBeam, offGrid, shiftInnerBeam, stretchInnerBeam } from './innerBeams';
import { feilTekst } from '../ui/feilTekster';

const ROW = createVariant('A', { width: 6, depth: 4, type: 'row' });
// The standard front beam of the row stand
const FRONT = [{ from: [0, 4] as Point, to: [6, 4] as Point }];
const draw = (v: Variant, a: Point, b: Point) => {
  const r = drawInnerBeam(v, a, b, FRONT);
  if ('error' in r) throw new Error(r.error.kode);
  return r.v;
};

describe('tegne innvendig takdrager', () => {
  it('draws a straight run inside the stand', () => {
    expect(draw(ROW, [3, 0], [3, 4]).innerBeams).toEqual([{ id: 'td1', from: [3, 0], to: [3, 4] }]);
  });

  it('refuses along a wall, along a beam, on another drawn beam and outside the stand', () => {
    const v = draw(ROW, [3, 0], [3, 4]);
    const why = (a: Point, b: Point) => {
      const r = drawInnerBeam(v, a, b, FRONT);
      return 'error' in r ? r.error : null;
    };
    expect(feilTekst(why([0, 0], [3, 0]))).toBe('Takdrageren kan ikke gå langs en vegg');
    expect(feilTekst(why([1, 4], [3, 4]))).toBe('Det går allerede en takdrager her');
    expect(feilTekst(why([3, 1], [3, 2]))).toBe('Det går allerede en takdrager her');
    expect(feilTekst(why([3, 2], [7, 2]))).toBe('Takdrageren må stå innenfor standen');
    expect(why([1, 2], [5, 2])).toBeNull();
  });

  it('erasing a part splits the beam', () => {
    const v = eraseInnerBeams(draw(ROW, [3, 0], [3, 4]), [3, 1], [3, 2]);
    expect(v.innerBeams).toEqual([
      { id: 'td1', from: [3, 0], to: [3, 1] },
      { id: 'td2', from: [3, 2], to: [3, 4] },
    ]);
  });

  it('moves in whole metres while it fits', () => {
    const v = draw(ROW, [1, 2], [4, 2]);
    expect(moveInnerBeam(v, 'td1', 1, 1, FRONT).innerBeams).toEqual([{ id: 'td1', from: [2, 3], to: [5, 3] }]);
    // Onto the front beam, or out of the stand: refused
    expect(moveInnerBeam(v, 'td1', 2, 0, FRONT)).toBe(v);
    expect(moveInnerBeam(v, 'td1', 0, 3, FRONT)).toBe(v);
  });

  it('finds the beam under the pointer', () => {
    const v = draw(ROW, [1, 2], [4, 2]);
    expect(innerBeamAt(v, { x: 2.5, y: 2.1 })?.id).toBe('td1');
    expect(innerBeamAt(v, { x: 2.5, y: 2.5 })).toBeUndefined();
  });
});

describe('Shift + dra (Byggeregel T15)', () => {
  const ROW = { width: 6, depth: 4, type: 'row' as const };
  const base = { ...createVariant('A', ROW), innerBeams: [{ id: 'td1', from: [2, 0] as Point, to: [2, 4] as Point }] };
  it('moves across in 50 mm steps off the grid, and back onto it on a whole metre', () => {
    const v = shiftInnerBeam(base, 'td1', 0.37, []);
    expect(v.innerBeams?.[0]).toMatchObject({ from: [2.35, 0], to: [2.35, 4] });
    expect(offGrid(v.stand, v.innerBeams![0])).toBe(true);
    const back = shiftInnerBeam(v, 'td1', 0.65, []);
    expect(back.innerBeams?.[0]).toMatchObject({ from: [3, 0], to: [3, 4] });
    expect(offGrid(back.stand, back.innerBeams![0])).toBe(false);
  });
  it('never onto a wall or out of the stand', () => {
    expect(shiftInnerBeam(base, 'td1', -2, [])).toBe(base);
    expect(shiftInnerBeam(base, 'td1', 4.5, [])).toBe(base);
  });
});

describe('whole and half metres (Byggeregel T8)', () => {
  it('draws half-metre lengths and ends, at least a half metre', () => {
    expect(draw(ROW, [3, 0], [3, 2.5]).innerBeams).toEqual([{ id: 'td1', from: [3, 0], to: [3, 2.5] }]);
    expect(draw(ROW, [0.5, 2], [5.5, 2]).innerBeams?.[0]).toMatchObject({ from: [0.5, 2], to: [5.5, 2] });
    const r = drawInnerBeam(ROW, [3, 1], [3, 1.25], FRONT);
    expect('error' in r && feilTekst(r.error)).toBe('Takdrageren må være minst en halv meter');
  });
  it('refuses along a wall or beam also when the ends are on half metres', () => {
    const v = draw(ROW, [0.5, 2], [2.5, 2]);
    const why = (a: Point, b: Point) => {
      const r = drawInnerBeam(v, a, b, FRONT);
      return 'error' in r ? r.error : null;
    };
    expect(feilTekst(why([1.5, 0], [3.5, 0]))).toBe('Takdrageren kan ikke gå langs en vegg');
    expect(feilTekst(why([2, 2], [4, 2]))).toBe('Det går allerede en takdrager her');
    expect(why([2.5, 2], [4, 2])).toBeNull();
  });
  it('Tøm takes the part stroked, a half-metre rest stays', () => {
    const v = draw(ROW, [0, 2], [3.5, 2]);
    expect(eraseInnerBeams(v, [1, 2], [3, 2]).innerBeams).toEqual([
      { id: 'td1', from: [0, 2], to: [1, 2] },
      { id: 'td2', from: [3, 2], to: [3.5, 2] },
    ]);
  });
  it('Shift + dra moves along in half metres', () => {
    const v = draw(ROW, [1, 2], [3, 2]);
    expect(shiftInnerBeam(v, 'td1', 0, FRONT, 0.6).innerBeams?.[0]).toMatchObject({ from: [1.5, 2], to: [3.5, 2] });
    expect(moveInnerBeam(shiftInnerBeam(v, 'td1', 0, FRONT, 0.5), 'td1', 0, 1, FRONT).innerBeams?.[0]).toMatchObject({ from: [2.5, 2], to: [4.5, 2] });
  });
});

describe('end grips (Byggeregel T8)', () => {
  const v = draw(ROW, [1, 2], [3, 2]);
  it('moves an end along in whole or half metres, the other end still', () => {
    expect(stretchInnerBeam(v, 'td1', 'to', 1.5, FRONT)?.innerBeams?.[0]).toMatchObject({ from: [1, 2], to: [4.5, 2] });
    expect(stretchInnerBeam(v, 'td1', 'from', 0.5, FRONT)?.innerBeams?.[0]).toMatchObject({ from: [0.5, 2], to: [3, 2] });
    expect(stretchInnerBeam(v, 'td1', 'to', -1.5, FRONT)?.innerBeams?.[0]).toMatchObject({ from: [1, 2], to: [1.5, 2] });
  });
  it('never shorter than a half metre, past the stand or onto another beam', () => {
    expect(stretchInnerBeam(v, 'td1', 'to', -2, FRONT)).toBeNull();
    expect(stretchInnerBeam(v, 'td1', 'to', 3.5, FRONT)).toBeNull();
    const two = draw(v, [4, 2], [5, 2]);
    expect(stretchInnerBeam(two, 'td1', 'to', 1.5, FRONT)).toBeNull();
    expect(stretchInnerBeam(two, 'td1', 'to', 1, FRONT)?.innerBeams?.[0]).toMatchObject({ to: [4, 2] });
  });
});
