import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG } from '../../catalog/defaultCatalog';
import { calc } from '../../calc/calc';
import { RULES } from '../../rules/rules';
import type { Variant } from '../types';
import { createVariant } from '../variant';
import { placeTextileDoor, textileDoors } from './door';
import { doorFaceAt, doorFaceOf, updateDoorFace, wholeDoorFace } from './doorDecor';

const EXHIBITOR = { payer: 'utstiller', ral: '9010' } as const;
const base = createVariant('A', { width: 10, depth: 8, type: 'island' });
const wall: Variant = { ...base, textiles: [{ id: 'f1', from: [1, 2], to: [5, 2], a: { motif: 'm1' } }] };
const door = (): Variant => {
  const r = placeTextileDoor(wall, RULES, 'f1', [2.5, 2.1], 'metre');
  if ('error' in r) throw new Error(r.error.kode);
  return r.v;
};
const faces = (v: Variant) => calc(v, RULES, DEFAULT_CATALOG, EXHIBITOR).production.doors[0].faces.map((f) => [f.pos, f.fill, f.motif]);

describe('Byggeregel X21: duk på tekstildøren, hele døren eller én flate', () => {
  it('takes the wall’s sides when set, leaf and header alike', () => {
    const v = door();
    const d = v.textileDoors![0];
    expect(d.a).toEqual({ motif: 'm1' });
    expect(d.header).toBeUndefined();
    expect(wholeDoorFace(d, 'a')).toEqual({ motif: 'm1' });
  });
  it('gives the whole door a motif on one side, the other side unchanged', () => {
    const v = updateDoorFace(door(), 'td1', 'b', undefined, { motif: 'm2' });
    expect(faces(v)).toEqual([
      ['TD1dA', 'print', 'm1'],
      ['TD1oA', 'print', 'm1'],
      ['TD1dB', 'print', 'm2'],
      ['TD1oB', 'print', 'm2'],
    ]);
  });
  it('gives the header its own textile, and the whole door again makes them alike', () => {
    const own = updateDoorFace(door(), 'td1', 'a', 'header', { fill: 'white' });
    const d = own.textileDoors![0];
    expect(d.header).toEqual({ a: { fill: 'white', motif: 'm1' } });
    expect(doorFaceOf(d, 'a', 'leaf')).toEqual({ motif: 'm1' });
    expect(wholeDoorFace(d, 'a')).toBe('mixed');
    expect(faces(own).slice(0, 2)).toEqual([
      ['TD1dA', 'print', 'm1'],
      ['TD1oA', 'white', null],
    ]);
    const again = updateDoorFace(own, 'td1', 'a', undefined, { motif: 'm3' });
    expect(again.textileDoors![0].header).toBeUndefined();
    expect(again.textileDoors![0].a).toEqual({ motif: 'm3' });
  });
  it('changes the leaf alone and keeps the header as it was', () => {
    const v = updateDoorFace(door(), 'td1', 'a', 'leaf', { motif: 'm2' });
    const d = v.textileDoors![0];
    expect(d.a).toEqual({ motif: 'm2' });
    expect(d.header).toEqual({ a: { motif: 'm1' } });
    // Made alike again by hand: the header's own is dropped
    const same = updateDoorFace(v, 'td1', 'a', 'header', { motif: 'm2' });
    expect(same.textileDoors![0].header).toBeUndefined();
  });
  it('reads the side of a click in the plan: A left of from → to', () => {
    const [d] = textileDoors(door());
    expect(d.dir).toEqual([1, 0]);
    expect(doorFaceAt(d, { x: 2.5, y: 2.1 })).toBe('a');
    expect(doorFaceAt(d, { x: 2.5, y: 1.9 })).toBe('b');
  });
});
