// Velg on a wall with a textile wall on its face: the wall's own band picks the wall, outside it the textile.
import { describe, expect, it } from 'vitest';
import type { Variant } from '../../../../domain/types';
import { builtModules } from '../../../../domain/walls';
import { parse } from '../../../../persistence/file';
import { planScale } from '../planScale';
import { planHits } from './hits';
import { startSelect } from './select';
import type { PointerCtx } from './types';
import { roomAt } from '../../../../domain/areas';
import { closeRooms } from '../../../../domain/rooms';
import { placeTextileDoor } from '../../../../domain/textile/door';
import { createVariant } from '../../../../domain/variant';
import { RULES } from '../../../../rules/rules';
import type { PlanSelection } from '../selection';
import { settle } from '../../edits';
import { deleteSelection } from '../selected';

const TEXTS = import.meta.glob<string>('../../../../test/fixtures/*.json', { query: '?raw', import: 'default', eager: true });
const sketch = (name: string): Variant => {
  const f = Object.keys(TEXTS).find((k) => k.includes(name))!;
  const r = parse(TEXTS[f]);
  if (!r.ok) throw new Error(r.error.kode);
  return r.sketch.variants[0];
};
const picked = (v: Variant, x: number, y: number) => {
  // 100 px per metre: the wall's band is 5 px (5 cm) either side of its line
  const hits = planHits(v, builtModules(v), {}, () => planScale(100, {}));
  const d = startSelect({ v, selection: {}, hits } as unknown as PointerCtx, { x, y });
  return 'select' in d ? d.select : null;
};

describe('Velg on a wall with a textile wall', () => {
  // 08-tekstil: the back wall carries textile t1 from 1 to 5 m on its front face
  it('the middle of the wall picks the wall', () => {
    expect(picked(sketch('08-tekstil'), 3, 0.03)).toMatchObject({ wallId: 'side-back' });
    expect(picked(sketch('08-tekstil'), 3, 0.03)?.textileId).toBeUndefined();
  });
  it('outside the wall on the textile face picks the textile', () => {
    expect(picked(sketch('08-tekstil'), 3, 0.1)).toMatchObject({ wallId: 'side-back', textileId: 't1' });
  });
  it('behind the wall, away from the textile face, picks the wall', () => {
    expect(picked(sketch('08-tekstil'), 3, -0.1)?.textileId).toBeUndefined();
    expect(picked(sketch('08-tekstil'), 3, -0.1)).toMatchObject({ wallId: 'side-back' });
  });
});

describe('Velg tells what a press selects (the plan marks it before the click)', () => {
  it('a drawn takdrager', () => {
    expect(picked(sketch('04-oy-takdrager'), 4, 3)).toEqual({ beamId: 'td1' });
  });
  it('«Fin» on (one switch for all): a takdrager drag goes in 50 mm steps (T15)', () => {
    const v = sketch('04-oy-takdrager');
    const hits = planHits(v, builtModules(v), {}, () => planScale(100, {}));
    const press = (fine: boolean) => startSelect({ v, selection: { beamId: 'td1' }, hits, fine } as unknown as PointerCtx, { x: 4, y: 3 });
    expect(press(true)).toMatchObject({ kind: 'beam', fine: true, select: { beamId: 'td1' } });
    expect(press(false)).toMatchObject({ kind: 'beam', fine: false, select: { beamId: 'td1' } });
  });
  it('engangsteppe laid by Fyll is chosen as a whole', () => {
    expect(picked(sketch('07-engangsteppe'), 1, 1)).toEqual({ fill: 'f1' });
  });
});

describe('Velg on the side of a chosen room (R8)', () => {
  // Bjørn 16.12.2026: frames on both stand walls, then a bakrom drawn over them in the corner; the pieces left inside
  // the room are picked by a click and deleted, while a drag on the side still takes the room's side grip
  const bakrom = () => {
    const corner = createVariant('A', { width: 4, depth: 3, type: 'corner', cornerSide: 'right' });
    let v: Variant = settle(
      {
        ...corner,
        textiles: [
          { id: 't1', from: [0.04, 0.04], to: [3.985, 0.04] },
          { id: 't2', from: [0.04, 0.04], to: [0.04, 2.985] },
        ],
      },
      () => 1,
    );
    v = settle({ ...v, textiles: [...v.textiles, { id: 's', from: [0, 1], to: [1, 1] }, { id: 'd', from: [1, 1], to: [1, 0] }] }, () => 1);
    const r = placeTextileDoor(v, RULES, 'd', [1, 0.5], 'metre', [1.5, 0.5]);
    if ('error' in r) throw new Error(r.error.kode);
    const after = settle(r.v, () => 1);
    return settle(closeRooms(v, after)?.v ?? after, () => 1);
  };
  const press = (v: Variant, x: number, y: number) => {
    const selection = { roomId: roomAt(v, 0.5, 0.5)!.room.id };
    const hits = planHits(v, builtModules(v), selection, () => planScale(100, {}));
    return startSelect({ v, selection, hits } as unknown as PointerCtx, { x, y });
  };
  it('a click on a frame inside the room picks it, and Delete takes it away for good', () => {
    const v = bakrom();
    const d = press(v, 0.5, 0.1);
    expect(d).toMatchObject({ kind: 'grip', on: { type: 'room' }, select: { wallId: 'side-back', textileId: 't1' } });
    const gone = deleteSelection(v, (d as { select: PlanSelection }).select)!;
    const after = settle(gone.edit(v), () => 1);
    expect(after.textiles.some((t) => t.id === 't1')).toBe(false);
    expect(roomAt(after, 0.5, 0.5)).toBeDefined();
    expect(press(v, 0.1, 0.5)).toMatchObject({ select: { wallId: 'side-left', textileId: 't2' } });
  });
  it('a click on the side the room drew itself picks that textile wall', () => {
    expect(press(bakrom(), 0.5, 0.95)).toMatchObject({ kind: 'grip', select: { textileId: 's' } });
  });
});
