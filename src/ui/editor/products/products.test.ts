// Motor 3 (docs/kodekart.md): every pen's product says its dock tool, name, hint and grips in one place.
import { describe, expect, it } from 'vitest';
import { PRODUCTS, productGrips, productName, productTool } from '.';
import { gripWith } from '../plan/grips';

describe('motor 3: the product of each pen', () => {
  it('every pen kind has a product, drawn by its dock tool', () => {
    expect(Object.fromEntries(Object.entries(PRODUCTS).map(([k, p]) => [k, p.tool]))).toEqual({
      wall: 'wall',
      beam: 'wall',
      opening: 'wall',
      floor: 'floor',
      object: 'object',
      podium: 'podium',
      textile: 'fabric',
      textileDoor: 'fabric',
      motif: 'profile',
      shelf: 'fitting',
    });
    expect(productTool({ kind: 'textileDoor' })).toBe('fabric');
  });

  it('a wall pen with a lav vegg height says so in its head', () => {
    expect(productName({ kind: 'wall', ral: '9010', top: 1090 }, []).meta).toContain('lav vegg 1090');
  });

  it('the Gjerde pen is the wall pen with its product (V26): its own name and span', () => {
    expect(productName({ kind: 'wall', ral: '9010', product: 'fence' }, [])).toEqual({ name: 'Gjerde', meta: 'RAL 9010 · spenn opptil 2000 · 1090' });
    expect(productTool({ kind: 'wall', ral: '9010', product: 'fence' })).toBe('wall');
  });

  it('a pen shows the grips its product names, and Velg every grip but the move and door grips', () => {
    const door = { type: 'door', door: 'textile', id: 'td1' } as const;
    expect(productGrips({ kind: 'textileDoor' }, door)).toBe(true);
    expect(productGrips({ kind: 'opening', product: '6130' }, door)).toBe(false);
    expect(gripWith(door, 'brush', { kind: 'textileDoor' })).toBe(true);
    expect(gripWith(door, 'select', null)).toBe(false);
    expect(gripWith({ type: 'end', what: 'frame', id: 't1', end: 'to' }, 'brush', { kind: 'textile' })).toBe(true);
    expect(gripWith({ type: 'move', what: 'beam', id: 'b1' }, 'brush', { kind: 'wall', ral: '9010' })).toBe(false);
  });
});
