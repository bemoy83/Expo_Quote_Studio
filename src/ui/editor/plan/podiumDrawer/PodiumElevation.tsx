// A side of a counter of Disker og podier seen from outside (trinn 2): its posts, rails and parts, each split by the
// shelves of its section into light openings (Byggeregler K16, K19), each a plate in the counter's colour, open to the
// inside or a sliding door (K17), what is chosen toned; under it the parts' outer lengths and the whole, to the left the
// shelves and their heights from the floor to the top of the rail, and the outer height (K12; never CC, Bjørn 15.11). A click on a part chooses the light opening under
// the pointer (the part when it has no shelves), a click on what is chosen goes back to the whole side. On top of each
// section a grip «75 cm» sets its height (K18), on each shelf rail a grip «Hylle 50 cm» moves the shelf (K19): both
// snap to the 250 grid, show live and are set on release. Print (K20) shows its share of the motif in each window of
// plate and door; a decal is chosen by a click and moved or scaled by its handles, set on release. A textile frame on
// the side (K24) is drawn over the plates as on a wall, the counter's own measures still under and beside it.
import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import type { Motif } from '../../../../domain/types';
import { useSweep, type PaintTool } from '../paintTools';
import { heightName, HEIGHTS, outerHeight } from '../../../../domain/podiums';
import { shelfStop } from '../../../../domain/podiumShelves';
import { RECIPES } from '../../../../foga/recipes';
import { railDepth, railHeight } from '../../../../foga/profiles';
import { cornerNode } from '../../../../foga/nodes';
import { ALU, ALU_POST, BORDER_STRONG, INK, INK_MUTED, SUNKEN } from '../../../colors';
import { useElementSize } from '../../../useElementSize';
import { Chain } from '../DimChain';
import { DIM_NEAR as NEAR, DIM_TOTAL as TOTAL } from '../dims';
import { planScale, sizePx } from '../planScale';
import { frame, MIN_VIEW } from '../wallDrawer/elevationMeasure';
import { findMotif } from '../../../motifs';
import { plateColor } from '../../../grunnlag';
import { ElevationGrip, Handles, Print, type Edge } from '../drawerParts';
import { TextileFace } from '../elevation';
import { lightBands, type ElevationDecal, type ElevationFrame, type ElevationPart, type ElevationPrint } from './podiumView';
import { EPS } from '../../../../domain/geom';

const R = RECIPES.counter;
const RAIL = railHeight(R.rail) / 1000;
const POST = railDepth(cornerNode(R.nodes)) / 1000;
/** How far a door leaf goes past the middle, m (K17). */
const DOOR = R.door.overlap / 1000;

/** What is chosen on the side: a part (left to right) and in it a light opening (from the floor), or the whole part. */
export interface ElevationPick {
  part: number;
  light?: number;
}

interface Props {
  parts: ElevationPart[];
  /** Outer length and the highest CC, mm. */
  length: number;
  h: number;
  title: string;
  fill: string;
  /** None: the whole side. */
  chosen?: ElevationPick;
  /** Left out: the drawing is fixed (the work order). */
  onPick?: (p: ElevationPick | undefined) => void;
  /** The section `section` (index in the counter) dragged to CC `h`. */
  onHeight?: (section: number, h: number) => void;
  /** The shelf at CC `from` in section `section` dragged to `to`. */
  onShelf?: (section: number, from: number, to: number) => void;
  /** Print and decals on the side (K20), and the motifs they show. */
  prints?: ElevationPrint[];
  decals?: ElevationDecal[];
  motifs?: Motif[];
  /** The textile frames on the side (K24), over its plates. */
  frames?: ElevationFrame[];
  /** The decal chosen; a click on a decal chooses it. */
  decal?: string;
  onDecal?: (id: string | undefined) => void;
  /** Decal `id` moved or scaled: its new size and centre height (mm) and how far its centre went right. */
  onDecalBox?: (id: string, box: { w: number; h: number; dx: number; y: number }) => void;
  /** The counter's longest side and each section's CC, mm (counterFrame): every side drawn in its scale, in the middle
   *  with the floor in the same place, at least 1 040 high (`MIN_VIEW.podium`). Left out: the side fills the drawing
   *  (the work order). */
  fit?: { length: number; heights: number[] };
  /** A paint tool out (Farge og profilering, as the wall drawer's): pressing a light opening calls `at` (`first`), and so
   *  does each one swept over while pressed with the brush; no part is chosen by a click then. */
  paint?: { tool: PaintTool; at: (part: number, light: number, first: boolean) => void };
  /** The map that picks a side, fixed in the top left corner (detail only); the drawing gives way right or down,
   *  whichever leaves it larger. */
  map?: ReactNode;
}

/** Room between the map and the drawing, px. */
const MAP_GAP = 12;

/** A decal being moved (`move`) or scaled by an edge, from where the pointer went down (m in the drawing). */
interface DecalDrag {
  id: string;
  edge: Edge | 'move';
  sx: number;
  sy: number;
  from: { x0: number; x1: number; y0: number; y1: number };
  box: { x0: number; x1: number; y0: number; y1: number };
}

type Drag = { section: number; y0: number } & (
  { kind: 'top'; h0: number; h: number } | { kind: 'shelf'; from: number; to: number; h: number; shelves: number[] }
);

/** The nearest height on the grid (K18). */
const snap = (mm: number) => HEIGHTS.reduce((a, b) => (Math.abs(b - mm) < Math.abs(a - mm) ? b : a));

/** The drawing's view box: a frame `Lf` long (the counter's longest side) and `H` high, the side `L` long in its middle;
 *  with a map in the top left corner the room it takes is left out to its right or under it, whichever leaves the
 *  drawing larger. `top`: the drawing's own top, for the title. */
function place(size: { w: number; h: number } | null, Lf: number, L: number, H: number, map: { w: number; h: number } | null, minView?: number) {
  const fit = (s: typeof size) => {
    const f = frame(s, Lf, H, [], { chainOver: true, minView });
    return { x0: f.x0, y0: f.y0, w: f.width, h: f.height, u: f.u, top: f.top };
  };
  let b = fit(size);
  if (size && map) {
    const rw = map.w + MAP_GAP;
    const rh = map.h + MAP_GAP;
    const right = fit({ w: Math.max(1, size.w - rw), h: size.h });
    const down = fit({ w: size.w, h: Math.max(1, size.h - rh) });
    // The smaller unit is the larger drawing
    b =
      right.u <= down.u
        ? { ...right, x0: right.x0 - rw * right.u, w: right.w + rw * right.u }
        : { ...down, y0: down.y0 - rh * down.u, h: down.h + rh * down.u };
  }
  // The side in the middle of the frame
  return { viewBox: `${b.x0 - (Lf - L) / 2} ${b.y0} ${b.w} ${b.h}`, u: b.u, top: b.top };
}

export function PodiumElevation({
  parts: given,
  length,
  h: hTop,
  title,
  fill,
  chosen,
  onPick,
  onHeight,
  onShelf,
  prints = [],
  decals = [],
  motifs = [],
  frames = [],
  decal,
  onDecal,
  onDecalBox,
  fit,
  map,
  paint,
}: Props) {
  const sweep = useSweep();
  const box = useRef<HTMLDivElement>(null);
  const mapBox = useRef<HTMLDivElement>(null);
  const mapSize = useElementSize(mapBox, true);
  const svg = useRef<SVGSVGElement>(null);
  const size = useElementSize(box, true);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [dd, setDd] = useState<DecalDrag | null>(null);
  // While a top or a shelf is dragged its section is drawn as it would be
  const parts = drag
    ? given.map((p) => {
        if (p.part.section !== drag.section) return p;
        if (drag.kind === 'top') return { ...p, h: drag.h };
        return { ...p, shelves: p.shelves.map((y) => (y === drag.from ? drag.to : y)) };
      })
    : given;
  const h = drag ? Math.max(...parts.map((p) => p.h)) : hTop;
  const L = length / 1000;
  // One scale for every side of the counter (the drawers' one zoom rule, frame): its longest side and highest section,
  // the section being dragged as high as it is dragged, so the whole counter is the thing shown; at least 1 040
  const heights = fit?.heights.map((x, i) => (drag?.kind === 'top' && drag.section === i ? drag.h : x)) ?? [];
  const H = outerHeight(Math.max(h, ...heights)) / 1000;
  const view = place(size, Math.max(L, (fit?.length ?? 0) / 1000), L, H, mapSize?.w ? mapSize : null, fit ? MIN_VIEW.podium : undefined);
  const sc = planScale(1 / view.u, {});
  const px = (n: number) => sizePx(sc, n);
  const x = (mm: number) => mm / 1000;
  /** The drawing's y (floor at H, down) of CC `mm`: the underside of a rail standing there. */
  const yAt = (mm: number) => H - mm / 1000;
  const nodes = [...new Set(parts.flatMap((p) => [p.n0, p.n1]))].sort((a, b) => a - b);
  const post = (n: number) => {
    const c = x(n);
    const x0 = Math.min(Math.max(c - POST / 2, 0), L - POST);
    // As high as the highest part it holds
    const hi = Math.max(...parts.filter((p) => Math.abs(p.n0 - n) < EPS || Math.abs(p.n1 - n) < EPS).map((p) => p.h));
    return <rect key={`n${n}`} x={x0} y={yAt(outerHeight(hi))} width={POST} height={outerHeight(hi) / 1000} fill={ALU_POST} />;
  };
  const chainTs = [0, ...nodes.slice(1, -1).map(x), L];
  // The shelves from the floor, then the top (K19): one chain to the left
  const shelfYs = [...new Set(parts.flatMap((p) => p.shelves))].filter((y) => y < h).sort((a, b) => b - a);
  const svgPt = (e: PointerEvent) => {
    const m = svg.current?.getScreenCTM();
    return m ? new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()) : { x: 0, y: 0 };
  };
  const svgY = (e: PointerEvent) => svgPt(e).y;
  // K20: a decal moved by its body or scaled by an edge, in mm (y up), no smaller than 50
  const decalDown = (e: PointerEvent, d: ElevationDecal, edge: Edge | 'move') => {
    e.stopPropagation();
    (svg.current as Element | null)?.setPointerCapture(e.pointerId);
    const q = svgPt(e);
    const box = { x0: d.x0, x1: d.x1, y0: d.y0, y1: d.y1 };
    setDd({ id: d.id, edge, sx: q.x, sy: q.y, from: box, box });
    onDecal?.(d.id);
  };
  const decalMove = (e: PointerEvent) => {
    if (!dd) return;
    const q = svgPt(e);
    const dx = (q.x - dd.sx) * 1000;
    const dy = -(q.y - dd.sy) * 1000;
    const f = dd.from;
    const MIN = 50;
    const b = { ...f };
    if (dd.edge === 'move') Object.assign(b, { x0: f.x0 + dx, x1: f.x1 + dx, y0: f.y0 + dy, y1: f.y1 + dy });
    else {
      if (dd.edge.includes('l')) b.x0 = Math.min(f.x0 + dx, f.x1 - MIN);
      if (dd.edge.includes('r')) b.x1 = Math.max(f.x1 + dx, f.x0 + MIN);
      if (dd.edge.includes('t')) b.y1 = Math.max(f.y1 + dy, f.y0 + MIN);
      if (dd.edge.includes('b')) b.y0 = Math.min(f.y0 + dy, f.y1 - MIN);
    }
    setDd({ ...dd, box: b });
  };
  const decalUp = () => {
    if (!dd) return;
    const { from: f, box: b } = dd;
    if (JSON.stringify(f) !== JSON.stringify(b))
      onDecalBox?.(dd.id, {
        w: Math.round(b.x1 - b.x0),
        h: Math.round(b.y1 - b.y0),
        dx: Math.round((b.x0 + b.x1 - f.x0 - f.x1) / 2),
        y: Math.round((b.y0 + b.y1) / 2),
      });
    setDd(null);
  };
  const sections = [...new Set(parts.map((p) => p.part.section))].map((section) => {
    const ps = parts.filter((p) => p.part.section === section);
    return { section, h: ps[0].h, shelves: ps[0].shelves, x: x((Math.min(...ps.map((p) => p.x0)) + Math.max(...ps.map((p) => p.x1))) / 2) };
  });
  /** What each light opening of a part is as drawn (K16). */
  const kindsOf = (p: ElevationPart) => p.lights;
  /** A light opening's box in the drawing: from the underside of the rail over it down to the top of the rail under it
   *  (the bottom rail stands also where it is open, K16). */
  const lightY = (p: ElevationPart, li: number): [number, number] => {
    const [c0, c1] = lightBands(p)[li];
    return [yAt(c1), li === 0 ? H - RAIL : yAt(outerHeight(c0))];
  };
  // The chosen part or light opening, toned over the print
  const tint = (() => {
    const p = chosen && parts[chosen.part];
    if (!p) return null;
    const [y0, y1] = chosen.light === undefined ? [yAt(outerHeight(p.h)), H] : lightY(p, chosen.light);
    return <rect x={x(p.x0)} y={y0} width={x(p.x1 - p.x0)} height={y1 - y0} />;
  })();
  const pick = (i: number, light: number | undefined) => onPick?.(chosen?.part === i && chosen.light === light ? undefined : { part: i, light });

  /** A grip at (cx, cy) labelled `label`, dragged up and down (the drawers' one grip, ElevationGrip). */
  const grip = (
    key: string,
    cx: number,
    cy: number,
    label: string,
    live: boolean,
    start: (y0: number) => Drag,
    move: (d: Drag, mm: number) => Drag,
    done: (d: Drag) => void,
  ) => (
    <ElevationGrip
      key={key}
      cx={cx}
      cy={cy}
      label={label}
      live={live}
      px={px}
      onStart={(e) => setDrag(start(svgY(e)))}
      onDrag={(e) => {
        if (!drag) return;
        const next = move(drag, (drag.y0 - svgY(e)) * 1000);
        if (JSON.stringify(next) !== JSON.stringify(drag)) setDrag(next);
      }}
      onEnd={() => {
        if (drag) done(drag);
        setDrag(null);
      }}
      onCancel={() => setDrag(null)}
    />
  );
  const topGrip = (t: (typeof sections)[number]) =>
    grip(
      `t${t.section}`,
      t.x,
      yAt(t.h + railHeight(R.rail) / 2),
      heightName(t.h),
      drag?.kind === 'top' && drag.section === t.section,
      (y0) => ({ kind: 'top', section: t.section, y0, h0: t.h, h: t.h }),
      (d, mm) => (d.kind === 'top' ? { ...d, h: snap(d.h0 + mm) } : d),
      (d) => {
        if (d.kind === 'top' && d.h !== d.h0) onHeight?.(d.section, d.h);
      },
    );
  // A shelf's grip keeps its key while it is dragged (by where it started), so the pointer stays captured
  const shelfGrips = (t: (typeof sections)[number]) =>
    t.shelves.map((y) => {
      const live = drag?.kind === 'shelf' && drag.section === t.section && drag.to === y;
      const from = live ? drag.from : y;
      return grip(
        `s${t.section}:${from}`,
        t.x,
        yAt(y + railHeight(R.rail) / 2),
        `Hylle ${heightName(y)}`,
        live,
        (y0) => ({ kind: 'shelf', section: t.section, y0, from: y, to: y, h: t.h, shelves: [...t.shelves] }),
        (d, mm) => (d.kind === 'shelf' ? { ...d, to: shelfStop({ h: d.h, shelves: d.shelves }, d.from, d.from + mm) } : d),
        (d) => {
          if (d.kind === 'shelf' && d.to !== d.from) onShelf?.(d.section, d.from, d.to);
        },
      );
    });

  return (
    <div className="wd-view">
      <div ref={box} className="wd-fit">
        {map && (
          <div ref={mapBox} className="podium-map-slot">
            {map}
          </div>
        )}
        <svg
          ref={svg}
          className="wd-svg"
          viewBox={view.viewBox}
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label={`${title}, ${length} mm`}
          onPointerMove={decalMove}
          onPointerUp={decalUp}
          onPointerCancel={() => setDd(null)}
        >
          {parts.map((p, i) => {
            const w = x(p.x1 - p.x0);
            const x0 = x(p.x0);
            const kinds = kindsOf(p);
            const bands = lightBands(p);
            return (
              <g key={p.key}>
                {bands.map((_, li) => {
                  const kind = kinds[li] ?? null;
                  const [y0, y1] = lightY(p, li);
                  const open = kind === 'open';
                  return (
                    <g
                      key={li}
                      style={{ cursor: onPick ? 'pointer' : undefined }}
                      onClick={() => !paint && pick(i, bands.length > 1 ? li : undefined)}
                      {...(paint && sweep(paint.tool, (first) => paint.at(i, li, first)))}
                    >
                      {/* The plate, or the inside seen through an open light opening (no plates between the sections, K16) */}
                      <rect x={x0} y={y0} width={w} height={y1 - y0} fill={open ? SUNKEN : p.rals?.[li] ? plateColor(p.rals[li]!) : fill} />
                      {open && <rect x={x0} y={y0} width={w} height={y1 - y0} fill={INK} fillOpacity={0.06} />}
                      {/* K17: two leaves in the channel, overlapping in the middle */}
                      {kind === 'door' && (
                        <g fill="none" stroke={INK_MUTED} strokeWidth={px(0.75)}>
                          <rect x={x0 + px(3)} y={y0 + px(3)} width={w / 2 + DOOR - px(3)} height={y1 - y0 - px(6)} />
                          <rect x={x0 + w / 2 - DOOR} y={y0 + px(6)} width={w / 2 + DOOR - px(3)} height={y1 - y0 - px(12)} />
                        </g>
                      )}
                      {open && y1 - y0 > px(14) && (
                        <text
                          x={x0 + w / 2}
                          y={(y0 + y1) / 2}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          style={{ font: `500 ${px(10)}px var(--font-ui)`, fill: INK_MUTED }}
                          pointerEvents="none"
                        >
                          åpen
                        </text>
                      )}
                    </g>
                  );
                })}
                {/* Top rail, the shelves' rails (K19), and the bottom rail, also where it is open (K16) */}
                <g pointerEvents="none" fill={ALU}>
                  <rect x={x0} y={yAt(outerHeight(p.h))} width={w} height={RAIL} />
                  {p.shelves.map((y) => (
                    <rect key={y} x={x0} y={yAt(outerHeight(y))} width={w} height={RAIL} />
                  ))}
                  <rect x={x0} y={H - RAIL} width={w} height={RAIL} />
                </g>
              </g>
            );
          })}
          {/* K20: print in every window of plate and door, its share of the motif; decals over it */}
          <g pointerEvents="none">
            {!drag &&
              prints.map((w, i) => {
                const m = findMotif(motifs, w.motif);
                return m && <Print key={i} m={m} x={x(w.x0)} y={yAt(w.y1)} width={x(w.x1 - w.x0)} height={(w.y1 - w.y0) / 1000} crop={w.crop} />;
              })}
          </g>
          {!drag &&
            decals.map((d) => {
              const m = findMotif(motifs, d.motif);
              const b = dd?.id === d.id ? dd.box : d;
              return (
                <g
                  key={d.id}
                  pointerEvents={paint ? 'none' : undefined}
                  style={{ cursor: onDecalBox ? 'move' : undefined }}
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={onDecalBox && ((e) => decalDown(e, d, 'move'))}
                >
                  {m ? (
                    <Print m={m} x={x(b.x0)} y={yAt(b.y1)} width={x(b.x1 - b.x0)} height={(b.y1 - b.y0) / 1000} />
                  ) : (
                    <rect x={x(b.x0)} y={yAt(b.y1)} width={x(b.x1 - b.x0)} height={(b.y1 - b.y0) / 1000} fill={SUNKEN} />
                  )}
                </g>
              );
            })}
          {nodes.map(post)}
          {/* K24: the textile frames outside the plates and posts, as built: a click goes to the part under it */}
          {!drag && (
            <g pointerEvents="none">
              {frames.map((f) => (
                <TextileFace
                  key={f.id}
                  x={x(f.x0)}
                  y={H - f.h / 1000}
                  w={x(f.x1 - f.x0)}
                  h={f.h / 1000}
                  m={f.fill === 'print' ? findMotif(motifs, f.motif) : undefined}
                  fill={f.fill}
                  u={view.u}
                />
              ))}
            </g>
          )}
          {/* What is chosen, toned over the print */}
          <g fill={INK} fillOpacity={0.12} pointerEvents="none">
            {tint}
          </g>
          {!drag &&
            decals
              .filter((d) => d.id === decal)
              .map((d) => {
                const b = dd?.id === d.id ? dd.box : d;
                return (
                  <Handles
                    key={d.id}
                    k={0.45}
                    x={x(b.x0)}
                    y={yAt(b.y1)}
                    w={x(b.x1 - b.x0)}
                    h={(b.y1 - b.y0) / 1000}
                    onDown={(e, edge) => decalDown(e, d, edge)}
                  />
                );
              })}
          {onShelf && sections.flatMap(shelfGrips)}
          {onHeight && sections.map(topGrip)}
          <line x1={-px(12)} y1={H} x2={L + px(12)} y2={H} stroke={BORDER_STRONG} strokeWidth={px(1)} />
          <g pointerEvents="none">
            <text x={L / 2} y={view.top + px(14)} textAnchor="middle" style={{ font: `500 ${px(11.5)}px var(--font-ui)`, fill: INK_MUTED }}>
              {title}
            </text>
            {chainTs.length > 2 && <Chain sc={sc} axis="x" at={H + px(NEAR)} ts={chainTs} dir={1} />}
            <Chain sc={sc} axis="x" at={H + px(chainTs.length > 2 ? TOTAL : NEAR)} ts={[0, L]} dir={1} />
            {shelfYs.length > 0 && <Chain sc={sc} axis="y" at={-px(NEAR)} ts={[yAt(outerHeight(h)), ...shelfYs.map((y) => yAt(outerHeight(y))), H]} dir={-1} />}
            <Chain sc={sc} axis="y" at={-px(shelfYs.length ? TOTAL : NEAR)} ts={[yAt(outerHeight(h)), H]} dir={-1} />
          </g>
        </svg>
      </div>
    </div>
  );
}
