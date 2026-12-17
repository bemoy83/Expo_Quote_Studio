// Byggeregel X23, hel duk over T (Bjørn 9.12.2026): a two-sided wall split by a T on a 194 has one fabric across both
// frames on the side away from the branch.
import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG } from '../../catalog/defaultCatalog';
import { createVariant } from '../../domain/variant';
import type { Variant } from '../../domain/types';
import { RULES } from '../../rules/rules';
import { calc } from '../calc';
import { textileRows } from './production';
import { quoteGroups } from '../quoteLines';

const run = (v: Variant) => calc(v, RULES, DEFAULT_CATALOG, { payer: 'utstiller', ral: '9010' });
const base = createVariant('A', { width: 6, depth: 5, type: 'island' });
// A wall along y = 2 from x = 1 to 5, split at x = 3 by a branch going back to y = 4 (face A of the wall looks there)
const tee: Variant = {
  ...base,
  textiles: [
    { id: 'l', from: [1, 2], to: [3, 2], posts: ['to'] },
    { id: 'r', from: [3, 2], to: [5, 2], posts: ['from'] },
    { id: 'b', from: [3, 2], to: [3, 4], posts: ['from'] },
  ],
};

describe('Byggeregel X23: hel duk over T', () => {
  it('the face away from the branch is one fabric over both frames and the 194; the branch side stays split', () => {
    const res = run(tee);
    const [l, r] = res.production.free;
    // Face B looks away from the branch (y < 2): T1B carries it, T2B is sewn into it
    const b = l.faces.find((x) => x.face === 'b')!;
    expect(b.whole).toMatchObject({ W: 4000 - 40, start: 0, with: ['T2B'] });
    expect(r.faces.find((x) => x.face === 'b')!.joined).toBe('T1B');
    // The frames are as before, each its own length
    expect(b.W).toBe(l.length);
    expect(l.faces.find((x) => x.face === 'a')!.whole).toBeUndefined();
    expect(r.faces.find((x) => x.face === 'a')!.joined).toBeUndefined();
    // One row to fit and print for it, the branch side's two as before
    const rows = textileRows(res.production).filter((x) => /^T[12]/.test(x.pos));
    expect(rows.map((x) => [x.pos, x.W])).toEqual([
      ['T1A', l.length],
      ['T1B', 3960],
      ['T2A', r.length],
    ]);
    expect(rows[1].where).toContain('hel over stolpe 194 med T2B');
  });
  it('on the quote under the frames it covers, as a side of its own, never a line alone (Bjørn 17.12.2026)', () => {
    const q = quoteGroups(run(tee).groups).flatMap((g) => g.lines);
    expect(q.every((l) => !l.artnr.startsWith('804'))).toBe(true);
    const frames = q.find((l) => l.quote?.whole)!;
    expect(frames.name).toMatch(/^Tekstilvegg /);
    expect(frames.quote!.whole).toEqual(['3960 × 2540 mm hel over T1B og T2B']);
  });

  it('not when the faces differ, nor at a cross', () => {
    const white: Variant = { ...tee, textiles: tee.textiles.map((t) => (t.id === 'r' ? { ...t, b: { fill: 'white' as const } } : t)) };
    expect(run(white).production.free.flatMap((f) => f.faces).some((x) => x.whole || x.joined)).toBe(false);
    const cross: Variant = { ...tee, textiles: [...tee.textiles, { id: 'c', from: [3, 2], to: [3, 0.5], posts: ['from'] }] };
    expect(run(cross).production.free.flatMap((f) => f.faces).some((x) => x.whole || x.joined)).toBe(false);
  });
});
