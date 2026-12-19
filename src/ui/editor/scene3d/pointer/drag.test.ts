// The release in 3D (Bjørn 9.11.2026): a click selects what was pressed, a drag never counts as a click, so moving a
// shelf, a frame or a decal leaves the selection (and the drawer) as it was.
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { paintWalls } from '../../../../domain/edit';
import { addFreeTextile } from '../../../../domain/textile/free';
import { freeTextiles } from '../../../../domain/textile/mounts';
import { addShelfRow } from '../../../../domain/shelves/edit';
import { wallHeight } from '../../../../rules/rules';
import { calc } from '../../../../calc/calc';
import { setWallTop } from '../../../../domain/raise';
import { sceneGrips } from '../grips';
import { createVariant } from '../../../../domain/variant';
import { current } from '../../../grunnlag';
import type { PlanSelection } from '../../plan/selection';
import { endDrag, hoverCursor, moveDrag, startDrag, type Drag, type PointerProps } from './drag';
import type { Hit, SceneHits } from './hits';

const v = addShelfRow(createVariant('A', { width: 6, depth: 3, type: 'row' }), current().rules, 'side-back', 1, 2, 1).v;
const wall = v.walls.find((x) => x.id === 'side-back')!;
const props = (selection: PlanSelection = {}) => {
  const onSelect = vi.fn();
  const P: PointerProps = { v, selection, onSelect, onEdit: vi.fn(), onCheckpoint: vi.fn(), onToast: vi.fn(), motifs: [], fine: false, free: false };
  return { P, onSelect };
};
const hits = { toModel: (p: THREE.Vector3) => p, faceOf: () => null } as unknown as SceneHits;
const at = (pick: Partial<Hit>): Hit => ({ ...pick, point: new THREE.Vector3() }) as Hit;
const shelfDrag = (moved: boolean, copy: boolean): Drag => ({
  kind: 'shelf',
  shelf: v.shelves![0],
  ids: ['h1', 'h2'],
  w: wall,
  s: 1,
  t0: 0,
  h0: 0,
  moved,
  copy: copy ? v : null,
  follow: false,
});

describe('release in 3D', () => {
  it('a click on a shelf selects it', () => {
    const { P, onSelect } = props();
    endDrag(P, hits, shelfDrag(false, false), at({ shelfId: 'h1' }), true);
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ wallId: 'side-back', shelfId: 'h1' }));
  });

  it('a click on a textile wall on foot plates selects it, with the face pressed', () => {
    const f = addFreeTextile(v, current().rules, [1, 2], [3, 2]);
    if ('error' in f) throw new Error(f.error.kode);
    const onSelect = vi.fn();
    const P: PointerProps = { ...props().P, v: f.v, onSelect };
    endDrag(P, hits, { kind: 'free', id: f.id, p0: { x: 0, y: 0 }, v0: f.v, moved: false, loose: false } as Drag, at({ textileId: f.id }), true);
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ textileId: f.id }));
  });

  it('a shelf dragged (moved or copied) selects nothing', () => {
    for (const copy of [false, true]) {
      const { P, onSelect } = props();
      endDrag(P, hits, shelfDrag(true, copy), at({ shelfId: 'h1' }), false);
      expect(onSelect).not.toHaveBeenCalled();
    }
  });

  it('a drag that came back to where it started is still a drag', () => {
    const { P, onSelect } = props();
    endDrag(P, hits, shelfDrag(true, false), at({ shelfId: 'h1' }), true);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('a frame or decal dragged selects nothing', () => {
    const decor: Drag = { kind: 'decor', item: { foil: {} as never }, w: wall, s: 1, t0: 0, h0: 0, moved: true };
    const { P, onSelect } = props();
    endDrag(P, hits, decor, at({ foilId: 'x' }), false);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('an orbit is not a click: the wall under it stays unselected', () => {
    const { P, onSelect } = props({ objectId: 'o1' });
    endDrag(P, hits, { kind: 'orbit' }, at({ wallId: 'side-back' }), false);
    expect(onSelect).not.toHaveBeenCalled();
    endDrag(P, hits, { kind: 'orbit' }, at({ wallId: 'side-back' }), true);
    expect(onSelect).toHaveBeenCalledWith({ wallId: 'side-back', side: undefined });
  });
});

describe('Disker og podier in 3D (K18)', () => {
  // A podium 1000 × 1000 at CC 500 in the middle of the stand: world origin is the stand's middle
  const pv = {
    ...createVariant('A', { width: 6, depth: 3, type: 'row' }),
    walls: [],
    objects: [
      {
        kind: 'podium' as const,
        id: 'p',
        product: '6571',
        x: 3,
        y: 1.5,
        rot: 0,
        sections: [{ x: [-500, 500] as [number, number], z: [-500, 500] as [number, number], h: 500, shelves: [250] }],
      },
    ],
  };
  const hit = (y: number): Hit => ({ objectId: 'p', point: new THREE.Vector3(0.2, y, 0.1) }) as Hit;
  const P = {
    v: pv,
    selection: { objectId: 'p' },
    onSelect: vi.fn(),
    onEdit: vi.fn(),
    onCheckpoint: vi.fn(),
    onToast: vi.fn(),
    motifs: [],
    fine: false,
    free: false,
  } as unknown as PointerProps;
  it('pressed on its top it moves, as anywhere on it (Bjørn 29.11.2026: grips only on what is chosen)', () => {
    const h = { onFloor: () => ({ x: 3, y: 1.5 }) } as unknown as SceneHits;
    expect(startDrag(P, h, hit(0.52), {} as PointerEvent).kind).toBe('object');
    expect(hoverCursor(pv, hit(0.52))).toBe('move');
  });
  it('its height grip dragged up and down snaps to the grid, from the sketch at the press', () => {
    const edits: ((v: typeof pv) => typeof pv)[] = [];
    const Q = { ...P, onEdit: (fn: (v: typeof pv) => typeof pv) => edits.push(fn) } as unknown as PointerProps;
    const grip = sceneGrips(pv, calc(pv, current().grunnlag).built, { objectId: 'p' }).find((g) => g.kind === 'height')!;
    let y = grip.y;
    const h = { onUpright: () => y } as unknown as SceneHits;
    const d = startDrag(Q, h, hit(0.52), {} as PointerEvent, grip);
    expect(d.kind).toBe('height');
    y = grip.y - 0.3;
    moveDrag(Q, h, d as Exclude<Drag, { kind: 'orbit' }>, {} as PointerEvent);
    y = grip.y + 0.2;
    moveDrag(Q, h, d as Exclude<Drag, { kind: 'orbit' }>, {} as PointerEvent);
    const [low, high] = edits.map((f) => f(pv).objects[0].sections![0]);
    expect(low.h).toBe(250);
    expect(low.shelves).toBeUndefined();
    // Up again before the release: the shelf the lower height took is back
    expect(high).toMatchObject({ h: 750, shelves: [250] });
  });
});

describe('grips in 3D (Bjørn 15.11.2026)', () => {
  // A free inner wall chosen: its end grips at the top of the wall; dragging one stores what the plan's grip stores
  const free = paintWalls(createVariant('A', { width: 6, depth: 4, type: 'row' }), [3, 1], [3, 3]);
  const id = free.walls.find((w) => !w.id.startsWith('side'))!.id;

  it('shows the grips of what is chosen at the height of what they move', () => {
    const g = sceneGrips(free, calc(free, current().grunnlag).built, { wallId: id });
    expect(g.map((x) => [x.at, x.y])).toEqual([
      [[3, 1], wallHeight()],
      [[3, 3], wallHeight()],
      // The turn grip of a wall standing free (Byggeregel M6); the move grip is the wall itself
      [[3.25, 3.25], wallHeight()],
      // Its height grip on the middle of its top (V19)
      [[3, 2], wallHeight()],
    ]);
  });

  it('on a raised wall the grips stand on its top as built, not at the wall height', () => {
    const raised = setWallTop(free, id, 3040, current().rules);
    const g = sceneGrips(raised, calc(raised, current().grunnlag).built, { wallId: id });
    expect(g.map((x) => x.y)).toEqual([0, 0, 0, 0].map(() => wallHeight() + 0.5));
  });

  it('a grip dragged stores the plan grip live, and the toast on release', () => {
    let after = free;
    const P: PointerProps = {
      v: free,
      selection: { wallId: id },
      onSelect: vi.fn(),
      onEdit: (fn) => (after = fn(after)),
      onCheckpoint: vi.fn(),
      onToast: vi.fn(),
      motifs: [],
      fine: false,
      free: false,
    };
    const floor = (x: number, y: number) => ({ onFloor: () => ({ x, y }) }) as unknown as SceneHits;
    const grip = sceneGrips(free, calc(free, current().grunnlag).built, { wallId: id })[1];
    const d = startDrag(P, floor(3, 3), null, {} as PointerEvent, grip);
    expect(d.kind).toBe('grip');
    moveDrag(P, floor(3, 3.9), d as Exclude<Drag, { kind: 'orbit' }>, { shiftKey: false } as PointerEvent);
    expect(after.walls.find((w) => w.id === id)!.to).toEqual([3, 4]);
    // Past the stand: stops at the edge, nothing to tell
    moveDrag(P, floor(3, 6), d as Exclude<Drag, { kind: 'orbit' }>, { shiftKey: false } as PointerEvent);
    expect(after.walls.find((w) => w.id === id)!.to).toEqual([3, 4]);
    endDrag(P, floor(3, 6), d, null, false);
    expect(P.onToast).not.toHaveBeenCalled();
  });
});

describe('takdrager in 3D (Byggeregel T8)', () => {
  it('a click on a drawn takdrager selects it; a drag of it does not', () => {
    const { P, onSelect } = props();
    endDrag(P, hits, { kind: 'orbit' }, at({ beamId: 'td1' }), true);
    expect(onSelect).toHaveBeenCalledWith({ beamId: 'td1' });
    const moved = props();
    const d: Drag = { kind: 'beam', id: 'td1', p0: { x: 0, y: 0 }, v0: v, delta: '1,0', horizontal: true, moved: true, y: 2.5 };
    endDrag(moved.P, hits, d, at({ beamId: 'td1' }), false);
    expect(moved.onSelect).not.toHaveBeenCalled();
  });
});

describe('a free-standing textile wall dragged in 3D, as in the plan (Bjørn 21.11.2026)', () => {
  const r = addFreeTextile(createVariant('A', { width: 6, depth: 4, type: 'row' }), current().rules, [1, 2], [3, 2]);
  if ('error' in r) throw new Error(r.error.kode);
  const floor = (x: number, y: number) => ({ onFloor: () => ({ x, y }), toModel: (p: THREE.Vector3) => p, faceOf: () => null }) as unknown as SceneHits;
  it('moves it on the floor, 250 with Fin, and a drag selects nothing', () => {
    let out = r.v;
    const P: PointerProps = {
      v: r.v,
      selection: {},
      onSelect: vi.fn(),
      onEdit: (fn) => (out = fn(out)),
      onCheckpoint: vi.fn(),
      onToast: vi.fn(),
      motifs: [],
      fine: true,
      free: false,
    };
    const d = startDrag(P, floor(2, 2), at({ textileId: r.id }), { altKey: false } as PointerEvent);
    expect(d.kind).toBe('free');
    moveDrag(P, floor(2, 2.25), d as Exclude<Drag, { kind: 'orbit' }>, { shiftKey: false } as PointerEvent);
    expect(freeTextiles(out)[0].from).toEqual([1, 2.25]);
    endDrag(P, floor(2, 2.25), d, at({ textileId: r.id }), false);
    expect(P.onSelect).not.toHaveBeenCalled();
  });
});

describe('a textile door chosen in 3D (Byggeregel X21, Bjørn 16.12.2026)', () => {
  it('its move grip stands at the top of the opening, under its height grip: a press on the height grip raises it', async () => {
    const { placeTextileDoor } = await import('../../../../domain/textile/door');
    const island = createVariant('A', { width: 10, depth: 8, type: 'island' });
    const r = placeTextileDoor({ ...island, textiles: [{ id: 'f1', from: [1, 2], to: [5, 2] }] }, current().rules, 'f1', [2.5, 2.1], 'metre');
    if ('error' in r) throw new Error(r.error.kode);
    const grips = sceneGrips(r.v, calc(r.v, current().grunnlag).built, { textileDoorId: r.door, face: 'a' });
    const move = grips.find((g) => g.kind !== 'height' && g.on.type === 'door')!;
    const height = grips.find((g) => g.kind === 'height')!;
    // The door at the standard height: the height grip on its top, the move grip under the header
    expect(height.y).toBe(wallHeight());
    expect(move.y).toBeLessThan(height.y - 0.3);
    expect(move.at).toEqual(height.at);
  });
});
