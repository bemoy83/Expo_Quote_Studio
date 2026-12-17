import { expect, it } from 'vitest';
import { labelRect } from './outline';

it('a label gets the largest rectangle of the room', () => {
  expect(
    labelRect([
      [0, 0],
      [4, 0],
      [4, 1],
      [3, 1],
      [3, 3],
      [0, 3],
    ]),
  ).toEqual({ x: 0, y: 0, w: 3, d: 3 });
});

it('on a tie the label gets the squarer rectangle', () => {
  // 4 × 1 along the back and 2 × 2 in the corner are both 4 m²
  expect(
    labelRect([
      [0, 0],
      [4, 0],
      [4, 1],
      [2, 1],
      [2, 2],
      [0, 2],
    ]),
  ).toEqual({ x: 0, y: 0, w: 2, d: 2 });
});
