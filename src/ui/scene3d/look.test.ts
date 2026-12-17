import { describe, expect, it } from 'vitest';
import { applyLook, chosenLook, CONFLICT, SELECT } from './look';

describe('applyLook', () => {
  it('gives nothing for a plain part and a glow for a chosen one', () => {
    expect(applyLook('plain')).toEqual({});
    expect(chosenLook(false)).toEqual({});
    expect(chosenLook(true)).toEqual({ emissive: SELECT, emissiveIntensity: 0.35 });
  });
  it('makes chosen furniture glow more and a conflict red', () => {
    expect(applyLook('chosenSolid').emissiveIntensity).toBeGreaterThan(applyLook('chosen').emissiveIntensity!);
    expect(applyLook('conflict').emissive).toBe(CONFLICT);
  });
  it('hands out a copy, so a part cannot change the look of others', () => {
    const a = applyLook('chosen');
    a.emissiveIntensity = 9;
    expect(applyLook('chosen').emissiveIntensity).toBe(0.35);
  });
});
