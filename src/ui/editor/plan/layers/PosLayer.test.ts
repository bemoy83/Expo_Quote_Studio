// Position chips never cover each other (docs/arbeidstegning.md, Posisjonsnummer: a plate swap and a decal on the same wall).
import { describe, expect, it } from 'vitest';
import { planScale } from '../planScale';
import { apart, lanes } from './PosLayer';

const sc = planScale(100, { doc: true }); // 1 px = 1 cm
const chip = (label: string, at: [number, number], along?: [number, number]) => ({ label, at, layer: 'walls' as const, along });

describe('apart', () => {
  it('leaves chips that do not touch where they are', () => {
    const cs = [chip('1', [0, 0], [1, 0]), chip('2', [1, 0], [1, 0])];
    expect(apart(cs, sc).map((c) => c.at)).toEqual([
      [0, 0],
      [1, 0],
    ]);
  });

  it('slides a chip that would cover another along its wall, keeping its distance from it', () => {
    const [a, b] = apart([chip('1', [2, 0.2], [1, 0]), chip('2', [2.05, 0.2], [1, 0])], sc);
    expect(a.at).toEqual([2, 0.2]);
    expect(b.at[1]).toBeCloseTo(0.2);
    expect(Math.abs(b.at[0] - a.at[0])).toBeGreaterThanOrEqual(0.13);
  });

  it('on a wall across the plan it slides up or down', () => {
    const [, b] = apart([chip('1', [0.2, 1], [0, 1]), chip('2', [0.2, 1], [0, 1])], sc);
    expect(b.at[0]).toBeCloseTo(0.2);
    expect(Math.abs(b.at[1] - 1)).toBeGreaterThanOrEqual(0.13);
  });

  it('three on one spot take free places on both sides', () => {
    const out = apart([chip('1', [0, 0], [1, 0]), chip('2', [0, 0], [1, 0]), chip('3', [0, 0], [1, 0])], sc);
    const xs = out.map((c) => Math.round(c.at[0] * 100));
    expect(new Set(xs).size).toBe(3);
  });
});

// One row per wall face (docs/arbeidstegning.md, Posisjonsnummer: plate swap 3, decal 5 and shelves 6 on one felt stood as a slanted stair)
describe('lanes', () => {
  // A wall across the plan at x = 0, its face looking right (+x), running downwards
  const face = (label: string, y: number, off: number) => ({
    label,
    at: [off, y] as [number, number],
    layer: 'walls' as const,
    along: [0, 1] as [number, number],
    lane: { key: 'w|1', base: [0, y] as [number, number], n: [1, 0] as [number, number], off },
  });

  it('puts every chip on a face at the farthest distance any of them wants', () => {
    const out = lanes([face('3', 1.5, 0.1), face('4', 2.5, 0.12), face('6', 0.5, 0.35)], sc);
    expect(out.map((c) => c.at[0])).toEqual([0.35, 0.35, 0.35]);
    expect(out.map((c) => c.at[1])).toEqual([1.5, 2.5, 0.5]);
  });

  it('stacks chips on one felt side by side in number order, centred on the felt', () => {
    const out = lanes([face('6', 1.5, 0.35), face('5', 1.5, 0.15), face('3', 1.5, 0.1)], sc);
    const y = Object.fromEntries(out.map((c) => [c.label, c.at[1]]));
    expect(y['3']).toBeLessThan(y['5']);
    expect(y['5']).toBeLessThan(y['6']);
    expect((y['3'] + y['6']) / 2).toBeCloseTo(1.5);
    expect(y['5'] - y['3']).toBeGreaterThanOrEqual(0.13);
    expect(new Set(out.map((c) => c.at[0]))).toEqual(new Set([0.35]));
  });

  it('reads left to right or downwards whichever way the wall was drawn', () => {
    const up = (c: ReturnType<typeof face>) => ({ ...c, along: [0, -1] as [number, number] });
    const out = lanes([up(face('2', 1, 0.1)), up(face('1', 1, 0.1))], sc);
    const y = Object.fromEntries(out.map((c) => [c.label, c.at[1]]));
    expect(y['1']).toBeLessThan(y['2']);
  });

  it('leaves chips on other faces and chips with no face alone', () => {
    const other = { ...face('7', 1.5, 0.1), lane: { ...face('7', 1.5, 0.1).lane, key: 'w|-1' } };
    const free = { label: '8', at: [3, 3] as [number, number], layer: 'objects' as const };
    const out = lanes([face('3', 1.5, 0.3), other, free], sc);
    expect(out[1].at).toEqual([0.1, 1.5]);
    expect(out[2].at).toEqual([3, 3]);
  });
});
