import { describe, expect, it } from 'vitest';
import { discountKr, discountName } from './discount';

describe('discount on the stand', () => {
  it('a share or an amount, in whole kroner, never more than the sum', () => {
    expect(discountKr({ kind: 'pct', value: 10 }, 10990)).toBe(1099);
    expect(discountKr({ kind: 'pct', value: 12.5 }, 1000)).toBe(125);
    expect(discountKr({ kind: 'kr', value: 500 }, 10990)).toBe(500);
    expect(discountKr({ kind: 'kr', value: 20000 }, 10990)).toBe(10990);
    expect(discountKr({ kind: 'pct', value: 150 }, 1000)).toBe(1000);
  });
  it('none, zero or a negative value gives no discount', () => {
    expect(discountKr(undefined, 1000)).toBe(0);
    expect(discountKr({ kind: 'kr', value: 0 }, 1000)).toBe(0);
    expect(discountKr({ kind: 'pct', value: -5 }, 1000)).toBe(0);
  });
  it('names the share on the quote', () => {
    expect(discountName({ kind: 'pct', value: 7.5 })).toBe('Rabatt 7,5 %');
    expect(discountName({ kind: 'kr', value: 500 })).toBe('Rabatt');
  });
});
