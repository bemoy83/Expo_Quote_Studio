// Checks Byggeregel X9 with Fin and Fri (Bjørn 29.11.2026): «Fin» draws and drags a textile wall in standard lengths
// (c/c − 30 and c/c + 40), so the stock is reused without a cut; «Fri» any length, a cut.
import { describe, expect, it } from 'vitest';
import { production } from '../../calc/textile/production';
import { RULES } from '../../rules/rules';
import { paintWalls } from '../edit';
import { createVariant } from '../variant';
import type { Variant } from '../types';
import { drawTextile } from './brush';
import { stretchFreeTextile } from './free';
import { stretchFrame } from './inFrame';
import { onSteps, standardFrames } from './limits';
import { freeTextiles, wallTextiles } from './mounts';

/** An 8 × 6 island with one free inner wall of 1 m, (2, 2)–(3, 2). */
const lone = (): Variant => paintWalls(createVariant('A', { width: 8, depth: 6, type: 'island' }), [2, 2], [3, 2]);
const row = () => createVariant('A', { width: 6, depth: 4, type: 'row' });
const span = (v: Variant) => {
  const t = wallTextiles(v)[0];
  return [t.from, Math.round((t.from + t.width) * 1000) / 1000];
};
/** The frame on the wall as built, mm: the span less the side and air at each end at a post (X2). */
const frame = (v: Variant) => production(v, RULES, '').pieces[0].W;

describe('Byggeregel X9: the standard lengths Fin steps through', () => {
  it('c/c − 40 and c/c + 40 in 500 steps, from the shortest frame up; a free-standing stroke in 500 steps', () => {
    expect(standardFrames(RULES).slice(0, 6)).toEqual([0.46, 0.54, 0.96, 1.04, 1.46, 1.54]);
    expect(onSteps(1.03)).toBe(1);
    expect(onSteps(1.3)).toBe(1.5);
    expect(onSteps(0.1)).toBe(0.5);
  });
});

describe('Byggeregel X9: the textile pen with Fin', () => {
  it('free-standing: the stroke in 500 steps from where it started, built a standard length (X8)', () => {
    const r = drawTextile(row(), RULES, [1, 2], [2.03, 2], { x: 1, y: 2 }, 'standard');
    if (!('free' in r)) throw new Error('expected free');
    expect(freeTextiles(r.v)[0]).toMatchObject({ from: [1, 2], to: [2, 2] });
    const s = drawTextile(row(), RULES, [1, 2], [2.48, 2], { x: 1, y: 2 }, 'standard');
    if (!('free' in s)) throw new Error('expected free');
    expect(freeTextiles(s.v)[0]).toMatchObject({ to: [2.5, 2] });
    expect(production(s.v, RULES, '').free.map((f) => f.length)).toEqual([1460]);
  });

  it('on a wall that starts on 250: the ends on the stand\'s 500 grid the pen shows, a step in from the wall\'s end', () => {
    // An inner wall (2.25, 2)–(5.25, 2): the frame lies where the dots are, not 250 off them (Bjørn 29.11.2026)
    const v = paintWalls(createVariant('A', { width: 8, depth: 6, type: 'island' }), [2.25, 2], [5.25, 2]);
    const r = drawTextile(v, RULES, [3, 2], [4.5, 2], { x: 3.1, y: 2.1 }, 'standard');
    if (!('mounted' in r)) throw new Error('expected mounted');
    const t = wallTextiles(r.v)[0];
    const w = r.v.walls.find((x) => x.id === t.wallId)!;
    const at = (u: number) => Math.round((w.from[0] + Math.sign(w.to[0] - w.from[0]) * u) * 1000) / 1000;
    expect([at(t.from), at(t.from + t.width)].sort()).toEqual([3, 4.5]);
    const e = drawTextile(v, RULES, [2.25, 2], [4.5, 2], { x: 2.3, y: 2.1 }, 'standard');
    if (!('mounted' in e)) throw new Error('expected mounted');
    const te = wallTextiles(e.v)[0];
    expect([at(te.from), at(te.from + te.width)].sort()).toEqual([2.5, 4.5]);
  });

  it('with Fri as drawn, a cut', () => {
    const r = drawTextile(row(), RULES, [1, 2], [2.03, 2], { x: 1, y: 2 }, 'free');
    if (!('free' in r)) throw new Error('expected free');
    expect(freeTextiles(r.v)[0]).toMatchObject({ to: [2.03, 2] });
  });

  it('on a wall: ends on the 500 grid from the wall start, so inside a span the frame is c/c − 30', () => {
    const r = drawTextile(row(), RULES, [1, 0], [2.6, 0], { x: 1.1, y: 0.1 }, 'standard');
    if (!('mounted' in r)) throw new Error('expected mounted');
    expect(span(r.v)).toEqual([1, 2.5]);
    expect(frame(r.v)).toBe(1460);
    const s = drawTextile(row(), RULES, [1.2, 0], [2.3, 0], { x: 1.2, y: 0.1 }, 'standard');
    if (!('mounted' in s)) throw new Error('expected mounted');
    expect(span(s.v)).toEqual([1, 2.5]);
    // Never shorter than one step: half a span, 470, an end in the middle of it; under a metre one 520 holds it (X19)
    const h = drawTextile(row(), RULES, [1.1, 0], [1.3, 0], { x: 1.1, y: 0.1 }, 'standard');
    if (!('mounted' in h)) throw new Error('expected mounted');
    expect(span(h.v)).toEqual([1, 1.5]);
    expect(frame(h.v)).toBe(460);
  });

  it('where the span drawn cannot stand, the end drawn to comes back until it can, so a drag always shows something', () => {
    // 0.5–1.5 is 970 over one post, which needs two (X19); back one step it is 470 over the post at 1
    const r = drawTextile(row(), RULES, [0.5, 0], [1.3, 0], { x: 0.6, y: 0.1 }, 'standard');
    if (!('mounted' in r)) throw new Error('expected mounted');
    expect(span(r.v)).toEqual([0.5, 1]);
    // Drawn toward the wall's start it is the low end that comes back
    const l = drawTextile(row(), RULES, [1.5, 0], [0.7, 0], { x: 1.4, y: 0.1 }, 'standard');
    if (!('mounted' in l)) throw new Error('expected mounted');
    expect(span(l.v)).toEqual([1, 1.5]);
  });

  it('past a free wall end: the standard length nearest, c/c − 40 or gross c/c + 40 (X19)', () => {
    const r = drawTextile(lone(), RULES, [2, 2], [4, 2], { x: 2.5, y: 2.2 }, 'standard');
    if (!('mounted' in r)) throw new Error('expected mounted');
    expect(frame(r.v)).toBe(1960);
    const g = drawTextile(lone(), RULES, [2, 2], [3.06, 2], { x: 2.5, y: 2.2 }, 'standard');
    if (!('mounted' in g)) throw new Error('expected mounted');
    expect(frame(g.v)).toBe(1040);
  });
});

describe('Byggeregel X9: a textile wall end dragged with Fin', () => {
  it('free-standing: in 500 steps, as the pen draws', () => {
    const r = drawTextile(row(), RULES, [1, 2], [1.97, 2], { x: 1, y: 2 }, 'free');
    if (!('free' in r)) throw new Error('expected free');
    const s = stretchFreeTextile(r.v, RULES, r.free.id, 'to', 0.45, 'standard');
    if ('error' in s) throw new Error(s.error.kode);
    expect(freeTextiles(s.v)[0].to).toEqual([2.5, 2]);
  });

  it('on a wall past its free end: a standard length', () => {
    const r = drawTextile(lone(), RULES, [2, 2], [3, 2], { x: 2.5, y: 2.2 }, 'metre');
    if (!('mounted' in r)) throw new Error('expected mounted');
    const s = stretchFrame(r.v, RULES, r.mounted.id, 'to', 0.6, 'standard');
    if ('error' in s) throw new Error(s.error.kode);
    expect(frame(s.v)).toBe(1540);
  });
});
