// The grunnlag store (ui/grunnlag.ts) and the calc cache kept per grunnlag (ui/calcCache.ts).
import { RULES } from '../rules/rules';
import { afterEach, describe, expect, it } from 'vitest';
import { EXAMPLE_BASIS } from '../cost/basis';
import { basisFields, withValues } from '../cost/fields';
import { example } from '../test/examples';
import { calcOf } from './calcCache';
import { DEFAULT_IN_FRAME, current, setCostBasis, setInFrame, subscribe } from './grunnlag';

const RAISED = (() => {
  const f = basisFields(EXAMPLE_BASIS, RULES).find((x) => x.path === 'parametere.labour.baseRate')!;
  const r = withValues(EXAMPLE_BASIS, [{ field: f, value: f.value * 1.2 }], { version: 'test', date: EXAMPLE_BASIS.date });
  if (!r.ok) throw new Error(r.error);
  return r.basis;
})();

afterEach(() => {
  setCostBasis(null);
  setInFrame(DEFAULT_IN_FRAME);
});

describe('grunnlag store', () => {
  it('a new kostgrunnlag tells the subscribers and gives a new grunnlag; the old one is not changed', () => {
    const before = current();
    let told = 0;
    const stop = subscribe(() => told++);
    setCostBasis(RAISED);
    stop();
    expect(told).toBe(1);
    expect(current().grunnlag).not.toBe(before.grunnlag);
    expect(current().grunnlag.code).not.toBe(before.grunnlag.code);
    expect(current().costBasis).toBe(RAISED);
    expect(before.costBasis).toBe(EXAMPLE_BASIS);
    // What does not depend on the kostgrunnlag is kept
    expect(current().idx).toBe(before.idx);
  });

  it('the calc cache gives a new answer after a change, and the old one when back', () => {
    const v = example('E2').v();
    const terms = example('E2').terms;
    const old = calcOf(v, terms);
    expect(calcOf(v, terms)).toBe(old);
    setCostBasis(RAISED);
    const raised = calcOf(v, terms);
    expect(raised).not.toBe(old);
    expect(raised.margin.cost).toBeGreaterThan(old.margin.cost);
    setInFrame({ ...DEFAULT_IN_FRAME, wallH: 2300 });
    expect(calcOf(v, terms)).not.toBe(raised);
  });

  it('the production assumptions reach the rules of the grunnlag', () => {
    setInFrame({ ...DEFAULT_IN_FRAME, bleed: 14 });
    expect(current().rules.textile.inFrame.bleed).toBe(14);
    expect(current().grunnlag.rules).toBe(current().rules);
  });
});
