import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG } from '../../catalog/defaultCatalog';
import { calc } from '../../calc/calc';
import { textileFootprints } from '../../calc/beams/beamLift';
import { RULES } from '../../rules/rules';
import { neighbourNotes, whiteToNeighbour } from '../neighbour';
import type { Variant } from '../types';
import { createVariant } from '../variant';
import { placeTextileDoor, setTextileDoorHeight, textileDoorHeight } from './door';
import { setTextileSize } from './edit';
import { doorFaceOf, updateDoorFace } from './doorDecor';

const EXHIBITOR = { payer: 'utstiller', ral: '9010' } as const;
const base = createVariant('A', { width: 10, depth: 8, type: 'island' });
const door = (height?: number): Variant => {
  const wall: Variant = { ...base, textiles: [{ id: 'f1', from: [1, 2], to: [5, 2], ...(height ? { height } : {}) }] };
  const r = placeTextileDoor(wall, RULES, 'f1', [2.5, 2.1], 'metre');
  if ('error' in r) throw new Error(r.error.kode);
  return r.v;
};
const built = (v: Variant) => calc(v, RULES, DEFAULT_CATALOG, EXHIBITOR).production;

describe('Byggeregel X21: tekstildørens egen høyde (Bjørn 16.12.2026)', () => {
  it('takes the height of the wall it is put in, then keeps its own', () => {
    expect(door().textileDoors![0].height).toBeUndefined();
    const v = door(3.04);
    expect(v.textileDoors![0].height).toBe(3.04);
    // The walls lowered: the door stays as it is
    const low = { ...v, textiles: v.textiles.map((t) => ({ ...t, height: undefined })) };
    expect(built(low).doors[0].top).toBe(3040);
  });
  it('is raised alone, never under the standard set, at most the tallest textile', () => {
    const v = setTextileDoorHeight(door(), RULES, 'td1', 3.54);
    expect(textileDoorHeight(v.textileDoors![0], RULES)).toBe(3.54);
    expect(v.textiles.every((t) => t.height === undefined)).toBe(true);
    expect(setTextileDoorHeight(v, RULES, 'td1', 2).textileDoors![0].height).toBeUndefined();
    expect(setTextileDoorHeight(v, RULES, 'td1', 9).textileDoors![0].height).toBe(RULES.textile.maxHeight);
  });
  it('over the standard top is not the standard set, its header grows and hangs in wire by the foot plate rule (S9)', () => {
    // In line in a wall its jambs hold nothing sideways. The header (960) is a standard 1 m frame (X8, Bjørn 16.12.2026:
    // c/c − 40), so the foot plate rule puts a wire at each end, as two foot plates under a 1 m frame
    const P = built(setTextileDoorHeight(door(), RULES, 'td1', 3.04));
    const d = P.doors[0];
    expect(d.standard).toBe(false);
    expect(d.header.H).toBe(3040 - 2120);
    expect(d.held).toEqual({ from: false, to: false });
    expect(d.wireAt).toEqual([0, 960]);
    expect(P.textileWires.filter((w) => w.textileId === 'td1')).toHaveLength(2);
    expect(built(door()).doors[0].wireAt).toBeUndefined();
  });
  it('in a corner its jamb is a coupling and holds it: no wire (S9, Bjørn 16.12.2026)', () => {
    // A 1 × 1 lager, the door in its front between the two side walls: both jambs in a corner
    const lager: Variant = {
      ...base,
      textiles: [
        { id: 's1', from: [1, 3], to: [1, 2] },
        { id: 'fr', from: [1, 2], to: [2, 2] },
        { id: 's2', from: [2, 2], to: [2, 3] },
        { id: 'bk', from: [2, 3], to: [1, 3] },
      ],
    };
    const r = placeTextileDoor(lager, RULES, 'fr', [1.5, 2], 'metre');
    if ('error' in r) throw new Error(r.error.kode);
    const P = built(setTextileDoorHeight(r.v, RULES, 'td1', 3.04));
    expect(P.doors[0].held).toEqual({ from: true, to: true });
    expect(P.doors[0].wireAt).toBeUndefined();
    // A side wall raised beside it: held by the door's corner and the back corner, no foot plate and no wire
    const side = built(setTextileSize(r.v, RULES, 's1', { height: 3.04 }));
    expect(side.free.find((f) => f.textileId === 's1')).toMatchObject({ top: 3040, supports: [] });
    expect(side.textileWires).toEqual([]);
  });
  it('reaches up into the beams as a textile wall of its height (T19)', () => {
    const v = setTextileDoorHeight(door(), RULES, 'td1', 3.54);
    expect(textileFootprints(v, RULES).find((f) => f.id === 'td1')?.top).toBe(3.54);
  });
  it('near a neighbour over the standard top needs approval and turns white toward them (N1)', () => {
    const corner = createVariant('A', { width: 6, depth: 5, type: 'corner', cornerSide: 'right' });
    const wall: Variant = { ...corner, textiles: [{ id: 'f1', from: [1, 0.5], to: [5, 0.5], a: { motif: 'm1' }, b: { motif: 'm1' } }] };
    const r = placeTextileDoor(wall, RULES, 'f1', [2.5, 0.6], 'metre');
    if ('error' in r) throw new Error(r.error.kode);
    expect(neighbourNotes(r.v, RULES).some((n) => n.kind === 'textileDoor')).toBe(false);
    const tall = setTextileDoorHeight(r.v, RULES, 'td1', 3.04);
    const n = neighbourNotes(tall, RULES).find((x) => x.kind === 'textileDoor');
    expect(n).toMatchObject({ id: 'td1', neutral: false });
    const w = whiteToNeighbour(tall, RULES).v.textileDoors![0];
    expect(doorFaceOf(w, n!.face!, 'leaf')?.fill).toBe('white');
    expect(doorFaceOf(w, n!.face!, 'header')?.fill).toBe('white');
    // A lager door's side without textile (X20) is left without (Bjørn 16.12.2026)
    const bare = updateDoorFace(tall, 'td1', n!.face!, undefined, { fill: 'none' });
    expect(whiteToNeighbour(bare, RULES).v).toBe(bare);
  });
});
