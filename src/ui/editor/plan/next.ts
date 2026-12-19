// What the pen in hand would store (docs/forhandsvisning.md): the target under the pointer, as a key, and the edit a
// click or release there makes, worked out with the same domain call the pointer handlers in pointer/ use. The plan draws
// the next variant through its own layers at preview strength (PlanView, layers/Twin.tsx); this file only says what it is.
// The key changes only when the target does (edge, module, cell, tile, spot), so the next variant and its calc are
// worked out again only then.
import { runEnds } from '../../../calc/textile/ends';
import { placeFrames } from '../../../calc/textile/placement';
import { COUNTER_FACE } from '../../../foga/counter';
import { lengthKind } from '../../../calc/textile/standard';
import { freeFrames } from '../../../calc/textile/free';
import { placeOpening } from '../../../domain/doors';
import { aimAt } from '../../../domain/doorPose';
import { paintWalls } from '../../../domain/edit';
import { faceSegment, wallFelt, sideOf, type FaceSide } from '../../../domain/faces';
import { applyFloor } from '../../../domain/floor/brush';
import { carpetClick, fillCarpet } from '../../../domain/floor/rollFill';
import { tileAt, type Rect } from '../../../domain/floor/tiles';
import { uncoveredRuns, wallModules, type Module } from '../../../domain/grid';
import { shownModule } from '../../../domain/runDraw';
import { drawInnerBeam, type Run } from '../../../domain/innerBeams';
import { addObject, placeSet, footprintBox, objectFootprint } from '../../../domain/objects';
import { podiumHeights, type PodiumDraw } from '../../../domain/podiums';
import { fusePodiums } from '../../../domain/podiumLinks';
import { joinsNew } from '../../../domain/joints';
import { addShelf, addShelfRow, penHeight } from '../../../domain/shelves/edit';
import type { TextileResult } from '../../../domain/textile/brush';
import type { Motif, PlacedObject, Point, Variant, Wall } from '../../../domain/types';
import { spanOf } from '../../../domain/wallProducts';
import { doorAllowed, doorBlocked, type BuiltModule } from '../../../domain/walls';
import { textileFrameOf } from '../../../foga/recipes';
import { applyDrop, type DecorDrag } from '../dnd';
import { current, floorBoxes, productOf } from '../../grunnlag';
import { placedBy, type Brush, type Tool } from '../tools';
import { mm } from './dims';
import type { FaceHit } from './layers/Previews';
import type { Box } from './nextArea';
import type { PlanScale } from './planScale';
import { beamBody, PHANTOM, printBand, textileWidth, wallWidth } from './planStyle';
import { feltDecor, ratioOf, TEXTILE_NOT, textileUnder } from './pointer/decor';
import { textileClick, textileRun, type TextileClick, type TextilePen } from './pointer/textile';
import { textileStepOf, type TextileStep } from '../../../domain/textile/limits';
import type { FloorBrush } from './pointer/floorBrush';
import type { PlanHits } from './pointer/hits';
import { isDoor, openingEdge, doorPenHeight, placeTextileDoorClear, textileDoorRun } from './pointer/opening';
import type { Pens } from './pointer/pens';
import { counterUnder, drawPodiumAt, podiumStart } from './pointer/podium';
import { runOf, runStep, runTextileStep } from './pointer/run';
import { gripDrawAt } from './pointer/grip';
import { gripHint, gripWith, sameGrip, type GripDraw } from './grips';
import { placeHolds, placeKey } from './pointer/place';
import { paintPlates, plateAt, platesAlong } from './pointer/plates';
import type { Drag, P } from './pointer/types';
import { onCounterOf, wallTextiles } from '../../../domain/textile/mounts';
import { runLength } from '../../../domain/textile/free';
import { feilTekst } from '../../feilTekster';
import { EPS } from '../../../domain/geom';

/** The symbol's width a hatched invalid target or a measure pill goes by. */
export type Width = 'wall' | 'beam' | 'textile' | 'print';

/** A symbol's width on screen, m. */
export function widthOf(sc: PlanScale, w: Width): number {
  if (w === 'wall') return wallWidth(sc);
  if (w === 'beam') return beamBody(sc, current().rules.beam.thickness);
  if (w === 'textile') return textileWidth(sc);
  return printBand(sc);
}

/** Where it would land, grey and hatched, when it cannot be stored. */
export type Invalid = { seg: [Point, Point]; width: Width } | { rect: Box } | { circle: { cx: number; cy: number; r: number } };

/** The measure pill beside what is being dragged out. */
export interface Pill {
  a: Point;
  b: Point;
  width: Width;
  text: string;
}

export interface NextOutcome {
  /** The edit a click or release here makes. Absent when it makes none. */
  edit?: (v: Variant) => Variant;
  /** Preview strength: PHANTOM.area for walls, textile and floor, PHANTOM.line for takdrager, door, decal and furniture. */
  strength: number;
  /** Why nothing would be stored, or what to do next, for the hint line. */
  hint: string | null;
  invalid?: Invalid;
  pill?: Pill;
  /** What a release takes away, hatched (a grip of a counter moved in, K14). */
  erased?: Box[];
  /** The grip of the chosen counter under the pointer, or being dragged (K14); or its link (K15). */
  hotGrip?: Point;
}

export interface NextTarget {
  /** Changes only when the target does. */
  key: string;
  outcome: () => NextOutcome;
}

export interface NextInput {
  v: Variant;
  tool: Tool;
  brush: Brush | null;
  pens: Pens;
  hits: PlanHits;
  mods: BuiltModule[];
  floor: FloorBrush;
  standardRuns: readonly Run[];
  motifs?: Motif[];
  hover: P | null;
  dragging: Drag | null;
  fillRect: Rect | null;
  dropHover: { h: FaceHit; d: DecorDrag } | null;
  /** A drawing pen with Shift held or «Fin» on: it shows and draws in 250 (usePlanPointer, pointer/draw.ts). */
  fine?: boolean;
  /** The textile pen with «Fri» on or Alt held: any length, a cut (X9). */
  free?: boolean;
}

const pt = (p: Point) => `${p[0]},${p[1]}`;
const area = (o: Omit<NextOutcome, 'strength'>): NextOutcome => ({ strength: PHANTOM.area, ...o });
const line = (o: Omit<NextOutcome, 'strength'>): NextOutcome => ({ strength: PHANTOM.line, ...o });
const target = (key: string, outcome: () => NextOutcome): NextTarget => ({ key, outcome });

/** The modules of the stroke a→b that are not built yet: a stroke over walls that exist only adds the rest. */
function newModules(built: readonly BuiltModule[], a: Point, b: Point, product?: Wall['product']): Module[] {
  return uncoveredRuns(built, a, b).flatMap(([from, to]) => wallModules({ id: '', from, to, ...(product && { product }) }));
}

/** How a stroke is laid (Byggeregel V1): «3 moduler», or with a shorter one «2 × 1000 + 750». */
function moduleSplit(mods: Module[], span: number): string {
  const whole = mods.filter((m) => m.cc > span - EPS).length;
  const rest = mods.filter((m) => m.cc <= span - EPS).map((m) => mm(m.cc));
  if (!rest.length) return `${whole} ${whole === 1 ? 'modul' : 'moduler'}`;
  return [whole > 1 ? `${whole} × ${mm(span)}` : whole ? mm(span) : '', ...rest].filter(Boolean).join(' + ');
}

/** The target of the pen in hand and what a click or release there stores; null when there is nothing to show. */
export function nextTarget(p: NextInput): NextTarget | null {
  const t = targetOf(p);
  // The same target with another pen (colour, product) stores something else
  return t && { key: `${p.tool}|${JSON.stringify(p.brush)}|${t.key}`, outcome: t.outcome };
}

function targetOf(p: NextInput): NextTarget | null {
  const { v, tool, brush, pens, hits, hover, dragging } = p;
  if (tool === 'erase') return null;

  // Dragged in from Profilering: the same as a click with the textile or motif brush
  if (p.dropHover) {
    const { h, d } = p.dropHover;
    return target(`drop:${JSON.stringify(d)}:${h.w.id}:${h.s}:${Math.round(h.t * 20)}`, () => {
      const r = applyDrop(v, d, { wallId: h.w.id, s: h.s, t: h.t }, ratioOf(p.motifs));
      const make = d.kind === 'textile' ? area : line;
      return 'error' in r ? make({ hint: r.error }) : make({ edit: () => r.v, hint: null });
    });
  }

  // The wall pen along a wall that stands: the plates a release colours
  const wallRal = brush?.kind === 'wall' ? brush.ral : null;
  if (dragging?.kind === 'plates' && !dragging.as && wallRal) {
    const keys = platesAlong(v, p.mods, dragging.wallId, dragging.i0, dragging.moved && hover ? hover : dragging.p0);
    return target(`plates:${keys.join('|')}`, () => {
      if (!keys.length) return area({ hint: 'Dører farges i veggskuffen' });
      const ms = p.mods.filter((m) => keys.includes(m.key));
      const ends = ms.flatMap((m) => [m.a, m.b]);
      const lo: Point = [Math.min(...ends.map((q) => q[0])), Math.min(...ends.map((q) => q[1]))];
      const hi: Point = [Math.max(...ends.map((q) => q[0])), Math.max(...ends.map((q) => q[1]))];
      const text = `${ms.length} ${ms.length === 1 ? 'plate' : 'plater'} · RAL ${wallRal}`;
      return area({ edit: (x) => paintPlates(x, dragging.wallId, dragging.p0, keys, wallRal), hint: null, pill: { a: lo, b: hi, width: 'wall', text } });
    });
  }

  // Walls and takdragere: the stroke while pressed, the edge a click lays while hovering
  const strokeTarget = (a: Point, b: Point, pressed: boolean): NextTarget | null => {
    if (pens.wallTool && wallRal) {
      return target(`wall:${pt(a)}:${pt(b)}:${pressed}`, () => {
        const wall = brush?.kind === 'wall' ? brush : undefined;
        const mods = newModules(p.mods, a, b, wall?.product);
        if (!mods.length) return area({ hint: pressed ? 'Veggen finnes allerede' : null });
        const text = `${mm(mods.reduce((s, m) => s + m.cc, 0))} · ${moduleSplit(mods, spanOf({ product: wall?.product }).max)}`;
        return area({
          edit: (x) => paintWalls(x, a, b, wallRal, wall?.top, wall?.product),
          hint: null,
          pill: pressed ? { a, b, width: 'wall', text } : undefined,
        });
      });
    }
    if (pens.beamTool) {
      return target(`beam:${pt(a)}:${pt(b)}:${pressed}`, () => {
        const L = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
        if (!L) return line({ hint: null });
        const r = drawInnerBeam(v, a, b, p.standardRuns);
        if ('error' in r) return line({ hint: feilTekst(r.error), invalid: { seg: [a, b], width: 'beam' } });
        return line({ edit: () => r.v, hint: null, pill: pressed ? { a, b, width: 'beam', text: mm(L) } : undefined });
      });
    }
    return null;
  };
  const motif = brush?.kind === 'textile' ? brush.motif : undefined;
  const pen: TextilePen = brush?.kind === 'textile' ? brush : {};
  const penKey = `${motif ?? ''}:${pen.height ?? ''}`;

  // Vegg, Tekstil or Takdrager pressed (run.ts): what a release stores, from the drag as Disker og podier; the textile
  // pen held without moving, what a click stores
  const running = dragging?.kind === 'run' ? dragging : dragging?.kind === 'plates' ? dragging.as : undefined;
  if (running) {
    const [a, b] = runOf(running, hover ?? running.last);
    if (!pens.textileTool) return strokeTarget(a, b, true);
    // Whole metres, Fin's standard lengths or Fri's free length (X9), as run.ts stores it
    const step = runTextileStep(running);
    if (!running.moved)
      return target(`held:${textileClickKey(p, running.at, running.run.shown)}:${penKey}:${step}`, () =>
        textileOutcome(textileClick(v, hits, running.at, pen, running.run.shown, step), null),
      );
    return target(`tline:${pt(a)}:${pt(b)}:${penKey}:${step}`, () => textileOutcome(textileRun(v, a, b, running.p0, pen, step), [a, b]));
  }

  // Door, motif and furniture pressed: what a release over the same target stores; dragged off it, nothing
  const placing = dragging?.kind === 'place' ? dragging : null;
  if (placing) {
    if (!hover || !placeHolds({ v, hits, brush }, placing, hover)) {
      // A door pressed in a stand wall stays hatched with its reason
      const e = placing.module;
      return placing.what === 'opening' && e && !doorAllowed(v, e.a, e.b) ? target(`door:${e.key}`, () => doorInvalid(v, e)) : null;
    }
    if (placing.what === 'opening' && placing.module && brush?.kind === 'opening') return doorTarget(v, placing.module, brush, hover, true);
    if (placing.tdoor) return textileDoorTarget(v, placing.tdoor.id, placing.tdoor.at, textileStepOf(!!placing.fine, !!p.free), hover, doorPenHeight(p.brush));
    if (placing.what === 'decor') return decorTarget(p, hover);
    if (placing.what === 'object') return objectTarget(v, brush, hover);
    return null;
  }

  // Shelves pressed: the felts from the press to the pointer along the same face
  if (dragging?.kind === 'shelf') return shelfTarget(v, dragging.wallId, dragging.s, dragging.m0, dragging.m1, true);

  // Disker og podier dragged: the counter a release draws from the section pressed; held without moving, that section
  if (dragging?.kind === 'podium') {
    if (dragging.moved && dragging.drag && hover) return podiumTarget(drawPodiumAt(p, dragging.drag, hover));
    return dragging.click ? podiumTarget(dragging.click, false) : podiumHover(p, dragging.at);
  }

  // A counter of Disker og podier dragged against another (K15): they become one on release
  if (dragging?.kind === 'object' && dragging.moved && dragging.fuse) {
    const r = fusePodiums(v, current().place, dragging.fuse, dragging.id);
    return target(`fuse:${dragging.fuse}:${'error' in r ? r.error : ''}`, () =>
      line({ hint: 'error' in r ? feilTekst(r.error) : 'Slipp for å slå diskene sammen' }),
    );
  }

  // An inner wall or free-standing textile wall dragged onto another part (M4), or onto a system wall's line (X13): a
  // release couples or mounts it
  if ((dragging?.kind === 'wall' || dragging?.kind === 'freeMove') && dragging.moved) {
    const mounted = dragging.kind === 'freeMove' && !!dragging.mounted;
    // K24: onto a counter, with the sizes it takes there
    const onCounter = dragging.kind === 'freeMove' ? dragging.onCounter : undefined;
    const joins = !mounted && onCounter === undefined && joinsNew(dragging.v0, v, { kind: dragging.kind === 'wall' ? 'wall' : 'textile', id: dragging.id });
    const hint = mounted ? 'Slipp for å montere på veggen' : onCounter !== undefined ? `Slipp for å montere på disken${onCounter}` : 'Slipp for å koble';
    if (mounted || onCounter !== undefined || joins) return target(`join:${dragging.id}:${mounted}:${onCounter ?? '-'}`, () => line({ hint }));
  }

  // A grip of the chosen counter dragged (K14): what a release stores, with what goes away hatched
  if (dragging?.kind === 'grip') {
    const r = dragging.moved && hover ? gripDrawAt(p, dragging, hover) : null;
    const at = hits.grips().find((g) => sameGrip(g.on, dragging.on))?.at;
    return r ? gripTarget(r) : target(`grip:held`, () => line({ hint: gripHint(dragging.on, v), hotGrip: at }));
  }

  // Floor
  const product = brush?.kind === 'floor' ? brush.product : null;
  // The carpet brush held: the area once it is dragged out. Before that nothing, as the press may turn into a drag:
  // what a click stores shows on hover and comes on release (docs/forhandsvisning.md, Trykk viser, slipp lagrer)
  if (dragging?.kind === 'carpetFill') return p.fillRect && product ? fillTarget(p, product, p.fillRect) : null;
  // Carpet tiles paint while dragging: the floor itself shows the stroke
  if (dragging) return null;

  // Hovering: what a click here stores
  if (!hover) return null;
  // On a grip of what is chosen (a room's in Velg, a counter's also with its pen) or a link of the counter: what a
  // click or drag does
  if (tool === 'select' || pens.podiumTool || pens.textileTool || pens.beamTool || (pens.wallTool && brush?.kind === 'wall')) {
    const l = hits.podiumLinkAt(hover);
    if (l)
      return target(`link:${l.at}`, () =>
        line({ hint: l.kind === 'joint' ? 'Klikk for å dele disken her' : 'Klikk for å lenke diskene sammen', hotGrip: l.at }),
      );
    const g = hits.gripAt(hover);
    if (g && gripWith(g.on, tool, brush)) return target(`grip:${g.at}`, () => line({ hint: gripHint(g.on, v), hotGrip: g.at }));
  }
  // The drawing pens: what a click stores, 250 with Shift or Fin (500 for Takdrager and Tekstil with Fin)
  const at = hover;
  const shown = shownModule(v.stand, at, !!p.fine, runStep(pens, !!p.free).grid);
  if (pens.wallTool && wallRal) {
    const m = plateAt(p.mods, at);
    if (m) return target(`plate:${m.key}`, () => area({ edit: (x) => paintPlates(x, m.wallId, at, [m.key], wallRal), hint: null }));
  }
  if ((pens.wallTool || pens.beamTool) && hits.onStand(at)) {
    return strokeTarget(shown.a, shown.b, false);
  }
  if (pens.textileTool) {
    // The same as a click (pointer/textile.ts); a drag starts from the module shown, also by a system wall
    if (!hits.onStand(at) && !hits.faceHit(at)) return null;
    const step = textileStepOf(!!p.fine, !!p.free);
    return target(`${textileClickKey(p, at, shown)}:${penKey}:${step}`, () => textileOutcome(textileClick(v, hits, at, pen, shown, step), null));
  }
  if (pens.decorTool) return decorTarget(p, hover);
  if (pens.textileDoorTool) {
    // Byggeregel X21: the Tekstildør pen over a free-standing textile wall puts a textile door in it
    const step = textileStepOf(!!p.fine, !!p.free);
    const run = textileDoorRun({ v, brush }, hover, step);
    return run ? textileDoorTarget(v, run.id, hover, step, null, doorPenHeight(p.brush)) : null;
  }
  if (pens.openingTool && brush?.kind === 'opening') {
    const e = openingEdge({ v, hits }, hover, !!p.fine);
    return e ? doorTarget(v, e, brush, null, false) : null;
  }
  if (pens.podiumTool) return podiumHover(p, at);
  if (pens.objectTool && hits.onStand(hover)) return objectTarget(v, brush, hover);
  if (pens.shelfTool) {
    const h = hits.faceHit(hover);
    return h ? shelfTarget(v, h.w.id, h.s, h.module, h.module, false) : null;
  }
  if (pens.floorTool && product) {
    if (p.floor.carpetFill) return onStandFloor(v, hover) ? carpetClickTarget(p, product, hover) : null;
    const a = p.floor.floorTouch(hover, null);
    if (a.kind === 'none') return null;
    return target(`floor:${JSON.stringify(a)}`, () => area({ edit: (x) => applyFloor(x, a, product), hint: null }));
  }
  return null;
}

/** What a click with the textile pen at q does, as a key: the textile it prints, the wall face it fills, or the module
 *  shown on free floor. */
function textileClickKey(p: NextInput, q: P, m: Module): string {
  const u = textileUnder(p.v, p.hits, q);
  if (u) return `print:${JSON.stringify(u)}`;
  const face = p.hits.faceHit(q);
  return face ? faceKey(face) : `tmod:${m.key}`;
}

/** The preview of a textile click or run: hatched along the run where it cannot stand. */
function textileOutcome(r: TextileClick, run: [Point, Point] | null): NextOutcome {
  if ('print' in r) return area({ edit: r.print, hint: null });
  if ('error' in r) return area({ hint: feilTekst(r.error), invalid: run ? { seg: run, width: 'textile' } : undefined });
  return area({ edit: () => r.v, hint: null, pill: textilePill(r) });
}

/** On the stand's floor itself (not the margin around its edge walls). */
const onStandFloor = (v: Variant, q: P) => q.x >= 0 && q.y >= 0 && q.x < v.stand.width && q.y < v.stand.depth;

/** A wall face, to the textile brush's resolution along it. */
const faceKey = (h: FaceHit) => `face:${h.w.id}:${h.s}:${Math.floor(h.t * 20)}`;

/** The pill of the textile a stroke or click lays: on a wall its width on the face, free-standing its frame length. */
function textilePill(r: Exclude<TextileResult, { error: unknown }>): Pill {
  if ('mounted' in r) {
    const t = wallTextiles(r.v).find((x) => x.id === r.mounted.id)!;
    const w = r.v.walls.find((x) => x.id === t.wallId)!;
    const [a, b] = faceSegment(w, sideOf(r.v, t), t.from, t.from + t.width, 0);
    return { a, b, width: 'textile', text: `${mm(t.width)} på vegg` };
  }
  const t = r.v.textiles.find((x) => x.id === r.free.id)!;
  // Byggeregel K24: on a counter, the frames the side gets
  if (onCounterOf(r.v, t.id)) {
    return { a: t.from, b: t.to, width: 'textile', text: `${mm(runLength(t))} på disk` };
  }
  const f = freeFrames(
    r.v,
    textileFrameOf(current().rules.textile.inFrame),
    current().rules.textile.inFrame,
    '',
    runEnds(r.v, current().rules, placeFrames(r.v, current().rules)),
  ).find((x) => x.textileId === t.id);
  // Byggeregel X9: whether the frame is a standard length or cut
  const kind = f && lengthKind(f, textileFrameOf(current().rules.textile.inFrame));
  return { a: t.from, b: t.to, width: 'textile', text: `${mm(f ? f.length / 1000 : 0)}${kind ? ` · ${kind}` : ''}` };
}

/** What a door held says, Flex or textile: drag out to turn it (the shared door block, doorPose.ts). */
const DOOR_HELD = 'Dra mot siden døren skal slå · slipp for å sette inn · Esc avbryter';

const doorInvalid = (v: Variant, e: Module): NextOutcome => line({ hint: feilTekst(doorBlocked(v, e.a, e.b)), invalid: { seg: [e.a, e.b], width: 'wall' } });

/**
 * Door or curtain in module e. Held (q), a door turns toward the pointer as a release stores it (placeOpening): the key
 * follows the side of the wall and the half of the module the pointer is in.
 */
function doorTarget(v: Variant, e: Module, pen: Extract<Brush, { kind: 'opening' }>, q: P | null, held: boolean): NextTarget {
  const { product, ral, fabric } = pen;
  if (!doorAllowed(v, e.a, e.b)) return target(`door:${e.key}`, () => doorInvalid(v, e));
  const door = isDoor(product);
  // The key follows the side and the half of the module the pointer is in: the shared aim of a door (doorPose.ts)
  const aim = door && q ? aimAt(e.a, e.b, q) : null;
  const turn = door && q ? `${aim?.side ?? 0}:${aim?.hinge ?? 0}` : '';
  return target(`door:${e.key}:${product}:${ral ?? ''}:${fabric ?? ''}:${turn}`, () =>
    line({ edit: (x) => placeOpening(x, e.a, e.b, product, door, door ? q : null, { ral, fabric, floor: floorBoxes }), hint: held && door ? DOOR_HELD : null }),
  );
}

/**
 * Byggeregel X21: a textile door in run `id` at q, as a release stores it. Held (`aim`), it turns toward the pointer as
 * a Flex door does: the key follows the side and the half of the opening the pointer is in (the stored door).
 */
function textileDoorTarget(v: Variant, id: string, q: P, step: TextileStep, aim: P | null, height?: number): NextTarget {
  const r = placeTextileDoorClear(v, id, q, step, aim, height);
  if ('error' in r) return target(`tdoor:${id}:none`, () => line({ hint: r.error }));
  const key = JSON.stringify([r.v.textiles.find((t) => t.id === id), r.v.textileDoors?.find((f) => f.id === r.door)]);
  return target(`tdoor:${id}:${key}`, () => line({ edit: () => r.v, hint: aim ? DOOR_HELD : null }));
}

/** Print or Dekal on the wall felt at q; hatched where it cannot go, a textile wall says to use Tekstil. */
function decorTarget(p: NextInput, q: P): NextTarget | null {
  const { v, brush, hits } = p;
  if (brush?.kind !== 'motif') return null;
  const key = placeKey({ v, hits, brush }, 'decor', q);
  if (key === 'none') return null;
  return target(`decor:${key}:${brush.motif}:${brush.pen ?? ''}`, () => {
    if (key.startsWith('ft:')) return line({ hint: TEXTILE_NOT });
    const h = hits.faceHit(q)!;
    const r = feltDecor(v, h, brush, ratioOf(p.motifs)(brush.motif));
    if ('error' in r) {
      const f = wallFelt(v, current().rules, h.w.id, h.module);
      return line({ hint: r.error, invalid: { seg: faceSegment(h.w, h.s, f.a, f.b, 0), width: 'print' } });
    }
    return line({ edit: r.v === v ? undefined : () => r.v, hint: null });
  });
}

/** Furniture where it actually lands (findSpot moves it off walls and other furniture), or hatched with no room. */
function objectTarget(v: Variant, brush: Brush | null, q: P): NextTarget | null {
  const pen = placedBy(brush);
  if (!pen) return null;
  const { product } = pen;
  const set = productOf(product)?.set;
  if (set) {
    // A furniture set: all its pieces where a click puts them
    const next = placeSet(v, current().place, set, q.x, q.y);
    const key = next
      ? next.objects
          .slice(v.objects.length)
          .map((o) => `${o.x},${o.y}`)
          .join(';')
      : `none:${Math.round(q.x * 20)},${Math.round(q.y * 20)}`;
    return target(`set:${product}:${key}`, () =>
      line({ edit: next ? () => next : undefined, hint: next ? null : `Ikke plass til ${productOf(product)?.name.toLowerCase() ?? 'settet'} her` }),
    );
  }
  const f = productOf(product)?.footprint;
  if (!f) return null;
  const next = addObject(v, current().place, product, q.x, q.y);
  const o = next?.objects[next.objects.length - 1];
  if (!next || !o) {
    const key = `obj:none:${Math.round(q.x * 20)},${Math.round(q.y * 20)}`;
    const b = footprintBox({ x: q.x, y: q.y, rot: 0 }, f);
    const invalid: Invalid = f.round ? { circle: { cx: q.x, cy: q.y, r: f.w / 2 } } : { rect: b };
    return target(key, () => line({ hint: `Ikke plass til ${productOf(product)?.name.toLowerCase() ?? 'varen'} her`, invalid }));
  }
  return target(`obj:${product}:${o.x},${o.y}`, () => line({ edit: () => next, hint: null }));
}

/** Shift held over Disker og podier (PR 2). */

/** By a side of a counter of Disker og podier (PR 3). */
const ONTO_HINT = 'Inntil disken: klikk for å bygge på, dra for å tegne påbygget · kanten mot disken står fast';

/** On a grip of the chosen counter (K14). */
/** A grip of what is chosen dragged (plan/grips.ts): what a release stores with its outer size in the pill, what goes away
 *  hatched; refused, the reason, hatched where it would stand when it has no room. */
function gripTarget(r: GripDraw): NextTarget {
  const key = `grip:${r.key}`;
  if ('error' in r) return target(key, () => line({ hint: r.error, ...(r.invalid && { invalid: { rect: r.invalid } }) }));
  return target(key, () => line({ edit: () => r.v, hint: null, erased: r.erased, pill: { ...r.pill, width: 'wall' } }));
}

/** Disker og podier pointing (K10): on a counter, a click chooses it and nothing is shown; elsewhere the section a click
 *  stores (250 × 250 with Shift or Fin), dimmed, or hatched where it has no room. */
function podiumHover(p: NextInput, q: P): NextTarget | null {
  if (counterUnder(p, q)) return target(`pod:on`, () => line({ hint: 'Klikk for å velge disken' }));
  const r = podiumStart(p, q, !!p.fine);
  return r ? podiumTarget(r, false) : null;
}

/** What a click or drag of Disker og podier stores (K10), with its outer size in the pill while dragging (a påbygg: its
 *  own size c/c, then the counter's after, PR 3); hatched with the reason where it has no room. */
function podiumTarget(r: PodiumDraw, pill = true): NextTarget {
  const box = (o: PlacedObject) => footprintBox(o, objectFootprint(current().place, o)!);
  const b = box(r.o);
  const key = `pod:${'error' in r ? 'x' : ''}:${JSON.stringify(r.o)}:${JSON.stringify(r.cell)}`;
  if ('error' in r) return target(key, () => line({ hint: feilTekst(r.error), invalid: { rect: box(r.cell) } }));
  const size = `${mm(b.x1 - b.x0)} × ${mm(b.y1 - b.y0)} · H ${podiumHeights(r.o)
    .map((x) => mm(x / 1000))
    .join('/')}`;
  const c = box(r.cell);
  const face = (2 * COUNTER_FACE) / 1000;
  const text = r.onto ? `+ ${mm(c.x1 - c.x0 - face)} × ${mm(c.y1 - c.y0 - face)} · ${size}` : size;
  const hint = r.onto && !pill ? ONTO_HINT : null;
  return target(key, () => line({ edit: () => r.v, hint, ...(pill && { pill: { a: [b.x0, b.y1], b: [b.x1, b.y1], width: 'wall', text } }) }));
}

/**
 * Shelves from module m0 to m1 on a face at the start height: one in a free felt, a row over a drag (felts that cannot
 * take one are skipped, H2). Over one felt that cannot, hatched with the reason; over one that has shelves, the hint
 * that a click selects them.
 */
function shelfTarget(v: Variant, wallId: string, s: FaceSide, m0: number, m1: number, pressed: boolean): NextTarget {
  return target(`shelf:${wallId}:${s}:${m0}:${m1}`, () => {
    const w = v.walls.find((x) => x.id === wallId)!;
    const y = penHeight(v, current().rules, wallId, s, m0, m1);
    const seg = (a: number, b: number) => faceSegment(w, s, Math.min(a, b), Math.max(a, b) + 1, 0);
    if (m0 === m1) {
      const r = addShelf(v, current().rules, wallId, m0, s, y);
      if ('error' in r) return line({ hint: feilTekst(r.error), invalid: { seg: seg(m0, m0), width: 'print' } });
      if (r.existing) return line({ hint: 'Feltet har hylle · klikk for å velge den' });
      return line({ edit: () => r.v, hint: null });
    }
    const r = addShelfRow(v, current().rules, wallId, m0, m1, s, y);
    if (!r.ids.length) return line({ hint: 'Ingen av feltene kan ta hylle her', invalid: { seg: seg(m0, m1), width: 'print' } });
    const [a, b] = seg(m0, m1);
    const text = `${r.ids.length} ${r.ids.length === 1 ? 'hylle' : 'hyller'} · ${mm(y)}`;
    return line({ edit: () => r.v, hint: null, pill: pressed ? { a, b, width: 'print', text } : undefined });
  });
}

/** The carpet brush dragged: the area, laid the cheapest way. */
function fillTarget(p: NextInput, product: string, rect: Rect): NextTarget | null {
  const roll = p.floor.rollWidth;
  if (!roll) return null;
  return target(`fill:${product}:${rect.i},${rect.j},${rect.w},${rect.h}`, () =>
    area({ edit: (x) => fillCarpet(x, product, roll, current().pricing.carpet, rect), hint: null }),
  );
}

/** What a click with the carpet brush does here: recolour the lane under it, or fill the free floor. */
function carpetClickTarget(p: NextInput, product: string, q: P): NextTarget | null {
  const roll = p.floor.rollWidth;
  if (!roll) return null;
  const { i, j } = p.floor.cellOf(q);
  const under = tileAt(p.v.floor.tiles, i, j);
  if (under && (!under.roll || under.product === product)) return null;
  return target(`carpet:${product}:${under ? `${under.i},${under.j},${under.w},${under.h}` : 'free'}`, () =>
    area({ edit: (x) => carpetClick(x, product, roll, current().pricing.carpet, [i, j]), hint: null }),
  );
}
