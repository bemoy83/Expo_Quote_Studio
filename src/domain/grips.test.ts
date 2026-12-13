// The steps every grip shares (domain/grips.ts).
import { describe, expect, it } from 'vitest';
import { furthest, gridMoves, stepsOf, toward0, turnOf } from './grips';

describe('grips', () => {
  it('measures a turn round a middle clockwise in the plan, the short way round', () => {
    expect(turnOf([0, 0], [1, 0], [0, 1])).toBeCloseTo(90);
    expect(turnOf([0, 0], [1, 0], [0, -1])).toBeCloseTo(-90);
    expect(turnOf([0, 0], [-1, 0.01], [-1, -0.01])).toBeCloseTo(1.15, 1);
  });

  it('moves onto the grid of the step: from off it the nearest line first, back toward where it stands (Bjørn 13.12.2026)', () => {
    expect(gridMoves(0.25, -0.3, 1)).toEqual([-0.25, 0]);
    expect(gridMoves(0.25, 0.8, 1)).toEqual([0.75, 0]);
    expect(gridMoves(0.25, 2.1, 1)).toEqual([1.75, 0.75, 0]);
    // On the grid already: whole steps, as toward0
    expect(gridMoves(1, -2.2, 1)).toEqual([-2, -1, 0]);
    expect(gridMoves(0.5, 0.3, 0.25)).toEqual([0.25, 0]);
  });

  it('counts down toward 0 either way', () => {
    expect(toward0(3)).toEqual([3, 2, 1, 0]);
    expect(toward0(-2)).toEqual([-2, -1, 0]);
    expect(toward0(0)).toEqual([0]);
  });

  it('rounds a travel to whole steps', () => {
    expect(stepsOf(0.6, 0.25)).toBe(2);
    expect(stepsOf(-1.4, 1)).toBe(-1);
  });

  it('finds the furthest steps that work, the first way first', () => {
    // Only up to 2 the first way; the second way goes on
    const r = furthest(4, 3, (a, b) => (a <= 2 ? `${a},${b}` : null));
    expect(r).toEqual({ a: 2, b: 3, value: '2,3' });
    expect(furthest(2, 0, () => null)).toBeNull();
  });
});
