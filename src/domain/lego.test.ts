// Bjørn's three examples from the audit «Tekstilmotoren etter LEGO-prinsippet» (12.12.2026), on a 4 × 3 island with
// free-standing textile walls along the back and the left side. Flex and fabric behave alike, only with other spans
// between the nodes; a door couples as a wall module does, with only its swing checked besides.
import { describe, expect, it } from 'vitest';
import { createVariant } from './variant';
import { doorBuilt, placeTextileDoor, textileDoorEnd, textileDoorFloor, textileDoorGap, textileDoors } from './textile/door';
import { moveRoom, moveRoomSides } from './roomSides';
import { rooms } from './areas';
import { cornerGrips, dragCorner } from './groupGrips';
import { groupOf } from './joints';
import { addRoom, RECT_SIDE } from './rooms';
import { DOOR } from '../catalog/defaultCatalog';
import { builtEnds, freeTextiles } from './textile/mounts';
import { cornerPosts } from '../calc/textile/free';
import { textilePosts } from './textile/posts';
import { cover, type Seg } from './lines';
import type { Point, Variant } from './types';
import { RULES } from '../rules/rules';
import { fullHeight } from '../calc/textile/common';
import { withOnWall } from './textile/mounts';
import { settle } from '../ui/editor/edits';
import { addFreeTextile } from './textile/free';

const island = createVariant('A', { width: 4, depth: 3, type: 'island' });

/** v with room r1 on its textile door td1, on whichever side closes an area. */
function withRoom(v: Variant): Variant {
  for (const side of [1, -1] as const) {
    const t = { ...v, rooms: [{ id: 'r1', door: 'td1', side }] };
    if (rooms(t).length) return t;
  }
  throw new Error('no room');
}

/** The stretches along the line of s the free-standing textile walls cover, m. */
const lineCover = (v: Variant, s: Seg) =>
  cover(
    s,
    freeTextiles(v).map((t): Seg => [t.from, t.to]),
  );
const outline = (v: Variant) => rooms(v)[0]?.area.outline;
/** No two textile walls overlap along a line. */
function noOverlaps(v: Variant) {
  const runs = freeTextiles(v);
  for (const a of runs)
    for (const b of runs) {
      if (a === b) continue;
      const iv = cover([a.from, a.to], [[b.from, b.to]]);
      const own = cover([a.from, a.to], [[a.from, a.to]])[0];
      for (const [x, y] of iv) expect(Math.min(y, own[1]) - Math.max(x, own[0]), `${a.id} over ${b.id}`).toBeLessThan(1e-3);
    }
}

describe('Eksempel 1: tekstildør i hjørnet mot midten av en tekstilvegg (T)', () => {
  const v: Variant = {
    ...island,
    textiles: [
      { id: 'top', from: [0, 0], to: [4, 0] },
      { id: 'l1', from: [0, 0], to: [0, 1] },
      { id: 'l2', from: [0, 1], to: [0, 3] },
      { id: 'br', from: [0, 1], to: [1, 1] },
    ],
  };
  const check = (target: { id: string } | undefined, q: Point) => {
    expect(target).toBeDefined();
    const r = placeTextileDoor(v, RULES, target!.id, q, 'metre');
    if ('error' in r) throw new Error(r.error.kode);
    const [d] = textileDoors(r.v);
    expect(doorBuilt(d)).toBe(true);
    expect([d.door.from, d.door.to].map(String).sort()).toEqual(['1,0', '1,1']);
    // The wall running through stays one wall over the T, the door hangs on the 194 there
    expect(
      lineCover(r.v, [
        [0, 0],
        [4, 0],
      ]),
    ).toEqual([[0, 4]]);
    expect(d.posts.map(String)).toContain('1,0');
  };
  it('from the free end of the wall, as a gap closed by the wall running through', () => check(textileDoorGap(v, RULES, { x: 1, y: 0.5 }), [1, 0.5]));
  it('out from the free end', () => check(textileDoorEnd(v, RULES, { x: 1, y: 0.5 }), [1, 0.5]));
  it('drawn on open floor', () => check(textileDoorFloor(v, RULES, { x: 1, y: 0.5 }), [1, 0.5]));
});

describe('Eksempel 2: rommets sider dras med grepene, ikke bare dørsiden', () => {
  // A 2 × 1 Bakrom in the corner, its door on the right side
  const room = withRoom({
    ...island,
    textiles: [
      { id: 'top', from: [0, 0], to: [4, 0] },
      { id: 'l1', from: [0, 0], to: [0, 1] },
      { id: 'l2', from: [0, 1], to: [0, 3] },
      { id: 'bot', from: [0, 1], to: [2, 1] },
    ],
    textileDoors: [{ id: 'td1', from: [2, 0], to: [2, 1] }],
  });
  const side = (s: string) =>
    outline(room)!.findIndex((_, i, o) => {
      const [a, b] = [o[i], o[(i + 1) % o.length]];
      return `${a}|${b}` === s;
    });
  it('the door side moves', () => {
    const n = moveRoomSides(room, RULES, 'r1', [{ side: side('2,0|2,1'), k: 0.5 }])!;
    expect(outline(n)).toEqual([
      [0, 0],
      [2.5, 0],
      [2.5, 1],
      [0, 1],
    ]);
    expect(
      lineCover(n, [
        [0, 0],
        [4, 0],
      ]),
    ).toEqual([[0, 4]]);
  });
  it('the side across from the door grows: the door stays, a textile wall fills between it and the moved corner', () => {
    const n = moveRoomSides(room, RULES, 'r1', [{ side: side('2,1|0,1'), k: 0.5 }])!;
    expect(n).not.toBeNull();
    expect(outline(n)).toEqual([
      [0, 0],
      [2, 0],
      [2, 1.5],
      [0, 1.5],
    ]);
    expect(n.textileDoors).toEqual(room.textileDoors);
    expect(
      lineCover(n, [
        [2, 0],
        [2, 3],
      ]),
    ).toEqual([[1, 1.5]]);
    // The long left wall stays whole
    expect(
      lineCover(n, [
        [0, 0],
        [0, 3],
      ]),
    ).toEqual([[0, 3]]);
    noOverlaps(n);
  });
  it('grown, it shortens again: the wall beside the door shrinks, and goes when the side is back at the door (Bjørn 12.12.2026)', () => {
    const grown = moveRoomSides(room, RULES, 'r1', [{ side: side('2,1|0,1'), k: 1 }])!;
    expect(outline(grown)).toEqual([
      [0, 0],
      [2, 0],
      [2, 2],
      [0, 2],
    ]);
    const o = outline(grown)!;
    const bottom = o.findIndex((p, k) => String(p) === '2,2' && String(o[(k + 1) % o.length]) === '0,2');
    const half = moveRoomSides(grown, RULES, 'r1', [{ side: bottom, k: -0.5 }])!;
    expect(
      lineCover(half, [
        [2, 0],
        [2, 3],
      ]),
    ).toEqual([[1, 1.5]]);
    const back = moveRoomSides(grown, RULES, 'r1', [{ side: bottom, k: -1 }])!;
    expect(back).not.toBeNull();
    expect(outline(back)).toEqual(outline(room));
    expect(
      lineCover(back, [
        [2, 0],
        [2, 3],
      ]),
    ).toEqual([]);
    expect(
      lineCover(back, [
        [0, 0],
        [0, 3],
      ]),
    ).toEqual([[0, 3]]);
    noOverlaps(back);
  });
  it('grown, the corner grip of the walls takes it back too: the wall beside the door goes (Bjørn 12.12.2026)', () => {
    const grown = moveRoomSides(room, RULES, 'r1', [{ side: side('2,1|0,1'), k: 1 }])!;
    const bottom = freeTextiles(grown).find((t) => t.from[1] === 2 && t.to[1] === 2)!;
    const c = cornerGrips(grown, groupOf(grown, { kind: 'textile', id: bottom.id })).find((g) => String(g.at) === '2,2')!;
    expect(c).toBeDefined();
    const half = dragCorner(grown, RULES, c, 0, -0.5)!;
    expect(
      lineCover(half, [
        [2, 0],
        [2, 3],
      ]),
    ).toEqual([[1, 1.5]]);
    const back = dragCorner(grown, RULES, c, 0, -1)!;
    expect(back).not.toBeNull();
    expect(
      lineCover(back, [
        [2, 0],
        [2, 3],
      ]),
    ).toEqual([]);
    expect(
      lineCover(back, [
        [0, 1],
        [2, 1],
      ]),
    ).toEqual([[0, 2]]);
    expect(outline(back)).toEqual(outline(room));
    noOverlaps(back);
  });
  it('a side shorter than the door cannot be', () => {
    expect(moveRoomSides(room, RULES, 'r1', [{ side: side('2,1|0,1'), k: -0.5 }])).toBeNull();
  });
  it('a side on a long wall comes off it: the long wall stays, the room draws its own where the side went', () => {
    const n = moveRoomSides(room, RULES, 'r1', [{ side: side('0,1|0,0'), k: 0.5 }])!;
    expect(n).not.toBeNull();
    expect(outline(n)).toEqual([
      [0.5, 0],
      [2, 0],
      [2, 1],
      [0.5, 1],
    ]);
    expect(
      lineCover(n, [
        [0, 0],
        [0, 3],
      ]),
    ).toEqual([[0, 3]]);
    expect(
      lineCover(n, [
        [0, 0],
        [4, 0],
      ]),
    ).toEqual([[0, 4]]);
    expect(
      lineCover(n, [
        [0.5, 0],
        [0.5, 3],
      ]),
    ).toEqual([[0, 1]]);
    noOverlaps(n);
  });
  it('the side on the back wall too, on a room with its door in front', () => {
    const front = withRoom({
      ...island,
      textiles: [
        { id: 'top', from: [0, 0], to: [4, 0] },
        { id: 'l1', from: [0, 0], to: [0, 2] },
        { id: 'l2', from: [0, 2], to: [0, 3] },
        { id: 'r', from: [2, 0], to: [2, 2] },
        { id: 'f', from: [2, 2], to: [1, 2] },
      ],
      textileDoors: [{ id: 'td1', from: [1, 2], to: [0, 2] }],
    });
    const o = outline(front)!;
    const i = o.findIndex((p, k) => String(p) === '0,0' && String(o[(k + 1) % o.length]) === '2,0');
    const n = moveRoomSides(front, RULES, 'r1', [{ side: i, k: 0.5 }])!;
    expect(n).not.toBeNull();
    expect(
      lineCover(n, [
        [0, 0],
        [4, 0],
      ]),
    ).toEqual([[0, 4]]);
    expect(
      lineCover(n, [
        [0, 0.5],
        [4, 0.5],
      ]),
    ).toEqual([[0, 2]]);
    noOverlaps(n);
  });
});

describe('Eksempel 3: rom flyttet ut av hjørnet og tilbake', () => {
  const corner = withRoom({
    ...island,
    textiles: [
      { id: 'tl', from: [0, 0], to: [1, 0] },
      { id: 'top', from: [1, 0], to: [4, 0] },
      { id: 'l1', from: [0, 0], to: [0, 1] },
      { id: 'l2', from: [0, 1], to: [0, 3] },
      { id: 'bot', from: [0, 1], to: [1, 1] },
    ],
    textileDoors: [{ id: 'td1', from: [1, 0], to: [1, 1] }],
  });
  for (const [dx, dy] of [
    [1, 0],
    [0, 1],
    [2, 1],
  ] as const) {
    it(`moved ${dx}, ${dy}: the walls it leaves are whole again, and it goes back into the corner`, () => {
      const out = moveRoom(corner, RULES, 'r1', dx, dy)!;
      expect(out).not.toBeNull();
      expect(outline(out)).toEqual([
        [dx, dy],
        [dx + 1, dy],
        [dx + 1, dy + 1],
        [dx, dy + 1],
      ]);
      expect(
        lineCover(out, [
          [0, 0],
          [4, 0],
        ]),
      ).toEqual([[0, 4]]);
      expect(
        lineCover(out, [
          [0, 0],
          [0, 3],
        ]),
      ).toEqual([[0, 3]]);
      noOverlaps(out);
      const back = moveRoom(out, RULES, 'r1', -dx, -dy)!;
      expect(back).not.toBeNull();
      expect(outline(back)).toEqual(outline(corner));
      expect(
        lineCover(back, [
          [0, 0],
          [4, 0],
        ]),
      ).toEqual([[0, 4]]);
      expect(
        lineCover(back, [
          [0, 0],
          [0, 3],
        ]),
      ).toEqual([[0, 3]]);
      noOverlaps(back);
    });
  }
  it('moved out with the 194 marks of the T it stood in: its corners are the engine’s again, a 92LTX outside (Bjørn 13.12.2026)', () => {
    // The left wall split by the room's side in a T, as the pen leaves it: each piece marked for the 194 there
    const marked: Variant = {
      ...corner,
      textiles: corner.textiles.map((t) =>
        t.id === 'l1' ? { ...t, posts: ['to' as const] } : t.id === 'l2' || t.id === 'bot' ? { ...t, posts: ['from' as const] } : t,
      ),
    };
    expect(textilePosts(marked).get('0,1')).toMatchObject({ forced: 'tee' });
    const out = moveRoom(marked, RULES, 'r1', 1, 1)!;
    // The two corners away from the door are seen from outside: no 194 there
    expect(textilePosts(out).has('1,1')).toBe(false);
    expect(textilePosts(out).has('1,2')).toBe(false);
  });
  it('a loose room is set against a wall: the wall is its side, and keeps its textile at its new size', () => {
    const loose = withRoom({
      ...island,
      textiles: [
        { id: 'back', from: [2, 0], to: [4, 0], a: { fill: 'white' } },
        { id: 'rl', from: [1, 1], to: [1, 2] },
        { id: 'rt', from: [1, 1], to: [2, 1] },
        { id: 'rb', from: [1, 2], to: [2, 2] },
      ],
      textileDoors: [{ id: 'td1', from: [2, 1], to: [2, 2] }],
    });
    const n = moveRoom(loose, RULES, 'r1', 0, -1)!;
    expect(n).not.toBeNull();
    expect(outline(n)).toEqual([
      [1, 0],
      [2, 0],
      [2, 1],
      [1, 1],
    ]);
    noOverlaps(n);
    const back = freeTextiles(n).filter((t) => t.from[1] === 0 && t.to[1] === 0);
    // Split only where the room's door meets it in a T, every piece with the wall's textile
    for (const t of back) expect(t.a).toEqual({ fill: 'white' });
    expect(back.map((t) => t.id)).toContain('back');
    expect(
      cover(
        [
          [0, 0],
          [4, 0],
        ],
        back.map((t): Seg => [t.from, t.to]),
      ),
    ).toEqual([[1, 4]]);
  });
});

describe('Flex likt: det samme rommet av systemvegger med en Flex-dør gjør det samme (Bjørn 12.12.2026)', () => {
  // The 2 × 1 room of Eksempel 2, its walls system walls, the back and left walls running on past it
  const base: Variant = { ...island, walls: [...island.walls, { id: 'top', from: [0, 0], to: [4, 0] }, { id: 'lft', from: [0, 0], to: [0, 3] }] };
  const room = addRoom(base, { x: 0, y: 0, w: 2, d: 1 }, { side: RECT_SIDE.right, product: DOOR })!;
  const id = room.rooms[0].id;
  const walls = (v: Variant) => v.walls.filter((w) => !w.id.startsWith('side')).map((w) => [w.from, w.to]);
  const sideOf = (v: Variant, s: string) => {
    const o = outline(v)!;
    return o.findIndex((_, i) => `${o[i]}|${o[(i + 1) % o.length]}` === s);
  };
  it('the side across from the door grows and shortens again, by the room grip and the corner grip', () => {
    const grown = moveRoomSides(room, RULES, id, [{ side: sideOf(room, '2,1|0,1'), k: 1 }])!;
    expect(outline(grown)).toEqual([
      [0, 0],
      [2, 0],
      [2, 2],
      [0, 2],
    ]);
    expect(grown.doors.map((d) => [d.from, d.to])).toEqual(room.doors.map((d) => [d.from, d.to]));
    const back = moveRoomSides(grown, RULES, id, [{ side: sideOf(grown, '2,2|0,2'), k: -1 }])!;
    expect(walls(back)).toEqual(walls(room));
    const bottom = grown.walls.find((w) => w.from[1] === 2 && w.to[1] === 2)!;
    const c = cornerGrips(grown, groupOf(grown, { kind: 'wall', id: bottom.id })).find((g) => String(g.at) === '2,2')!;
    expect(outline(dragCorner(grown, RULES, c, 0, -1)!)).toEqual(outline(room));
  });
  it('a side on a long wall comes off it: the long wall stays, the room draws its own', () => {
    const n = moveRoomSides(room, RULES, id, [{ side: sideOf(room, '0,1|0,0'), k: 0.5 }])!;
    expect(outline(n)).toEqual([
      [0.5, 0],
      [2, 0],
      [2, 1],
      [0.5, 1],
    ]);
    expect(walls(n)).toContainEqual([
      [0, 0],
      [0, 3],
    ]);
    expect(walls(n)).toContainEqual([
      [0.5, 1],
      [0.5, 0],
    ]);
  });
  it('moved out of the corner and back: the walls it leaves stay whole, and it goes back', () => {
    const out = moveRoom(room, RULES, id, 1, 1)!;
    expect(outline(out)).toEqual([
      [1, 1],
      [3, 1],
      [3, 2],
      [1, 2],
    ]);
    expect(walls(out)).toContainEqual([
      [0, 0],
      [4, 0],
    ]);
    expect(walls(moveRoom(out, RULES, id, -1, -1)!)).toEqual(walls(room));
  });
});

describe('Dør mot midten av en ramme på systemvegg: en T, som en vegg (Bjørn 13.12.2026)', () => {
  // Corner stand 4 × 3 with frames along both stand walls, and a textile wall out from the left wall at 1 m
  const start = (): Variant => {
    const v = withOnWall(createVariant('A', { width: 4, depth: 3, type: 'corner', cornerSide: 'right' }), [
      { id: 'b', wallId: 'side-back', from: 0, width: 4 },
      { id: 'l', wallId: 'side-left', from: 0, width: 3 },
    ]);
    const r = addFreeTextile(v, RULES, [0, 1], [1, 1]);
    if ('error' in r) throw new Error(r.error.kode);
    return settle(r.v, () => 0);
  };
  it('the door turned from the free end up to the back wall splits the frame there and hangs on a 194 shared with both pieces', () => {
    const v = start();
    const target = textileDoorEnd(v, RULES, { x: 1, y: 0.4 });
    expect(target?.id).toMatch(/:-?1$/);
    const r = placeTextileDoor(v, RULES, target!.id, [1, 0.4], 'metre');
    if ('error' in r) throw new Error(r.error.kode);
    const out = settle(r.v, () => 0);
    const [d] = textileDoors(out);
    expect(doorBuilt(d)).toBe(true);
    expect([d.door.from, d.door.to]).toEqual([
      [1, 1],
      [1, 0],
    ]);
    // The frame on the back wall is two now, each ending against the door's 194 on the frame's centre line
    expect(out.textiles.filter((t) => Math.abs(t.from[1] - 0.04) < 1e-6 && Math.abs(t.to[1] - 0.04) < 1e-6)).toHaveLength(2);
    expect([...textilePosts(out).values()].find((p) => p.forced === 'door')).toMatchObject({ p: [1, 0.04], ends: 2 });
  });
  it('a door alone on the floor, drawn out from the frame mid-felt, splits it there too: its 194 is the frame’s coupling; without a frame its own 194 stands against the wall', () => {
    const v = withOnWall(createVariant('A', { width: 4, depth: 3, type: 'corner', cornerSide: 'right' }), [
      { id: 'b', wallId: 'side-back', from: 0, width: 4 },
    ]);
    // With Fin (250): across the back wall, its point midway between the posts at 1 and 2 m
    const target = textileDoorFloor(v, RULES, { x: 1.5, y: 0.45 }, 'standard');
    expect(target?.id).toBe('floor:1.5:0:v');
    const r = placeTextileDoor(v, RULES, target!.id, [1.5, 0.45], 'standard');
    if ('error' in r) throw new Error(r.error.kode);
    const out = settle(r.v, () => 0);
    const [d] = textileDoors(out);
    expect(doorBuilt(d)).toBe(true);
    expect(out.textiles.filter((t) => Math.abs(t.from[1] - 0.04) < 1e-6 && Math.abs(t.to[1] - 0.04) < 1e-6)).toHaveLength(2);
    expect([...textilePosts(out).values()].find((p) => p.forced === 'door' && p.ends === 2)?.p).toEqual([1.5, 0.04]);
    // On a Flex post the frame covers, in whole metres, the same
    expect(textileDoorFloor(v, RULES, { x: 1.05, y: 0.45 })?.id).toBe('floor:1:0:v');
    // Without a frame on the wall the door stands its own 194 against the wall, 40 mm out (Bjørn 13.12.2026)
    const bare = createVariant('A', { width: 4, depth: 3, type: 'corner', cornerSide: 'right' });
    const own = placeTextileDoor(bare, RULES, textileDoorFloor(bare, RULES, { x: 1.5, y: 0.45 }, 'standard')!.id, [1.5, 0.45], 'standard');
    if ('error' in own) throw new Error(own.error.kode);
    const [o] = textileDoors(settle(own.v, () => 0));
    expect(doorBuilt(o)).toBe(true);
    expect(o.own).toContainEqual([1.5, 0.04]);
  });
});

describe('Bakrom flyttet ut langs bakveggen (Bjørn 15.12.2026)', () => {
  it('the door built 40 mm back from the wall takes the corner at the arm’s far end with it: one post there, not two', () => {
    let v = withOnWall(createVariant('A', { width: 4, depth: 3, type: 'corner', cornerSide: 'right' }), [
      { id: 'b', wallId: 'side-back', from: 0, width: 4 },
      { id: 'l', wallId: 'side-left', from: 0, width: 3 },
    ]);
    const r = addFreeTextile(v, RULES, [0, 1], [1, 1]);
    if ('error' in r) throw new Error(r.error.kode);
    v = settle(r.v, () => 0);
    const d = placeTextileDoor(v, RULES, textileDoorEnd(v, RULES, { x: 1, y: 0.4 })!.id, [1, 0.4], 'metre');
    if ('error' in d) throw new Error(d.error.kode);
    v = withRoom(settle(d.v, () => 0));
    // Out of the corner, 2 m along the back wall: the left side is drawn anew, a free run from the back wall
    const out = settle(moveRoom(v, RULES, 'r1', 2, 0)!, () => 0);
    const side = freeTextiles(out).find((t) => t.from[0] === 2 && t.to[0] === 2)!;
    const front = freeTextiles(out).find((t) => t.from[1] === 1 && t.to[1] === 1)!;
    // The front (the door's other jamb) is built 40 mm back from the back wall; the side meets it there, built on to it
    const built = builtEnds(out);
    const corner: Point = [2, 1.04];
    expect([built.get(side.id)!.from, built.get(side.id)!.to]).toContainEqual(corner);
    expect([built.get(front.id)!.from, built.get(front.id)!.to]).toContainEqual(corner);
    // One corner post there, as calc, plan and 3D read it (its outside seen: a 92LTX)
    expect(cornerPosts(out, fullHeight(RULES.textile.inFrame)).map((c) => c.p)).toEqual([corner]);
  });
});
