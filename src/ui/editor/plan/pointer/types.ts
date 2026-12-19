// What the plan's pointer handlers share: the drag under way, and the context each handler gets (the sketch, the pen
// in hand, the hit tests and the callbacks). Each drag kind has its own file in this folder; usePlanPointer.ts picks it.
import type { Dispatch, SetStateAction } from 'react';
import type { Rect } from '../../../../domain/floor/tiles';
import type { FaceSide } from '../../../../domain/faces';
import type { Module } from '../../../../domain/grid';
import type { BuiltModule } from '../../../../domain/walls';
import type { Run } from '../../../../domain/innerBeams';
import type { Motif, Point, Variant } from '../../../../domain/types';
import type { PodiumDraw, PodiumDrag } from '../../../../domain/podiums';
import type { PodiumLink } from '../../../../domain/podiumLinks';
import type { RunDrag } from '../../../../domain/runDraw';
import type { RoomDrag, WallDrag } from '../../drag';
import type { Brush, Tool } from '../../tools';
import type { DrawPress } from './draw';
import type { GripOn } from '../grips';
import type { PlanSelection } from '../selection';
import type { Erasing, EraseTarget } from './erase';
import type { FloorBrush } from './floorBrush';
import type { PlanHits } from './hits';
import type { Pens } from './pens';

export interface P {
  x: number;
  y: number;
}

/**
 * A press in Velg selects on release (`select`). A plain click goes through `clickSelect` (click.ts: selects what lies
 * under it, a second click on it or empty floor lets go); a drag never lets go of the selection. A wall dragged away is not
 * selected; furniture and rooms are.
 */
export type Drag =
  /** Tøm along walls and drawn takdragere (stroke.ts). `beamId`: pressed on a drawn takdrager, so a click takes all of it. */
  | { kind: 'stroke'; p0: P; moved: boolean; beamId?: string; /** On a wall off the metre grid: the stroke runs in 250 along it (V9). */ fine?: boolean }
  /** Vegg, Tekstil or Takdrager pressed (run.ts, draw.ts): the run being drawn from the module the pen showed. */
  | ({ kind: 'run'; run: RunDrag } & DrawPress)
  /** A floor stroke: the tiles after the first line up with it (`anchor`). */
  | { kind: 'floor'; last: string | null; anchor: { i: number; j: number } | null }
  /** Fyll with rolled floor: an area from cell `from`; a click without a drag fills the stand. */
  | { kind: 'carpetFill'; from: { i: number; j: number }; moved: boolean }
  /** Velg on something that does not move: selects on release (click.ts). */
  | { kind: 'click'; select: PlanSelection }
  /** Furniture or a counter moved (object.ts). `fuse`: a counter of Disker og podier dragged against another, the one it
   *  lies against (K15). `grip`: taken by its move grip (plan/grips.ts), so a click there does nothing. */
  | { kind: 'object'; id: string; dx: number; dy: number; start: P; moved: boolean; select: PlanSelection; fuse?: string; grip?: boolean }
  /** An inner wall moved, with its group (wall.ts, M2). */
  | ({ kind: 'wall'; moved: boolean; select: PlanSelection } & WallDrag)
  /** A drawn takdrager moved (beam.ts). `fine`: Shift held or «Fin» on, it moves across in 50 mm steps off the grid
   *  (Byggeregel T15). */
  | ({ kind: 'beam'; moved: boolean; select: PlanSelection; fine?: boolean } & WallDrag)
  /** A room moved by its floor (room.ts). */
  | ({ kind: 'room'; select: PlanSelection; grip?: boolean } & RoomDrag)
  /** Disker og podier pressed (podium.ts, draw.ts): `click`, what a click on the section shown stores (podiumStart);
   *  `drag`, what a drag draws from it, none on a counter or where it has no room. */
  | ({ kind: 'podium'; click: PodiumDraw | null; drag: PodiumDrag | null } & DrawPress)
  /** A grip of what is chosen pressed (grip.ts, plan/grips.ts), in Velg or with its pen: its side or corner follows the
   *  pointer from the press `p0` in coarse steps, 250 with `fine` (Shift, or «Fin»). `select`: what a click selects. */
  | {
      kind: 'grip';
      on: GripOn;
      p0: P;
      moved: boolean;
      fine: boolean;
      /** «Fri» or Alt: a textile wall's end in 10 mm, a cut (X9). */ free?: boolean;
      select?: PlanSelection;
    }
  /** A link of the chosen counter pressed (podiumLink.ts, K15): a click breaks a joint or links a counter against it. */
  | { kind: 'podiumLink'; id: string; link: PodiumLink; p0: P; moved: boolean }
  /** A free-standing textile wall moved with its group (freeMove.ts, M2), or onto a system wall (X13). */
  | {
      kind: 'freeMove';
      id: string;
      p0: P;
      v0: Variant;
      moved: boolean;
      select: PlanSelection;
      /** Alt + dra: alone, out of its group and past the magnet (M5). */ loose?: boolean;
      /** Mounted on a wall by this drag (X13): the textile's id there. */ mounted?: string;
      /** Mounted on a counter by this drag (K24): its sizes, ui/editor/drag.ts `counterSizes`. */ onCounter?: string;
    }
  /** A textile wall on a system wall dragged: off the wall onto foot plates, or along its face (X13). */
  | { kind: 'textileOff'; id: string; p0: P; v0: Variant; moved: boolean; select: PlanSelection; freeId?: string }
  /** Door, decal or furniture pressed: shown until release, stored on release over the same target (place.ts).
   *  `module`: the door's module, pressed; `door`: a door (not a curtain), turned by where the pointer is dragged. */
  | {
      kind: 'place';
      what: 'opening' | 'textileDoor' | 'decor' | 'object';
      key: string;
      module?: Module;
      door?: boolean;
      /** A door or curtain off the wall's modules, in 250 (D8); a textile door in the textile's Fin steps (X21). */ fine?: boolean;
      /** A textile door (X21): its run, the press it is put at and its opening; the pointer dragged out turns it. */ tdoor?: {
        id: string;
        at: P;
        a: Point;
        b: Point;
      };
    }
  /** The wall pen pressed on a plate that stands: colours plates along that wall on release (plates.ts). `as`: the drag
   *  turned across the wall, so it draws a new wall as a stroke. */
  | { kind: 'plates'; wallId: string; i0: number; p0: P; moved: boolean; as?: Extract<Drag, { kind: 'run' }>; fine?: boolean }
  /** The shelf pen pressed on a wall face: module `m0` to `m1` on that face, laid on release (shelf.ts). */
  | { kind: 'shelf'; wallId: string; s: FaceSide; m0: number; m1: number }
  /** Velg on a shelf: drag moves it and the shelves chosen with it (its row) along the wall or onto another wall face,
   *  with Alt a copy; release selects. */
  | { kind: 'shelfMove'; anchor: string; ids: string[]; p0: P; v0: Variant; moved: boolean; copy: boolean; start: PlanSelection; select: PlanSelection }
  /** Tøm on anything but walls and drawn beams: the first thing pressed, then more of its kind as the pointer passes. */
  | { kind: 'erase'; first: EraseTarget; p0: P; moved: boolean; done: Set<string> };

export type Edit = (fn: (v: Variant) => Variant, history?: boolean) => void;

/** Everything a pointer handler reads or calls. Built afresh on every render of the plan. */
export interface PointerCtx {
  v: Variant;
  tool: Tool;
  brush: Brush | null;
  selection: PlanSelection;
  pens: Pens;
  /** «Fin» on (ui/editor/fine.tsx): pens draw and drags of what is chosen move in their fine steps, as with Shift. */
  fine: boolean;
  /** «Fri» on (ui/editor/fine.tsx): the textile pen and a textile wall's end grips go in 10 mm, a cut, as with Alt. */
  free: boolean;
  hits: PlanHits;
  /** The wall modules as built. */
  mods: BuiltModule[];
  floor: FloorBrush;
  /** Standard beams: a drawn one may not lie along them. */
  standardRuns: Run[];
  /** Edges carrying a stand wall: locked. */
  standKeys: Set<string>;
  motifs?: Motif[];
  onEdit: Edit;
  onCheckpoint: () => void;
  /** A drag let go (any kind): what it walled in since its checkpoint becomes a room (App, Byggeregel R3). */
  onDragEnd?: () => void;
  onToast: (text: string) => void;
  onSelect: (s: PlanSelection) => void;
  /** The drawer is open: a click on the selected object keeps it (the drawer follows the selection). */
  drawerOpen?: boolean;
  /** A plain click (press and release without moving) in Velg: the click rules in click.ts. Owned by the hook. */
  clickSelect: (s: PlanSelection) => void;
  setStroke: Dispatch<SetStateAction<[Point, Point] | null>>;
  setFillRect: Dispatch<SetStateAction<Rect | null>>;
  /** What a Tøm press will take on release (touch has no hover to show it). */
  setErasing: Dispatch<SetStateAction<Erasing | null>>;
}

/** A drag kind's steps: each pointer move while it is under way, and the release. */
export interface DragHandlers<K extends Drag['kind']> {
  move?: (c: PointerCtx, d: Extract<Drag, { kind: K }>, q: P) => void;
  up?: (c: PointerCtx, d: Extract<Drag, { kind: K }>, q: P) => void;
}
