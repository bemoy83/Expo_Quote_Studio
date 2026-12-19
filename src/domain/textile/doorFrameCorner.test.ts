// Byggeregel X21, X23 (Bjørn 8.12.2026, 9.12.2026): a textile wall drawn off a frame on a stand wall. A door in the
// corner wins: it stands its own 194 against the wall where the frame ended, and the frame on the wall ends at the
// 194's face, as does the textile wall in line with the door. The pen never turns the wall back on itself and never lays
// a door along the frame; a door to the middle of a frame on the wall splits it there, as a wall does (13.12.2026).
import { describe, expect, it } from 'vitest';
import { RULES } from '../../rules/rules';
import { createVariant } from '../variant';
import { drawTextile } from './brush';
import { placeTextileDoor, textileDoorEnd, textileDoorFloor, textileDoors } from './door';
import { roomAreas } from '../areas';
import { builtEnds, nodeEnds } from './mounts';
import { calc } from '../../calc/calc';
import { alongRun } from '../../calc/textile/free';
import { settle } from '../../ui/editor/edits';
import type { FreeTextile, Variant } from '../types';
import { STANDARD } from '../../calc/grunnlag';

/** 4 × 3 corner stand: a frame on the left stand wall from the front to `frameTo` m, and a textile wall `arm` m to the
 *  right from 1 m. */
function lShape(arm: number, frameTo = 1): Variant {
  const v = createVariant('A', { width: 4, depth: 3, type: 'corner' });
  const r1 = drawTextile(v, RULES, [0, 3], [0, frameTo], { x: 0.05, y: 3 }, 'metre');
  if ('error' in r1) throw new Error(r1.error.kode);
  const r2 = drawTextile(r1.v, RULES, [0, 1], [arm, 1], { x: 0, y: 1 }, 'metre');
  if ('error' in r2) throw new Error(r2.error.kode);
  return r2.v;
}

/** The frame on a wall `id` as the calc builds it: its length, and how far in from its stored ends it stands, mm. */
const piece = (v: Variant, id: string) => calc(v, STANDARD, { payer: 'utstiller', ral: '9010' }).production.pieces.find((p) => p.textileId === id)!;

describe('a textile door in the corner of a frame on a stand wall', () => {
  it('takes a 1 m arm whole: a 194 against the wall shared with the frame on it, which ends at its face', () => {
    const r = placeTextileDoor(lShape(1), RULES, 'ft1', [0.5, 1]);
    if ('error' in r) throw new Error(r.error.kode);
    expect(r.v.textileDoors!.map((d) => [d.from, d.to])).toEqual([
      [
        [0, 1],
        [1, 1],
      ],
    ]);
    expect(r.v.textiles.map((t) => t.id)).toEqual(['t1']);
    const s = settle(r.v, () => 0);
    const [d] = textileDoors(s);
    expect(d.posts).toEqual([[0.04, 1]]);
    expect(d.own).toEqual([[1.04, 1]]);
    // Stored as drawn; built from the 194's face (1020) to 20 mm in from the front (2980)
    expect(piece(s, 't1')).toMatchObject({ W: 1960, trim: { from: 5, to: 0 } });
  });
  it('goes into the corner of a longer arm: the rest of the arm stays, built on from the door (Bjørn 9.12.2026)', () => {
    const r = placeTextileDoor(lShape(3), RULES, 'ft1', [0.5, 1]);
    if ('error' in r) throw new Error(r.error.kode);
    const s = settle(r.v, () => 0);
    expect(s.textiles.map((t) => [t.id, t.from, t.to])).toEqual([
      ['t1', [0.04, 1.015], [0.04, 2.985]],
      ['ft1', [1, 1], [3, 1]],
    ]);
    const [d] = textileDoors(s);
    expect(d.posts).toEqual([[0.04, 1]]);
    expect(d.own).toEqual([]);
    expect(piece(s, 't1')).toMatchObject({ W: 1960 });
    expect(d.jambs.map((j) => j.run.id)).toEqual(['ft1']);
    const res = calc(s, STANDARD, { payer: 'utstiller', ral: '9010' });
    expect(res.production.free.find((f) => f.textileId === 'ft1')).toMatchObject({ origin: [1.04, 1], start: -20, length: 1960 });
  });
  it('where the frame on the wall runs on past the corner, the T splits it on a 194 the door hangs on (Bjørn 9.12.2026)', () => {
    const r = placeTextileDoor(
      settle(lShape(1, 0), () => 0),
      RULES,
      'ft1',
      [0.5, 1],
    );
    if ('error' in r) throw new Error(r.error.kode);
    expect(textileDoors(settle(r.v, () => 0))[0].posts).toEqual([[0.04, 1]]);
  });
  it('goes into the end of a textile wall drawn to a Flex wall, and hangs on its post', () => {
    const v = drawTextile(createVariant('A', { width: 4, depth: 3, type: 'corner' }), RULES, [0, 1], [3, 1], { x: 0, y: 1 }, 'metre');
    if ('error' in v) throw new Error(v.error.kode);
    const r = placeTextileDoor(v.v, RULES, 'ft1', [0.5, 1]);
    if ('error' in r) throw new Error(r.error.kode);
    const [d] = textileDoors(r.v);
    expect([d.door.from, d.door.to]).toEqual([
      [0, 1],
      [1, 1],
    ]);
    expect(d.posts).toEqual([[0, 1]]);
    expect(settle(r.v, () => 0).textiles.map((t) => [t.from, t.to])).toEqual([
      [
        [1, 1],
        [3, 1],
      ],
    ]);
  });
  it('still stands in the middle of a longer arm', () => {
    expect(placeTextileDoor(lShape(3), RULES, 'ft1', [1.8, 1])).not.toHaveProperty('error');
  });
  it('is never laid out from the corner along the frame', () => {
    const v = lShape(1);
    expect(textileDoorEnd(v, RULES, { x: 0.05, y: 1.5 })?.id).toBeUndefined();
    expect(textileDoorEnd(v, RULES, { x: 1.5, y: 1 })?.id).toBe('end:ft1:to:0');
  });
  it('on open floor out from the middle of the frame, it is a T: the frame is split there (Bjørn 13.12.2026)', () => {
    expect(textileDoorFloor(lShape(1), RULES, { x: 0.5, y: 2 })?.id).toBe('floor:0:2:h');
  });
});

describe("a lager in the corner: door from the arm's end to its own 194 against the back wall (Bjørn 8.12.2026)", () => {
  /** The L above with a frame on the back stand wall from 1 m to the right, as in Bjørn's sketch. */
  function lager(): Variant {
    const r = drawTextile(lShape(1), RULES, [1, 0], [4, 0], { x: 1, y: 0.05 }, 'metre');
    if ('error' in r) throw new Error(r.error.kode);
    return r.v;
  }
  it("the pen finds the door out from the arm's end toward the back wall", () => {
    expect(textileDoorEnd(lager(), RULES, { x: 1, y: 0.5 })?.id).toBe('end:ft1:to:-1');
  });
  it('the drawing stays at 1 m; the arm is built 40 mm out so the 194 stands with its face against the wall (X23)', () => {
    const r = placeTextileDoor(lager(), RULES, 'end:ft1:to:-1', [1, 0.5]);
    if ('error' in r) throw new Error(r.error.kode);
    const byId = Object.fromEntries(r.v.textiles.map((t) => [t.id, [t.from, t.to]]));
    // Stored as drawn, on the grid; the door drawn to the back wall's line
    expect(byId.ft1).toEqual([
      [0, 1],
      [1, 1],
    ]);
    expect(r.v.textileDoors!.map((d) => [d.from, d.to])).toEqual([
      [
        [1, 1],
        [1, 0],
      ],
    ]);
    // Built: the arm 40 mm back from the wall, the frame on the left stand wall joined to it there on a 194
    expect(builtEnds(r.v).get('ft1')).toEqual({ from: [0, 1.04], to: [1, 1.04] });
    expect(nodeEnds(r.v).get('t1')).toEqual({ from: [0.04, 1.04], to: [0.04, 3] });
    expect(nodeEnds(r.v).get('ft1')!.from).toEqual([0.04, 1.04]);
    const d = textileDoors(r.v)[0];
    // Against the wall the 194 there; at the arm's end, in a corner, the 194 the door shares with it (Bjørn 15.12.2026)
    expect(d.posts).toEqual([
      [1, 1.04],
      [1, 0.04],
    ]);
    expect(d.own).toEqual([]);
    expect([d.a, d.b]).toEqual([
      [1, 1.02],
      [1, 0.06],
    ]);
    expect([r.a, r.b]).toEqual([d.a, d.b]);
    // The calc builds the arm on the moved line: from the 194's face at the left wall to the face of the 194 it shares
    // with the door (Bjørn 15.12.2026)
    const res = calc(r.v, STANDARD, { payer: 'utstiller', ral: '9010' });
    const arm = res.production.free.find((f) => f.textileId === 'ft1')!;
    expect(arm).toMatchObject({ origin: [0, 1.04], start: 60, length: 1000 - 60 - 20 });
    expect(alongRun(r.v.textiles.find((t) => t.id === 'ft1') as FreeTextile, 0, arm)).toEqual([0.06, 1.04]);
  });
  it("the frame on the back wall ends at the 194's side, bolted to it: never into the post", () => {
    const r = placeTextileDoor(lager(), RULES, 'end:ft1:to:-1', [1, 0.5]);
    if ('error' in r) throw new Error(r.error.kode);
    const s = settle(r.v, () => 0);
    const back = s.textiles.find((t) => t.id === 't2')!;
    expect(back.from).toEqual([1.015, 0.04]);
    // From the 194's face (1020) to 20 mm in from the stand's end (3980)
    expect(piece(s, 't2')).toMatchObject({ W: 2960, trim: { from: 5, to: 0 } });
  });
  it('the 194 is a coupled corner of door and frame: on the floor, no foot plate (Bjørn 9.12.2026)', () => {
    const r = placeTextileDoor(lager(), RULES, 'end:ft1:to:-1', [1, 0.5]);
    if ('error' in r) throw new Error(r.error.kode);
    const s = settle(r.v, () => 0);
    const res = calc(s, STANDARD, { payer: 'utstiller', ral: '9010' });
    expect(res.production.doors[0].own).toEqual([]);
    expect(res.production.textilePosts.filter((x) => x.p[0] === 1 && x.p[1] === 0.04)).toEqual([{ p: [1, 0.04], H: 2540, floor: true }]);
    expect(res.bom.lines.find((l) => l.artnr === '876 750 93')).toBeUndefined();
  });
  it('a door to the middle of a frame on the wall is a T: the frame is split there, both pieces on the door’s 194 (Bjørn 13.12.2026)', () => {
    const r = drawTextile(lager(), RULES, [2.5, 2], [2.5, 1.04], { x: 2.5, y: 2 }, 'free');
    if ('error' in r) throw new Error(r.error.kode);
    const id = 'free' in r ? r.free.id : '';
    expect(id).not.toBe('');
    const d = placeTextileDoor(r.v, RULES, `end:${id}:to:0`, [2.5, 0.5]);
    if ('error' in d) throw new Error(d.error.kode);
    const s = settle(d.v, () => 0);
    // The frame on the back wall, 1–4 m, is two now, meeting at the door's point
    const back = s.textiles.filter((t) => t.from[1] === 0.04 && t.to[1] === 0.04).map((t) => [t.from[0], t.to[0]].sort((x, y) => x - y));
    expect(back).toHaveLength(2);
    expect(back.some(([, hi]) => hi < 2.5) && back.some(([lo]) => lo > 2.5)).toBe(true);
  });
  it('is read as a room with the stand walls as sides', () => {
    const r = placeTextileDoor(lager(), RULES, 'end:ft1:to:-1', [1, 0.5]);
    if ('error' in r) throw new Error(r.error.kode);
    expect(roomAreas(r.v).map((a) => a.outline)).toEqual([
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
    ]);
  });
  it('an arm much nearer the wall than a door does not give way', () => {
    const r = drawTextile(lager(), RULES, [2, 0.5], [3, 0.5], { x: 2, y: 0.5 }, 'free');
    if ('error' in r) throw new Error(r.error.kode);
    expect(textileDoorEnd(r.v, RULES, { x: 3, y: 0.3 })?.id).not.toMatch(/^end:ft2:to:-1/);
  });
});

describe("a 1 × 1 lager in the stand's corner with textile on both stand walls (Bjørn 9.12.2026: the door wins)", () => {
  function lager(): Variant {
    let v = createVariant('A', { width: 4, depth: 3, type: 'corner' });
    for (const [a, b, at] of [
      [[0, 0], [1, 0], { x: 0.5, y: 0.05 }],
      [[0, 0], [0, 1], { x: 0.05, y: 0.5 }],
      [[1, 0], [1, 1], { x: 1, y: 0.5 }],
      [[0, 1], [1, 1], { x: 0.5, y: 1 }],
    ] as const) {
      const r = drawTextile(v, RULES, [a[0], a[1]], [b[0], b[1]], at, 'metre');
      if ('error' in r) throw new Error(r.error.kode);
      v = r.v;
    }
    return v;
  }
  it('the door in the front shares a 194 against the side wall with the frame there, which ends at its face', () => {
    const v = lager();
    const front = v.textiles.find((t) => t.from[1] === 1 && t.to[1] === 1)!;
    const r = placeTextileDoor(v, RULES, front.id, [0.5, 1]);
    if ('error' in r) throw new Error(r.error.kode);
    const s = settle(r.v, () => 0);
    const [d] = textileDoors(s);
    expect(d.open).toBeUndefined();
    expect(d.posts).toEqual([
      [0.04, 1],
      [1.04, 1],
    ]);
    expect(d.own).toEqual([]);
    expect(d.jambs.map((j) => j.corner)).toEqual([true]);
    const side = s.textiles.find((t) => t.from[0] === 0.04 && t.to[0] === 0.04)!;
    // From the 194 in the stand's corner to the face of the door's 194 (980)
    expect(piece(s, side.id)).toMatchObject({ W: 920 });
    expect(roomAreas(s).map((a) => a.outline)).toEqual([
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
    ]);
  });
});
