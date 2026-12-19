// Velg in the 3D view, as in the plan: a press picks what to drag (a grip of what is chosen, its height grip, decor or a
// shelf on its face, furniture and counters, a room, an inner wall, a free-standing textile wall), a move drags it, a
// release drops it or, without moving, selects what was pressed. Anything else orbits
// the camera. A click is a click, a drag is never one (Bjørn 9.11.2026): letting go after a drag (or an orbit) leaves the
// selection as it was, so the drawer does not open when something is only moved.
import type { EditFns } from '../../editFns';
import { moduleMovedBy } from '../../../../domain/grid';
import { moveFoilBy } from '../../../../domain/decor';
import { canMoveWall } from '../../../../domain/edit';
import { sideOf, type FaceSide } from '../../../../domain/faces';
import { moveObject } from '../../../../domain/objects';
import type * as THREE from 'three';
import { faceOfPoint } from '../../../../domain/textile/free';
import { moveTextileBy } from '../../../../domain/textile/inFrame';
import { dragShelves, placeShelves } from '../../../../domain/shelves/edit';
import { shelfHeight, shelfRow, shelvesOf } from '../../../../domain/shelves/model';
import type { Foil, Motif, Point, Shelf, TextileWall, Variant, Wall } from '../../../../domain/types';
import { dragGrip, type GripOn } from '../../plan/grips';
import { gripWorld, type SceneGrip } from '../grips';
import { dragHeight, heightOf, type HeightOn } from '../../plan/heightGrips';
import { fineKeys } from '../../fineKeys';
import {
  dragBeam,
  dragFreeTextile,
  dragRoom,
  dragWall,
  dropObject,
  dropRoom,
  roomDrag,
  wallDrag,
  type FreeDrag,
  type RoomDrag,
  type WallDrag,
} from '../../drag';
import { standardRuns } from '../../../../calc/beams/beams';
import { current } from '../../../grunnlag';
import { findMotif } from '../../../motifs';
import { chosenShelves, type PlanSelection } from '../../plan/selection';
import { clickSelection } from '../../plan/pointer/click';
import type { Hit, SceneHits } from './hits';
import { freeTextiles, onCounterOf, wallTextiles } from '../../../../domain/textile/mounts';

/** What the 3D view hands the pointer: the model now, and how to change it. */
export interface PointerProps extends EditFns {
  v: Variant;
  selection: PlanSelection;
  onSelect: (s: PlanSelection) => void;
  onToast: (text: string) => void;
  motifs: Motif[];
  /** «Fin» on (ui/editor/fine.tsx): a room moves and stretches in 250, as with Shift. */
  fine: boolean;
  /** «Fri» on (ui/editor/fine.tsx): a textile wall's end grip in 10 mm, a cut, as with Alt. */
  free: boolean;
  /** The drawer is open: a click on what is chosen keeps it (clickSelection). */
  drawerOpen?: boolean;
}

export type Drag =
  | { kind: 'orbit' }
  | { kind: 'object'; id: string; start: { x: number; y: number }; off: { x: number; y: number }; moved: boolean }
  | ({ kind: 'wall'; moved: boolean } & WallDrag)
  /** A free-standing textile wall, as in the plan (freeMove): with its group, onto a system wall mounted (M2, X13). */
  | ({ kind: 'free'; moved: boolean } & FreeDrag)
  /** A drawn takdrager moved as in the plan (pointer/beam.ts), on a level plane at its height `y`. */
  | ({ kind: 'beam'; moved: boolean; y: number } & WallDrag)
  /** A room: moved, or one side dragged. Tracked on a level plane at the height it was grabbed. */
  | ({ kind: 'room'; y: number } & RoomDrag)
  /** A textile or foil dragged on its face: deltas from where it was grabbed (t along the wall, h up). */
  | { kind: 'decor'; item: { textile: TextileWall } | { foil: Foil }; w: Wall; s: FaceSide; t0: number; h0: number; moved: boolean }
  /** A shelf dragged on its face: up and down in 50 mm steps, sideways felt by felt (as in the wall drawer). `follow`: the
   *  shelves were chosen at the press, so the choice goes over to the copies. */
  | { kind: 'shelf'; shelf: Shelf; ids: string[]; w: Wall; s: FaceSide; t0: number; h0: number; moved: boolean; copy: Variant | null; follow: boolean }
  /** A grip of what is chosen (scene3d/grips.ts), on a level plane at its height, from the sketch at the press: what the
   *  plan's grip stores, shown live; `error`/`toast` told on release. */
  | { kind: 'grip'; on: GripOn; p0: Point; y: number; v0: Variant; moved: boolean; error?: string; toast?: string }
  /** The height grip of what is chosen (plan/heightGrips.ts: a textile wall, a section of Disker og podier, a system
   *  wall) dragged up
   *  and down on an upright plane through it, from the sketch at the press, in its steps, shown live. Dragging the
   *  thing itself always moves it (Bjørn 29.11.2026). */
  | { kind: 'height'; on: HeightOn; h0: number; y0: number; at: THREE.Vector3; v0: Variant; moved: boolean };

/** Pointer moves under this many px are a click. */
export const CLICK_PX = 4;

/** What a press on `hit` starts dragging; orbit when it is nothing that moves. */
export function startDrag(P: PointerProps, hits: SceneHits, hit: Hit | null, e: PointerEvent, grip?: SceneGrip | null): Drag {
  if (grip?.kind === 'height') {
    const at = gripWorld(P.v, grip);
    return { kind: 'height', on: grip.height, h0: heightOf(P.v, grip.height), y0: hits.onUpright(e, at) ?? grip.y, at, v0: P.v, moved: false };
  }
  if (grip) {
    const q = hits.onFloor(e, grip.y);
    if (q) return { kind: 'grip', on: grip.on, p0: [q.x, q.y], y: grip.y, v0: P.v, moved: false };
  }
  const deco = hit?.textileId ? wallTextiles(P.v).find((x) => x.id === hit.textileId) : hit?.foilId ? P.v.foils.find((x) => x.id === hit.foilId) : undefined;
  const w = deco && P.v.walls.find((x) => x.id === deco.wallId);
  const sh = hit?.shelfId ? shelvesOf(P.v).find((x) => x.id === hit.shelfId) : undefined;
  const sw = sh && P.v.walls.find((x) => x.id === sh.wallId);
  if (sh && sw) {
    const s = sideOf(P.v, sh);
    const q = hits.onFace(e, sw, s);
    // The chosen shelves go with it when it is one of them, else its row (Bjørn 9.11.2026)
    const chosen = chosenShelves(P.v, P.selection);
    const follow = chosen.includes(sh.id);
    const ids = follow ? chosen : shelfRow(P.v, sh.id).map((x) => x.id);
    // Alt (Option) held: copies go where it is dragged, and the shelves stay (from the sketch at the press)
    if (q) return { kind: 'shelf', shelf: sh, ids, w: sw, s, t0: q.t, h0: q.h, moved: false, copy: e.altKey ? P.v : null, follow };
  }
  if (deco && w) {
    const s = sideOf(P.v, deco);
    const q = hits.onFace(e, w, s);
    if (q) return { kind: 'decor', item: 'from' in deco ? { textile: deco } : { foil: deco }, w, s, t0: q.t, h0: q.h, moved: false };
  } else if (hit?.objectId) {
    const o = P.v.objects.find((x) => x.id === hit.objectId);
    const q = hits.onFloor(e);
    if (o && q) return { kind: 'object', id: o.id, start: { x: o.x, y: o.y }, off: { x: q.x - o.x, y: q.y - o.y }, moved: false };
  } else if (onFeet(P.v, hit)) {
    const q = hits.onFloor(e);
    // «Løsne» on it, or Alt held: alone, out of its group (M5), as in the plan
    const loose = e.altKey || (!!P.selection.loose && P.selection.textileId === hit!.textileId);
    if (q) return { kind: 'free', id: hit!.textileId!, p0: q, v0: P.v, moved: false, loose };
  } else if (hit?.beamId) {
    const b = P.v.innerBeams?.find((x) => x.id === hit.beamId);
    const y = hit.point.y;
    const q = hits.onFloor(e, y);
    if (b && q) return { kind: 'beam', ...wallDrag(b, q, P.v, P.fine), fineLock: P.fine, y };
  } else if (hit?.roomId) {
    // Its roof moves a room with its walls (R4); its grips resize it (R5)
    const y = hit.point.y;
    const q = hits.onFloor(e, y);
    if (q) return { kind: 'room', ...roomDrag(hit.roomId, q, P.v, P.fine), y };
  } else if (hit?.wallId) {
    const w = P.v.walls.find((x) => x.id === hit.wallId);
    const q = hits.onFloor(e);
    const loose = e.altKey || (!!P.selection.loose && P.selection.wallId === w?.id && !P.selection.textileId);
    if (w && q && canMoveWall(w)) return { kind: 'wall', ...wallDrag(w, q, P.v, P.fine), fineLock: P.fine, loose };
  }
  return { kind: 'orbit' };
}

/** The first move of a drag that edits the sketch marks the undo step; from then on it is not a click. */
function started(P: PointerProps, d: { moved: boolean }) {
  if (!d.moved) P.onCheckpoint();
  d.moved = true;
}

/** A move of a drag that has gone past the click distance. */
export function moveDrag(P: PointerProps, hits: SceneHits, drag: Exclude<Drag, { kind: 'orbit' }>, e: PointerEvent) {
  if (drag.kind === 'decor') {
    const f = hits.onFace(e, drag.w, drag.s);
    if (!f) return;
    started(P, drag);
    const { item, t0, h0 } = drag;
    const dt = f.t - t0;
    const dh = f.h - h0;
    if ('textile' in item) P.onEdit((x) => moveTextileBy(x, current().rules, item.textile, dt), false);
    else P.onEdit((x) => moveFoilBy(x, current().rules, item.foil, dt, dh, findMotif(P.motifs, item.foil.motif)?.ratio ?? 0), false);
    return;
  }
  if (drag.kind === 'shelf') {
    const f = hits.onFace(e, drag.w, drag.s);
    if (!f) return;
    started(P, drag);
    const { shelf } = drag;
    const module = moduleMovedBy(drag.w, shelf.module, f.t - drag.t0);
    const y = shelfHeight(current().rules, shelf.y + f.h - drag.h0);
    if (!drag.copy) {
      P.onEdit((x) => dragShelves(x, current().rules, shelf.id, drag.ids, module, y), false);
      return;
    }
    const r = placeShelves(drag.copy, current().rules, drag.ids, shelf.id, { wallId: shelf.wallId, s: drag.s, module, dy: y - shelf.y }, true);
    if (!r) return;
    P.onEdit(() => r.v, false);
    if (drag.follow) P.onSelect({ wallId: shelf.wallId, side: drag.s, shelfId: r.ids[drag.ids.indexOf(shelf.id)], shelfOnly: P.selection.shelfOnly });
    return;
  }
  if (drag.kind === 'height') {
    const y = hits.onUpright(e, drag.at);
    if (y === null) return;
    const k = fineKeys(e, P.fine, P.free);
    const next = dragHeight(drag.v0, drag.on, drag.h0 + y - drag.y0, k.free);
    if (!drag.moved && next === drag.v0) return;
    started(P, drag);
    P.onEdit(() => next, false);
    return;
  }
  if (drag.kind === 'grip') {
    const q = hits.onFloor(e, drag.y);
    if (!q) return;
    const k = fineKeys(e, P.fine, P.free);
    const r = dragGrip(drag.v0, drag.on, drag.p0, [q.x, q.y], k.fine, k.free);
    if (!r) return;
    started(P, drag);
    const d = drag;
    d.error = 'error' in r ? r.error : undefined;
    d.toast = 'error' in r ? undefined : r.toast;
    P.onEdit(() => ('error' in r ? d.v0 : r.v), false);
    return;
  }
  if (drag.kind === 'room') {
    const q = hits.onFloor(e, drag.y);
    // Shift held (or «Fin» on in the pill): 250 steps (Byggeregel R5)
    drag.fine = e.shiftKey || !!drag.fineLock;
    if (q) dragRoom(drag, q, P.onEdit, P.onCheckpoint);
    return;
  }
  if (drag.kind === 'beam') {
    const q = hits.onFloor(e, drag.y);
    if (!q) return;
    drag.moved = true;
    // Shift held (or «Fin» on in the pill): 50 mm across, half metres along (Byggeregler T8, T15)
    drag.fine = e.shiftKey || !!drag.fineLock;
    dragBeam(drag, q, standardRuns(drag.v0, current().rules.beam.max), P.onEdit, P.onCheckpoint);
    return;
  }
  const q = hits.onFloor(e);
  if (!q) return;
  if (drag.kind === 'free') {
    started(P, drag);
    dragFreeTextile(drag, q, P.onEdit);
  } else if (drag.kind === 'object') {
    started(P, drag);
    const d = drag;
    P.onEdit((x) => moveObject(x, current().place, d.id, q.x - d.off.x, q.y - d.off.y), false);
  } else {
    drag.moved = true;
    // Shift held (or «Fin» on in the pill): 250 steps (Byggeregel V7)
    drag.fine = e.shiftKey || !!drag.fineLock;
    dragWall(drag, q, P.onEdit, P.onCheckpoint);
  }
}

/** The textile wall on foot plates a hit is on: one pick for every textile wall, where it stands says how it moves. */
const onFeet = (v: Variant, hit: Hit | null) => (hit?.textileId ? freeTextiles(v).find((x) => x.id === hit.textileId) : undefined);

/** The release: drop what was dragged, or select what was pressed. `click`: let go within CLICK_PX of the press. */
export function endDrag(P0: PointerProps, hits: SceneHits, d: Drag | null, hit: Hit | null, click: boolean) {
  // A click selects as in the plan: a second click on what is chosen lets go of it (click.ts)
  const P = { ...P0, onSelect: (s: PlanSelection) => P0.onSelect(clickSelection(P0.selection, s, P0.drawerOpen)) };
  if (d?.kind === 'object' && d.moved) return dropObject(P.v, d.id, d.start, P.onEdit, P.onToast);
  if (d?.kind === 'room' && d.moved) return dropRoom(d, P.onEdit);
  // Mounted on a wall by the drag: the selection follows it there when it was the one chosen (X13)
  if (d?.kind === 'free' && d.moved) {
    const t = d.mounted ? wallTextiles(P.v).find((x) => x.id === d.mounted) : undefined;
    if (t && P0.selection.textileId === d.id) P0.onSelect({ wallId: t.wallId, side: sideOf(P.v, t), textileId: t.id });
    if (d.onCounter !== undefined) P.onToast(`Montert på disken${d.onCounter}`);
    return;
  }
  if (d?.kind === 'height') return;
  if (d?.kind === 'grip') {
    const say = d.error ?? d.toast;
    if (say) P.onToast(say);
    return;
  }
  // A drag (also one that came back to where it started) is not a click: the selection stays
  if (!click || (d && 'moved' in d && d.moved)) return;
  if (hit?.shelfId) {
    const f = shelvesOf(P.v).find((x) => x.id === hit.shelfId);
    // A shelf already chosen keeps the choice (its row, or only it)
    const keep = chosenShelves(P.v, P.selection).includes(hit.shelfId);
    if (f) P.onSelect({ wallId: f.wallId, side: sideOf(P.v, f), shelfId: f.id, shelfOnly: keep ? P.selection.shelfOnly : undefined });
    return;
  }
  if (hit?.textileId || hit?.foilId) {
    const deco = wallTextiles(P.v).find((x) => x.id === hit.textileId) ?? P.v.foils.find((x) => x.id === hit.foilId);
    // A textile wall on foot plates is not on a wall: it is chosen below
    if (deco) return P.onSelect({ wallId: deco.wallId, side: sideOf(P.v, deco), ...(hit.textileId ? { textileId: deco.id } : { foilId: deco.id }) });
  }
  if (hit?.objectId) P.onSelect({ objectId: hit.objectId });
  // A textile door (X21), on the side clicked; its frame picks side A
  else if (hit?.textileDoorId) P.onSelect({ textileDoorId: hit.textileDoorId, face: hit.face ?? 'a' });
  else if (hit?.beamId) P.onSelect({ beamId: hit.beamId });
  else if (onFeet(P.v, hit)) {
    const t = onFeet(P.v, hit)!;
    P.onSelect({ textileId: t.id, face: faceOfPoint(t, hits.toModel(hit!.point)) });
  } else if (hit?.textileId && onCounterOf(P.v, hit.textileId)) {
    // A frame on a counter (Byggeregel K24): chosen, but it moves with its counter
    P.onSelect({ textileId: hit.textileId });
  } else if (hit?.openingId) P.onSelect({ openingId: hit.openingId });
  else if (hit?.roomId) P.onSelect({ roomId: hit.roomId });
  else if (hit?.wallId) P.onSelect({ wallId: hit.wallId, side: hits.faceOf(hit)?.s });
  else P.onSelect({});
}

/** The cursor over what is under the pointer while nothing is pressed. */
export function hoverCursor(v: Variant, hit: Hit | null) {
  const w = hit?.wallId ? v.walls.find((x) => x.id === hit.wallId) : undefined;
  const movable = hit?.beamId || hit?.objectId || hit?.textileId || hit?.foilId || hit?.shelfId || hit?.roomId || (w && canMoveWall(w));
  return movable ? 'move' : hit ? 'pointer' : 'grab';
}
