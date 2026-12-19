// The plan's pointer handling. A press starts one drag kind (types.ts) chosen by the pen in hand, or for Velg by what
// lies under the pointer (select.ts); each move and the release go to that kind's own file. Also the hover point,
// the previews' state and drag and drop from Profilering.
import { fineKeys } from '../../fineKeys';
import { useCallback, useEffect, useRef, useState, type DragEvent as RDragEvent, type PointerEvent as RPointerEvent } from 'react';
import type { Rect } from '../../../../domain/floor/tiles';
import { faceOfPoint, freeTextileAt } from '../../../../domain/textile/free';
import type { Point } from '../../../../domain/types';
import { applyDrop, decorDrag, endDecorDrag, type DecorDrag } from '../../dnd';
import type { FaceHit } from '../layers/Previews';
import { beam } from './beam';
import { carpetFill, startCarpetFill } from './carpetFill';
import { click, clickSelection } from './click';
import { ratioOf } from './decor';
import { erase, startErase, type Erasing } from './erase';
import { floor, startFloor } from './floor';
import { freeMove } from './freeMove';
import { textileOff } from './textileOff';
import { shelfMove } from './shelfMove';
import { object } from './object';
import { placeDrag, startPlace } from './place';
import { plateAt, plates, startPlates } from './plates';
import { room } from './room';
import { shelf, startShelf } from './shelf';
import { startSelect } from './select';
import { run, runShift, startRunDrag } from './run';
import { stroke } from './stroke';
import { podium, podiumShift, startPodium } from './podium';
import { penFine } from './draw';
import { grip, startGrip } from './grip';
import { podiumLink, startPodiumLink } from './podiumLink';
import type { Drag, DragHandlers, P, PointerCtx } from './types';
import { wall } from './wall';
import { updateFace } from '../../../../domain/textile/edit';

const DRAGS: { [K in Drag['kind']]: DragHandlers<K> } = {
  stroke,
  run,
  plates,
  floor,
  carpetFill,
  click,
  object,
  wall,
  beam,
  room,
  podium,
  grip,
  podiumLink,
  freeMove,
  textileOff,
  erase,
  shelf,
  shelfMove,
  place: placeDrag,
};
const handlersOf = (d: Drag) => DRAGS[d.kind] as DragHandlers<Drag['kind']>;

/** What the plan passes in: the context without the previews' setters and state, which the hook owns. */
export type PlanPointerInput = Omit<PointerCtx, 'clickSelect' | 'setStroke' | 'setFillRect' | 'setErasing'> & {
  /** Small overview: no drag and drop. */
  mini?: boolean;
};

export function usePlanPointer(input: PlanPointerInput) {
  const { v, tool, brush, hits, pens, floor: fb } = input;
  const svg = useRef<SVGSVGElement>(null);
  /** The plan's element as state too, so the selection pill can be placed from it while rendering. */
  const [svgEl, setSvgEl] = useState<SVGSVGElement | null>(null);
  const svgRef = useCallback((el: SVGSVGElement | null) => {
    svg.current = el;
    setSvgEl(el);
  }, []);
  const drag = useRef<Drag | null>(null);
  const [hover, setHover] = useState<P | null>(null);
  // The drag under way as of the last pointer move, for rendering (hover previews pause, the cursor grabs): the ref
  // itself is only read in the handlers
  const [dragging, setDragging] = useState<Drag | null>(null);
  /** Fyll area being dragged, in cells. */
  const [fillRect, setFillRect] = useState<Rect | null>(null);
  /** Tøm's stroke along walls and drawn takdragere (stroke.ts). */
  const [strokeLine, setStroke] = useState<[Point, Point] | null>(null);
  /** A frame or motif dragged from Profilering, over a wall face. */
  const [dropHover, setDropHover] = useState<{ h: FaceHit; d: DecorDrag } | null>(null);
  /** What a Tøm press takes on release. */
  const [erasing, setErasing] = useState<Erasing | null>(null);
  /** The drawing pens, which show and draw in 250 with Shift held or «Fin» on (one drawing tool, Bjørn 14.11.2026,
   *  draw.ts), Takdrager in 500 (Byggeregel T8); the snap dots show that grid while Shift is held. */
  const drawsFine = pens.wallTool || pens.textileTool || pens.textileDoorTool || pens.podiumTool || pens.openingTool || pens.beamTool;
  const fineOf = (shift: boolean) => drawsFine && (shift || penFine(brush, input.fine));
  /** «Fri» on or Alt (Option) held, with the textile pen or on a grip (Bjørn 29.11.2026): any length in 10 mm, a cut.
   *  A key held wins over the switches: Shift is Fin even with Fri on. */
  const freeOf = (shift: boolean, alt: boolean) => alt || (!shift && input.free);
  const [shiftHeld, setShiftHeld] = useState(false);
  const [altHeld, setAltHeld] = useState(false);
  useEffect(() => {
    if (!drawsFine) return;
    const on = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setShiftHeld(e.type === 'keydown');
      if (e.key === 'Alt') setAltHeld(e.type === 'keydown');
    };
    const off = () => {
      setShiftHeld(false);
      setAltHeld(false);
    };
    window.addEventListener('keydown', on);
    window.addEventListener('keyup', on);
    window.addEventListener('blur', off);
    return () => {
      window.removeEventListener('keydown', on);
      window.removeEventListener('keyup', on);
      window.removeEventListener('blur', off);
      off();
    };
  }, [drawsFine]);

  // A new tool or pen drops whatever stroke was under way
  const [penNow, setPenNow] = useState({ tool, brush });
  if (penNow.tool !== tool || penNow.brush !== brush) {
    setPenNow({ tool, brush });
    setStroke(null);
    setFillRect(null);
    setErasing(null);
  }
  useEffect(() => {
    drag.current = null;
  }, [tool, brush]);
  // Esc cancels a door, decal or furniture pressed but not yet released, and plates being coloured with the wall pen. Registered once, before useShortcuts (which
  // registers again on every render), so it runs first
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || (drag.current?.kind !== 'place' && drag.current?.kind !== 'plates')) return;
      // Only the press is cancelled: the pen stays in hand (useShortcuts would put it down on Esc)
      e.stopImmediatePropagation();
      drag.current = null;
      setDragging(null);
      setStroke(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toModel = (e: { clientX: number; clientY: number }): P => {
    const el = svg.current!;
    const pt = el.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const m = pt.matrixTransform(el.getScreenCTM()!.inverse());
    return { x: m.x, y: m.y };
  };

  const c: PointerCtx = {
    ...input,
    clickSelect: (s) => input.onSelect(clickSelection(input.selection, s, input.drawerOpen)),
    setStroke,
    setFillRect,
    setErasing,
  };

  /** The drag a press starts, or nothing for a pen that acts on the click alone. */
  const press = (q: P, shift = false, alt = false): Drag | undefined => {
    if (tool === 'erase') return startErase(c, q);
    if (fb.carpetFill) return startCarpetFill(c, q);
    if (pens.floorTool) return startFloor(c, q);
    if ((pens.wallTool && brush?.kind === 'wall') || pens.textileTool || pens.beamTool) {
      const g = startGrip(c, q);
      if (g) return g;
    }
    if (pens.wallTool && brush?.kind === 'wall') {
      const m = plateAt(input.mods, q);
      if (m) return startPlates(m, q, fineOf(shift));
    }
    if (pens.textileTool) return startRunDrag(c, q, fineOf(shift), freeOf(shift, alt));
    if (pens.wallTool || pens.beamTool) return startRunDrag(c, q, fineOf(shift));
    if (pens.openingTool) return startPlace({ ...c, fine: fineOf(shift) }, 'opening', q);
    if (pens.textileDoorTool) return startPlace({ ...c, fine: fineOf(shift) }, 'textileDoor', q);
    if (pens.decorTool) return startPlace(c, 'decor', q);
    if (pens.podiumTool) return startPodiumLink(c, q) ?? startGrip(c, q) ?? startPodium(c, q, fineOf(shift));
    if (pens.objectTool) return startPlace(c, 'object', q);
    if (pens.shelfTool) return startShelf(c, q);
    return startSelect(c, q);
  };

  /** Alt at the press: a shelf dragged leaves a copy where it goes (desktop; the pill's Kopier on touch); an inner wall
   *  or textile wall moves alone, out of its group (Byggeregel M5). */
  const pressKeys = (d: Drag, e: { altKey: boolean }) => {
    if (d.kind === 'shelfMove') d.copy = e.altKey;
    if ((d.kind === 'wall' || d.kind === 'freeMove') && e.altKey) d.loose = true;
  };
  /** Shift held or «Fin» on, read again on every move: a drawn takdrager across in 50 mm steps off the 1 m grid
   *  (Byggeregel T15), a room (R5), an inner wall (V7) and a grip in 250. The drawing pens read it in their own way below. */
  const moveKeys = (d: Drag, e: { shiftKey: boolean; altKey: boolean }) => {
    if (d.kind === 'beam' || d.kind === 'room' || d.kind === 'wall' || d.kind === 'grip') d.fine = fineKeys(e, input.fine, false).fine;
    if (d.kind === 'grip') d.free = freeOf(e.shiftKey, e.altKey);
  };

  const onPointerDown = (e: RPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    const q = toModel(e);
    svg.current!.setPointerCapture(e.pointerId);
    // A finger has no hover: without this the preview of the press would read where the last touch ended
    setHover(q);
    const d = press(q, e.shiftKey, e.altKey);
    if (d) {
      pressKeys(d, e);
      moveKeys(d, e);
      drag.current = d;
    }
    // Held without moving counts as dragging too, so the hover preview stops while pressed
    setDragging(d ?? null);
  };

  const onPointerMove = (e: RPointerEvent<SVGSVGElement>) => {
    const q = toModel(e);
    setHover(q);
    const d = drag.current;
    setDragging(d);
    if (!d) return;
    moveKeys(d, e);
    if (d.kind === 'podium') podiumShift(d, fineOf(e.shiftKey));
    if (d.kind === 'run') runShift(d, fineOf(e.shiftKey), pens.textileTool && freeOf(e.shiftKey, e.altKey), pens.textileTool);
    if (d.kind === 'plates' && d.as) runShift(d.as, fineOf(e.shiftKey));
    handlersOf(d).move?.(c, d, q);
  };

  const onPointerUp = (e: RPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    drag.current = null;
    setDragging(null);
    if (!d) return;
    handlersOf(d).up?.(c, d, toModel(e));
    c.onDragEnd?.();
  };

  const onPointerCancel = () => {
    drag.current = null;
    setDragging(null);
    setStroke(null);
    setFillRect(null);
    setErasing(null);
  };

  // Drag and drop from Profilering: the same as a click with the textile or motif brush
  const onDragOver = (e: RDragEvent<SVGSVGElement>) => {
    const d = decorDrag(e);
    if (!d || input.mini) return;
    e.preventDefault();
    const q = toModel(e);
    const h = hits.faceHit(q);
    e.dataTransfer.dropEffect = h || (d.kind === 'motif' && freeTextileAt(v, q, 0.2)) ? 'copy' : 'none';
    setDropHover(h ? { h, d } : null);
  };
  const onDrop = (e: RDragEvent<SVGSVGElement>) => {
    const d = decorDrag(e);
    setDropHover(null);
    endDecorDrag();
    if (!d || input.mini) return;
    e.preventDefault();
    const q = toModel(e);
    const ft = d.kind === 'motif' ? freeTextileAt(v, q, 0.2) : undefined;
    if (ft && d.kind === 'motif') {
      const face = faceOfPoint(ft, q);
      input.onEdit((x) => updateFace(x, ft.id, face, { motif: d.motif }));
      return input.onSelect({ textileId: ft.id, face: face });
    }
    const h = hits.faceHit(q);
    if (!h)
      return input.onToast(
        d.kind === 'textile' ? 'Slipp tekstilveggen ved en vegg, på siden rammen skal stå' : 'Slipp grafikken ved en vegg eller en tekstilvegg',
      );
    const r = applyDrop(v, d, { wallId: h.w.id, s: h.s, t: h.t }, ratioOf(input.motifs));
    if ('error' in r) return input.onToast(r.error);
    input.onEdit(() => r.v);
    input.onSelect(r.select);
    if (r.toast) input.onToast(r.toast);
  };

  // Velg: what a click would select (the plan marks it faintly): from the hover, or on touch from the press held
  const held = dragging && 'select' in dragging && !('moved' in dragging && dragging.moved) ? (dragging.select ?? null) : null;
  const hovered = !dragging && hover && tool === 'select' && !input.mini ? startSelect(c, hover) : null;
  const picked = tool !== 'select' || input.mini ? null : (held ?? (hovered && 'select' in hovered ? (hovered.select ?? null) : null));

  return {
    svg,
    svgRef,
    picked,
    svgEl,
    hover,
    dragging,
    fillRect,
    stroke: strokeLine,
    dropHover,
    erasing,
    /** 250 steps now: Shift held or «Fin» on, with a drawing pen; the textile pen also with Fri. */
    fine: fineOf(shiftHeld) || ((pens.textileTool || pens.textileDoorTool) && freeOf(shiftHeld, altHeld)),
    /** The textile pen in 10 mm now: «Fri» on or Alt held (Bjørn 29.11.2026). */
    free: (pens.textileTool || pens.textileDoorTool) && freeOf(shiftHeld, altHeld),
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
      onPointerLeave: () => {
        setHover(null);
      },
      onDragOver,
      onDragLeave: () => setDropHover(null),
      onDrop,
    },
  };
}

export type PlanPointer = ReturnType<typeof usePlanPointer>;
