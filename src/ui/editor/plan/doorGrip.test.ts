import { openingsOf } from '../../../domain/doorList';
import { describe, expect, it } from 'vitest';
import { DOOR } from '../../../catalog/defaultCatalog';
import { removeOpening, setOpening } from '../../../domain/doors';
import { paintWalls } from '../../../domain/edit';
import { moduleKey, moduleStart } from '../../../domain/grid';
import { createVariant } from '../../../domain/variant';
import { dragGrip, gripsOf, gripWith } from './grips';

/** A 4 m inner wall across a 6 × 4 stand with a door in its second module, x 2–3. */
function sketch() {
  const v = setOpening(paintWalls(createVariant('A', { width: 6, depth: 4, type: 'row' }), [1, 2], [5, 2]), moduleKey([2, 2], [3, 2]), DOOR);
  return { v, id: openingsOf(v)[0].id };
}

describe('the grip of a chosen door (Byggeregel D8)', () => {
  it('stands in the middle of the door with the door pen; in Velg the door itself is dragged (Bjørn 6.12.2026)', () => {
    const { v, id } = sketch();
    const [g] = gripsOf(v, { openingId: id });
    expect(g.on).toEqual({ type: 'door', door: 'flex', id });
    expect(g.at).toEqual([2.5, 2]);
    expect(gripWith(g.on, 'select', null)).toBe(false);
    expect(gripWith(g.on, 'brush', { kind: 'opening', product: DOOR } as never)).toBe(true);
  });

  it('moves the door in whole metres, 250 with Fin, and says how far', () => {
    const { v, id } = sketch();
    const start: [number, number] = [2.5, 2];
    const whole = dragGrip(v, { type: 'door', door: 'flex', id }, start, [3.4, 2], false)!;
    if (!('v' in whole)) throw new Error(whole.error);
    const ww = whole.v.walls.find((x) => x.id === openingsOf(whole.v)[0].wallId)!;
    expect(moduleStart(ww, openingsOf(whole.v)[0].module)).toBe(2);
    expect(ww.breaks).toBeUndefined();
    const fine = dragGrip(v, { type: 'door', door: 'flex', id }, start, [2.8, 2], true)!;
    if (!('v' in fine)) throw new Error(fine.error);
    const w = fine.v.walls.find((x) => x.id === openingsOf(fine.v)[0].wallId)!;
    expect(moduleStart(w, openingsOf(fine.v)[0].module)).toBe(1.25);
    expect(w.breaks).toEqual([1.25]);
    expect(fine.pill.text).toMatch(/^flyttet 250$/);
  });

  it('goes to another wall, keeping its id', () => {
    const { v: v0, id } = sketch();
    const v = paintWalls(v0, [1, 3], [5, 3]);
    const r = dragGrip(v, { type: 'door', door: 'flex', id }, [2.5, 2], [3.5, 3.05], false)!;
    if (!('v' in r)) throw new Error(r.error);
    const o = openingsOf(r.v).find((x) => x.id === id)!;
    const w = r.v.walls.find((x) => x.id === o.wallId)!;
    expect(w.from[1]).toBe(3);
    expect(r.select).toEqual({ openingId: id });
  });

  it('past the wall end it stands on its own module, as the pen puts it; off the stand it stops at the last place', () => {
    const { v, id } = sketch();
    const r = dragGrip(v, { type: 'door', door: 'flex', id }, [2.5, 2], [20, 2], false)!;
    if (!('v' in r)) throw new Error(r.error);
    const o = openingsOf(r.v).find((x) => x.id === id)!;
    expect(r.v.walls.find((x) => x.id === o.wallId)).toMatchObject({ from: [5, 2], to: [6, 2] });
    // Moved again: it stood between the wall and the stand's side wall, so that gap closes (Bjørn 6.12.2026, as Delete)
    const back = dragGrip(r.v, { type: 'door', door: 'flex', id }, [5.5, 2], [5.5, 3], false)!;
    if (!('v' in back)) throw new Error(back.error);
    expect(back.v.walls.filter((w) => !w.id.startsWith('side')).map((w) => [w.from, w.to])).toEqual([
      [
        [1, 2],
        [5, 2],
      ],
      [
        [5, 2],
        [6, 2],
      ],
      [
        [5, 3],
        [6, 3],
      ],
    ]);
    // Free at one end, its own section goes with it: no wall left behind
    expect(removeOpening(back.v, id).walls.filter((w) => !w.id.startsWith('side'))).toHaveLength(2);
  });
});
