import { describe, expect, it } from 'vitest';
import { ownInFrame, RULES } from './rules';

describe('InFrame assumptions kept in the browser', () => {
  const def = RULES.textile.inFrame;
  it('keeps only what differs from the default', () => {
    expect(ownInFrame({ ...def })).toEqual({});
    expect(ownInFrame({ ...def, bleed: 14 })).toEqual({ bleed: 14 });
  });
  it('a value other than the default is a choice', () => {
    expect(ownInFrame({ ...def, stag: 1000 })).toEqual({ stag: 1000 });
  });
  it('a value that is not a finite number of 0 or more is left out, so the default holds', () => {
    expect(ownInFrame({ ...def, bleed: Number.NaN, stag: -1, air: Infinity })).toEqual({});
  });
  it('reads nothing from what is not an object', () => {
    expect(ownInFrame(null)).toEqual({});
  });
});
