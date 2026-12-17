// Byggeregler X2, X7, X11, X23: frames on system walls meet in a corner on a 194 (Bjørn 8.12.2026: a frame on a wall is
// seen from one side only, so no 92LTX): inside and outside corners and both sides of a T, at any height; each frame
// stops at the post's face, 520 by the foot plate rule.
import { describe, expect, it } from 'vitest';
import type { Stand, Textile, TextileWall, Variant } from '../../domain/types';
import { drawTextile } from '../../domain/textile/brush';
import { groupMountDrag, moveCornerGroup, unmountDrag } from '../../domain/textile/mount';
import { createVariant } from '../../domain/variant';
import { addDefaultRoom } from '../../domain/rooms';
import { moveRoom } from '../../domain/roomSides';
import { DOOR } from '../../catalog/defaultCatalog';
import { paintWalls } from '../../domain/edit';
import { MOUNT_OFFSET, settleCorners, wallTextiles, withOnWall } from '../../domain/textile/mounts';
import { fillTextile, stretchFrame } from '../../domain/textile/inFrame';
import { cornerEnds, joinedEnds } from '../../domain/textile/corners';
import { textilePosts } from '../../domain/textile/posts';
import { RULES } from '../../rules/rules';
import { production } from './production';
import { overlaps, placeFrames } from './placement';
import { removeTextile } from '../../domain/textile/edit';

const r3 = (x: number) => Math.round(x * 1000) / 1000;
const CORNER: Stand = { width: 6, depth: 4, type: 'corner', cornerSide: 'right' };
const frame = (id: string, wallId: string, from: number, width: number, extra: Partial<TextileWall> = {}): TextileWall => ({
  id,
  wallId,
  from,
  width,
  ...extra,
});
const on = (stand: Stand, list: TextileWall[], v: Variant = createVariant('A', stand)) => withOnWall(v, list);
const posts = (v: Variant) => production(v, RULES, '').cornerPosts;
const posts194 = (v: Variant) => production(v, RULES, '').textilePosts;
/** The corners joined on a 194 (X23), by point. */
const joined = (v: Variant) => [...textilePosts(v).values()].map((c) => c.p);

describe('194 between frames on system walls (X7, X23)', () => {
  // Corner stand 6 × 4: back wall (0,0)–(6,0), left wall (0,0)–(0,4); frames on their faces into the stand
  const inner = () => on(CORNER, [frame('t1', 'side-back', 0, 2), frame('t2', 'side-left', 0, 1)]);

  it('frames drawn into an inner corner meet where their centre lines cross, on a 194 (Bjørn 8.12.2026)', () => {
    const v = inner();
    const [a, b] = v.textiles;
    expect(a.from).toEqual([MOUNT_OFFSET, MOUNT_OFFSET]);
    expect(b.from).toEqual([MOUNT_OFFSET, MOUNT_OFFSET]);
    // Joined, but not a 92LTX: the corner's outside is against the walls, it is seen only from inside
    expect(joinedEnds(v).get('t1')?.from).toBeDefined();
    expect(cornerEnds(v).get('t1')?.from).toBeUndefined();
    expect([...textilePosts(v).values()]).toEqual([{ p: [MOUNT_OFFSET, MOUNT_OFFSET], ends: 2, forced: 'inside' }]);
    // Read back, each still spans from the other wall's line, as drawn
    expect(wallTextiles(v).map((t) => [t.from, t.width])).toEqual([
      [0, 2],
      [0, 1],
    ]);
    expect(posts(v)).toEqual([]);
    expect(posts194(v)).toEqual([{ p: [MOUNT_OFFSET, MOUNT_OFFSET], H: 2540, floor: true }]);
  });

  it('each frame stops against the 194’s face: half a profile short of the corner point', () => {
    const p = production(inner(), RULES, '').pieces;
    const back = p.find((x) => x.textileId === 't1')!;
    // Run 40 → 1 980 mm along the back wall: 1 940, less the 20 to the post's face; rails from the upright
    expect(back.trim).toEqual({ from: 20, to: 0 });
    expect(back.runAt).toBe(60);
    expect(back.railStart).toBe(0);
    expect(back.railCuts).toEqual([1920]);
    expect(back.W).toBe(1920);
  });

  it('frames in a corner never overlap: no X10 move, the post between them', () => {
    const [a, b] = placeFrames(inner(), RULES);
    expect(a.shift).toBe(0);
    expect(b.shift).toBe(0);
    expect(overlaps(a.box, b.box)).toBe(false);
  });

  it('520 by the foot plate rule: two on a frame alone, the 194 counting as one (X2)', () => {
    const p = production(inner(), RULES, '').pieces;
    const n = (id: string, code: string) => p.find((x) => x.textileId === id)!.parts.loose.find(([c]) => c === code)?.[1] ?? 0;
    // Standard lengths stand against the post's face: the placeholder there, 520 only where the rail lies over a post
    // (Bjørn 16.12.2026)
    const fix = (id: string) => n(id, '520') + n(id, 'kobling-tbd');
    expect([fix('t1'), fix('t2')]).toEqual([1, 1]);
    const alone = production(on(CORNER, [frame('t1', 'side-back', 2, 1)]), RULES, '').pieces[0];
    expect(alone.parts.loose.find(([c]) => c === 'kobling-tbd')?.[1]).toBe(2);
  });

  it('an outside corner of system walls joins the frames on the outer faces in a seamless 92LTX, past the wall ends (Bjørn 12.12.2026)', () => {
    let v = createVariant('A', { width: 8, depth: 6, type: 'island' });
    v = paintWalls(paintWalls(v, [2, 2], [4, 2]), [2, 2], [2, 4]);
    const [h, w] = [v.walls.find((x) => x.from[1] === 2 && x.to[1] === 2)!, v.walls.find((x) => x.from[0] === 2 && x.to[0] === 2)!];
    // The faces away from the corner's inside: −y of the horizontal wall, −x of the vertical one
    const out = (x: typeof h, n: [number, number]) => {
      const [dx, dy] = [Math.sign(x.to[0] - x.from[0]), Math.sign(x.to[1] - x.from[1])];
      return -dy * n[0] + dx * n[1] > 0 ? 1 : -1;
    };
    // Both walls run from the corner at (2, 2)
    expect([h.from, w.from]).toEqual([
      [2, 2],
      [2, 2],
    ]);
    v = withOnWall(v, [frame('a', h.id, 0, 2, { side: out(h, [0, -1]) }), frame('b', w.id, 0, 2, { side: out(w, [-1, 0]) })]);
    const c = 2 - MOUNT_OFFSET;
    expect(v.textiles.map((t) => (t.from[0] === c && t.from[1] === c) || (t.to[0] === c && t.to[1] === c))).toEqual([true, true]);
    // The outside of the corner is seen: a 92LTX, no 194
    expect(posts194(v)).toEqual([]);
    expect(posts(v)).toEqual([{ qty: 1, H: 2526 }]);
    // Each frame reaches past the wall's end to the corner point, its rails stopping where the 92LTX's leg ends (X7)
    const [pa, pb] = production(v, RULES, '').pieces;
    expect([pa.corners, pb.corners]).toEqual([
      { from: true, to: false },
      { from: true, to: false },
    ]);
    expect([pa.railStart, pb.railStart]).toEqual([37, 37]);
    // The 92LTX holds the corner end: one 520 left on each (X2)
    expect(pa.parts.loose.filter(([x]) => x === '520' || x === 'kobling-tbd').reduce((a, [, q]) => a + q, 0)).toBe(1);
  });

  it('a T in the system wall: two inner corners, one on each side of the stem', () => {
    let v = createVariant('A', { width: 6, depth: 4, type: 'row' });
    v = paintWalls(v, [3, 0], [3, 2]);
    const stem = v.walls.find((x) => x.from[0] === 3 && x.to[0] === 3)!;
    const down = stem.to[1] > stem.from[1];
    v = withOnWall(v, [
      frame('l', 'side-back', 2, 1),
      frame('r', 'side-back', 3, 1),
      frame('sl', stem.id, down ? 0 : 1, 1, { side: down ? -1 : 1 }),
      frame('sr', stem.id, down ? 0 : 1, 1, { side: down ? 1 : -1 }),
    ]);
    expect(posts194(v)).toHaveLength(2);
  });

  it('frames of unequal height are joined too, on a 194 as tall as the lower one: no X10 move', () => {
    const v = on(CORNER, [frame('t1', 'side-back', 0, 2), frame('t2', 'side-left', 0, 1, { height: 2 })]);
    expect(posts194(v)).toEqual([{ p: [MOUNT_OFFSET, MOUNT_OFFSET], H: 2000, floor: true }]);
    expect(placeFrames(v, RULES).every((f) => f.shift === 0)).toBe(true);
  });

  it('a frame left alone in the corner stops short of it again, and a free run meeting a frame’s end joins it on a 194', () => {
    const v = settleCorners(removeTextile(inner(), 't2'));
    expect(v.textiles[0].from).toEqual([0.015, MOUNT_OFFSET]);
    // A free-standing run from the frame's end at the corner, out into the stand: a 194, not stopped (X11)
    const p = [MOUNT_OFFSET, MOUNT_OFFSET] as [number, number];
    const w = { ...inner(), textiles: [inner().textiles[0], { id: 'f', from: p, to: [MOUNT_OFFSET, 2] as [number, number] }] };
    expect(joinedEnds(w).get('f')?.from).toBeDefined();
    expect(production(w, RULES, '').pieces.find((x) => x.textileId === 'f')!.trim).toEqual({ from: 20, to: 0 });
    expect(posts194(w)).toHaveLength(1);
  });
});

describe('Grips on frames on system walls (X12, M6)', () => {
  const lone = () => on(CORNER, [frame('t1', 'side-back', 0, 2), frame('t2', 'side-left', 1, 1)]);
  const end = (v: Variant, id: string, at: 'from' | 'to') => {
    const t = v.textiles.find((x) => x.id === id)!;
    // The run end nearest the corner (0,0)
    const near = Math.hypot(...t.from) < Math.hypot(...t.to) ? 'from' : 'to';
    return at === 'from' ? near : near === 'from' ? 'to' : 'from';
  };

  it('an end dragged into the corner meets the other frame on a 194; dragged out it is free again', () => {
    const v = lone();
    expect(joined(v)).toEqual([]);
    const r = stretchFrame(v, RULES, 't2', end(v, 't2', 'from'), 1);
    if (!('v' in r)) throw new Error(r.error.kode);
    expect(wallTextiles(r.v).find((t) => t.id === 't2')).toMatchObject({ from: 0, width: 2 });
    expect(joined(r.v)).toEqual([[MOUNT_OFFSET, MOUNT_OFFSET]]);
    const back = stretchFrame(r.v, RULES, 't2', end(r.v, 't2', 'from'), -1);
    if (!('v' in back)) throw new Error(back.error.kode);
    expect(joined(back.v)).toEqual([]);
    expect(wallTextiles(back.v).find((t) => t.id === 't2')).toMatchObject({ from: 1, width: 1 });
  });

  it('an end stops at what is in the way and at the minimum width, and says why', () => {
    const v = lone();
    // X19: with Fri past the wall's end into the aisle it cannot go; in whole metres it stands gross, flush with the end
    // post at the stand's edge (the 20 mm Flex builds with)
    expect(stretchFrame(v, RULES, 't1', end(v, 't1', 'to'), 5, 'free')).toHaveProperty('error');
    const gross = stretchFrame(v, RULES, 't1', end(v, 't1', 'to'), 5);
    if ('error' in gross) throw new Error(gross.error.kode);
    expect(r3(wallTextiles(gross.v).find((t) => t.id === 't1')!.from + wallTextiles(gross.v).find((t) => t.id === 't1')!.width)).toBe(6.035);
    expect(stretchFrame(v, RULES, 't2', end(v, 't2', 'to'), -1)).toHaveProperty('error');
  });

  it('«Fyll ledig vegg» fills into the corner where a frame stands on the other wall (X7)', () => {
    const v = fillTextile(lone(), RULES, 't2');
    expect(wallTextiles(v).find((t) => t.id === 't2')).toMatchObject({ from: 0, width: 4 });
    expect(joined(v)).toHaveLength(1);
  });
});

describe('A free-standing run drawn to a frame’s end (X11, X23, M4)', () => {
  it('drawn from the wall’s line where the frame’s span ends, at a right angle: it stays as drawn and meets it on a 194', () => {
    const v = on(CORNER, [frame('t1', 'side-back', 1, 2)]);
    const r = drawTextile(v, RULES, [3, 0], [3, 2], { x: 3.1, y: 1 });
    if (!('free' in r)) throw new Error('error' in r ? r.error.kode : 'mounted');
    const f = r.v.textiles.find((t) => t.id === r.free.id)!;
    // Nothing moved: the grid is only a drawing aid (Bjørn 8.12.2026)
    expect(f.from).toEqual([3, 0]);
    expect(joinedEnds(r.v).get(r.free.id)?.from).toBeDefined();
    // The 194 on the frame's centre line, the run reaching past the wall's line to its face
    expect(posts194(r.v)).toEqual([{ p: [3, MOUNT_OFFSET], H: 2540, floor: undefined }].map(({ floor: _f, ...x }) => x));
    const P = production(r.v, RULES, '');
    expect(P.free[0]).toMatchObject({ start: (MOUNT_OFFSET + 0.02) * 1000, length: 2000 - 20 - MOUNT_OFFSET * 1000 - 20 });
    // The frame reaches on to the post's face: its drawn span 1–3, the post 20 short of the end
    expect(P.pieces[0].W).toBe(2000 - 20 - 20);
  });
});

describe('A free-standing run against a wall meets a frame on it (X7, X11)', () => {
  // Corner stand: left wall (0,0)–(0,4). A run from the wall out into the stand at y = 2, a frame on the face below it
  const run = { id: 'f', from: [0, 2], to: [3, 2] } as Textile;
  const below = () => on(CORNER, [frame('l', 'side-left', 2, 2)]);
  const above = () => on(CORNER, [frame('l', 'side-left', 0, 2)]);

  it('the frame there first, the run drawn from the wall: they meet on a 194 at the frame’s end, nothing moved', () => {
    const v = below();
    const r = drawTextile(v, RULES, [0, 2], [3, 2], { x: 1, y: 2.1 });
    if (!('free' in r)) throw new Error('error' in r ? r.error.kode : 'mounted');
    const f = r.v.textiles.find((t) => t.id === r.free.id)!;
    expect(f.from).toEqual([0, 2]);
    expect(joinedEnds(r.v).get(r.free.id)?.from).toBeDefined();
    expect(posts194(r.v)).toHaveLength(1);
  });

  it('the run there first, the frame drawn after, below or above it: joined where they were drawn', () => {
    for (const v of [below(), above()]) {
      const x = { ...v, textiles: [...v.textiles, run] };
      expect(joinedEnds(x).get('f')?.from).toBeDefined();
      expect(posts194(x)).toEqual([{ p: [MOUNT_OFFSET, 2], H: 2540 }]);
    }
  });

  it('a run that ends in the middle of a frame is a T: it stops at the frame’s face (X11)', () => {
    const v = on(CORNER, [frame('l', 'side-left', 1, 2)]);
    const x = { ...v, textiles: [...v.textiles, run] };
    expect(joinedEnds(x).get('f')?.from).toBeUndefined();
    expect(posts194(x)).toEqual([]);
  });
});

describe('A joined free-standing corner dragged onto system walls (X13, M4)', () => {
  const free = (id: string, from: [number, number], to: [number, number]) => ({ id, from, to }) as Textile;

  it('into a corner of system walls: the magnet takes the group, both arms are mounted and stay joined on a 194', () => {
    const v = { ...createVariant('A', CORNER), textiles: [free('a', [1, 1], [3.25, 1]), free('b', [1, 1], [1, 3])] };
    const r = groupMountDrag(v, RULES, 'a', -0.75, -0.75);
    if (!r || 'error' in r) throw new Error(r ? r.error.kode : 'not caught');
    expect(wallTextiles(r.v).map((t) => [t.id, t.wallId, t.from, t.width])).toEqual([
      ['a', 'side-back', 0, 2],
      ['b', 'side-left', 0, 2],
    ]);
    expect(joined(r.v)).toEqual([[MOUNT_OFFSET, MOUNT_OFFSET]]);
    expect(posts194(r.v)).toHaveLength(1);
  });

  it('one arm along a wall: it is mounted, the other stands out into the stand and meets it at its end', () => {
    const v = { ...createVariant('A', CORNER), textiles: [free('a', [2, 1], [4, 1]), free('b', [2, 1], [2, 3])] };
    const r = groupMountDrag(v, RULES, 'b', 0, -0.75);
    if (!r || 'error' in r) throw new Error(r ? r.error.kode : 'not caught');
    const x = r.v;
    expect(wallTextiles(x).map((t) => [t.id, t.from, t.width])).toEqual([['a', 2, 2]]);
    const b = x.textiles.find((t) => t.id === 'b')!;
    expect(joinedEnds(x).get('b')?.from).toBeDefined();
    // Its length kept: the whole group moved across with the magnet
    expect(Math.abs(b.to[1] - b.from[1])).toBeCloseTo(2, 6);
    expect(posts194(x)).toHaveLength(1);
  });

  it('a U into a niche: the magnet takes both arms onto their walls and the back gets the niche’s width (Bjørn 22.11.2026)', () => {
    const niche = paintWalls(createVariant('A', CORNER), [2, 0], [2, 2]);
    // 1.75 wide, the niche 2: the right arm is caught by the inner wall on its own, the back stretches
    const v = { ...niche, textiles: [free('a', [0.5, 0.5], [2.25, 0.5]), free('b', [0.5, 0.5], [0.5, 1.5]), free('c', [2.25, 0.5], [2.25, 1.5])] };
    const r = groupMountDrag(v, RULES, 'a', -0.5, -0.5);
    if (!r || 'error' in r) throw new Error(r ? r.error.kode : 'not caught');
    const inner = niche.walls.find((w) => w.from[0] === 2)!.id;
    expect(wallTextiles(r.v).map((t) => [t.id, t.wallId, t.from, t.width])).toEqual([
      ['a', 'side-back', 0, 2],
      ['b', 'side-left', 0, 1],
      ['c', inner, 0, 1],
    ]);
    expect(joined(r.v)).toHaveLength(2);
    expect(posts194(r.v)).toHaveLength(2);
    // 2.25 wide, past the inner wall: the right arm goes onto the face inside the niche, the back shortens
    const wide = { ...niche, textiles: [free('a', [0.5, 0.5], [2.75, 0.5]), free('b', [0.5, 0.5], [0.5, 1.5]), free('c', [2.75, 0.5], [2.75, 1.5])] };
    const w = groupMountDrag(wide, RULES, 'a', -0.5, -0.5);
    if (!w || 'error' in w) throw new Error(w ? w.error.kode : 'not caught');
    expect(wallTextiles(w.v).map((t) => [t.id, t.wallId, t.from, t.width])).toEqual(wallTextiles(r.v).map((t) => [t.id, t.wallId, t.from, t.width]));
  });

  it('out of the magnet it is not caught, and a single run is mountDrag’s', () => {
    const v = { ...createVariant('A', CORNER), textiles: [free('a', [2, 1], [4, 1]), free('b', [2, 1], [2, 3])] };
    expect(groupMountDrag(v, RULES, 'a', 0, -0.25)).toBeNull();
    const one = { ...createVariant('A', CORNER), textiles: [free('a', [2, 1], [4, 1])] };
    expect(groupMountDrag(one, RULES, 'a', 0, -0.75)).toBeNull();
  });
});

describe('A corner on walls dragged off them takes the group with it (X13, M4)', () => {
  it('a frame in a wall corner dragged out past the magnet: both arms come off, still joined, now at a 92LTX', () => {
    const v = on(CORNER, [frame('a', 'side-back', 0, 2), frame('b', 'side-left', 0, 2)]);
    const r = unmountDrag(v, RULES, 'a', 1, 1);
    if (!r || 'error' in r) throw new Error(r ? r.error.kode : 'held');
    expect(wallTextiles(r.v)).toEqual([]);
    const [a, b] = ['a', 'b'].map((id) => r.v.textiles.find((t) => t.id === id)!);
    expect(a.from).toEqual(b.from);
    // Free-standing with textile on both faces, the same height: a seamless corner seen from outside too (X7)
    expect(cornerEnds(r.v).get('a')?.from).toBeDefined();
    // Each spans what it did on the wall: from the corner to the post its span ended at
    expect(Math.hypot(a.to[0] - a.from[0], a.to[1] - a.from[1])).toBeCloseTo(2 - MOUNT_OFFSET, 6);
    expect(posts194(r.v)).toHaveLength(0);
    expect(posts(r.v)[0].qty).toBe(1);
  });

  it('a frame with a free-standing arm at its end: the arm comes along', () => {
    const v = on(CORNER, [frame('a', 'side-back', 2, 2)]);
    // Drawn from the back wall's line where the frame's span starts
    const w = { ...v, textiles: [...v.textiles, { id: 'f', from: [2, 0], to: [2, 2] } as Textile] };
    const r = unmountDrag(w, RULES, 'a', 0, 1);
    if (!r || 'error' in r) throw new Error(r ? r.error.kode : 'held');
    const f = r.v.textiles.find((t) => t.id === 'f')!;
    // On to where the frame's centre line ends now, a metre out
    expect(f.from).toEqual([2, MOUNT_OFFSET + 1]);
    expect(joinedEnds(r.v).get('f')?.from).toBeDefined();
  });

  it('within the magnet it is held on the wall', () => {
    const v = on(CORNER, [frame('a', 'side-back', 0, 2), frame('b', 'side-left', 0, 2)]);
    expect(unmountDrag(v, RULES, 'a', 0, 0.25)).toBeNull();
  });
});

describe('The whole corner follows a drag of any arm (X13, M4)', () => {
  const withArm = () => {
    const v = on(CORNER, [frame('a', 'side-back', 2, 2)]);
    // Drawn from the back wall's line where the frame's span starts
    const end: [number, number] = [2, 0];
    return { v: { ...v, textiles: [...v.textiles, { id: 'f', from: end, to: [2, 2] } as Textile] }, end };
  };

  it('the free-standing arm dragged along the wall: the frame slides along it, joined', () => {
    const { v, end } = withArm();
    const r = moveCornerGroup(v, RULES, 'f', 1, 0);
    if (!r || 'error' in r) throw new Error(r ? r.error.kode : 'null');
    expect(wallTextiles(r.v).find((t) => t.id === 'a')).toMatchObject({ from: 3, width: 2 });
    expect(r.v.textiles.find((t) => t.id === 'f')!.from).toEqual([end[0] + 1, end[1]]);
    expect(joinedEnds(r.v).get('f')?.from).toBeDefined();
  });

  it('the arm dragged out from the wall within the magnet: held; past it the frame comes off with it', () => {
    const { v } = withArm();
    expect(moveCornerGroup(v, RULES, 'f', 0, 0.25)).toBeNull();
    const r = moveCornerGroup(v, RULES, 'f', 0, 1);
    if (!r || 'error' in r) throw new Error(r ? r.error.kode : 'null');
    expect(wallTextiles(r.v)).toEqual([]);
    expect(joinedEnds(r.v).get('a')?.from ?? joinedEnds(r.v).get('a')?.to).toBeDefined();
  });

  it('a group past the wall’s end has no room and says so', () => {
    const { v } = withArm();
    expect(moveCornerGroup(v, RULES, 'f', 3, 0)).toHaveProperty('error');
  });
});

describe('A room moved takes its frames along, and leaves nothing behind (X13, R5)', () => {
  // Bjørn 22.11.2026: a 1 × 1 bakrom in the stand's corner, a frame on its front side and one on the left stand wall
  // meeting it on a 194; the room moved, a third textile wall turned up that was never drawn
  const start = () => {
    const v = addDefaultRoom(createVariant('A', { width: 4, depth: 3, type: 'corner', cornerSide: 'right' }), DOOR)!;
    const front = v.walls.find((w) => !w.id.startsWith('side-') && Math.abs(w.from[1] - 1) < 1e-9 && Math.abs(w.to[1] - 1) < 1e-9)!;
    return withOnWall(v, [frame('r', front.id, 0, 1, { side: front.to[0] > front.from[0] ? 1 : -1 }), frame('l', 'side-left', 1, 2)]);
  };

  it('each textile wall is there once, and the room’s frame goes with it', () => {
    const v = start();
    expect(joinedEnds(v).get('r')).toBeDefined();
    for (const [dx, dy] of [
      [1, 1],
      [2, 0],
      [0, 1],
    ]) {
      const x = moveRoom(v, RULES, v.rooms[0].id, dx, dy)!;
      expect(x.textiles.map((t) => t.id).sort()).toEqual(['l', 'r']);
      expect(
        wallTextiles(x)
          .map((t) => t.id)
          .sort(),
      ).toEqual(['l', 'r']);
      // The frame on the stand wall stays as it stands, its end free where the room was
      expect(x.textiles.find((t) => t.id === 'l')).toEqual(v.textiles.find((t) => t.id === 'l'));
      expect(joinedEnds(x).get('l')?.to ?? joinedEnds(x).get('l')?.from).toBeUndefined();
    }
  });
});
