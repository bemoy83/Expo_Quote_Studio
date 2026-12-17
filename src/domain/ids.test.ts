import { describe, expect, expectTypeOf, it } from 'vitest';
import { nextId, type ObjectId, type TextileId, type WallId } from './ids';
import { stretchWall } from './wallEnds';
import { removeTextile } from './textile/edit';
import { moveObject } from './objects';
import type { Textile, Wall } from './types';

describe('ids', () => {
  it('nextId takes the first free number with the prefix', () => {
    expect(nextId(['w1', 'w2', 'w4'], 'w')).toBe('w3');
    expect(nextId([], 't')).toBe('t1');
  });

  it('an id of one kind is not taken where another kind is wanted', () => {
    expectTypeOf<WallId>().not.toExtend<TextileId>();
    expectTypeOf<TextileId>().not.toExtend<WallId>();
    expectTypeOf<ObjectId>().not.toExtend<WallId>();
    // The functions that change one thing by id ask for that kind
    expectTypeOf(stretchWall).parameter(1).toEqualTypeOf<WallId>();
    expectTypeOf(removeTextile).parameter(1).toEqualTypeOf<TextileId>();
    expectTypeOf(moveObject).parameter(2).toEqualTypeOf<ObjectId>();
    const w = { id: 'w1' } as Wall;
    const t = { id: 't1' } as Textile;
    expectTypeOf(w.id).toEqualTypeOf<WallId>();
    // @ts-expect-error a wall's id is not a textile's
    const wrong: TextileId = w.id;
    // @ts-expect-error a textile's id is not a wall's
    const never = () => stretchWall({} as never, t.id, 'to', 1);
    expect(wrong).toBe('w1');
    expect(typeof never).toBe('function');
  });

  it('a plain string, as in the file and in map keys, is still taken as an id', () => {
    expectTypeOf<string>().toExtend<WallId>();
    expectTypeOf<WallId>().toExtend<string>();
  });
});
