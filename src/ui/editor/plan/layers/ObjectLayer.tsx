// Furniture in the plan. A counter (Byggeregel K1) is drawn in its plates' colour (K6) with one outline round it, solid
// where it is closed and dashed where it is open (the back, the inside of an L), and a line where two parts meet
// (CounterLines.tsx).
import { COUNTER_FACE } from '../../../../foga/counter';
import { useId } from 'react';
import { mainGroupOf } from '../../../../catalog/groups';
import { lightsOf, partKey, podiumParts, type PodiumPart } from '../../../../domain/podiumFaces';
import { lineOf } from '../../../../domain/podiumSections';
import { counterBuildOf, toPlan } from '../../../../domain/counterShape';
import { RECIPES } from '../../../../foga/recipes';
import { counterRal, objectBoxes, objectFootprint } from '../../../../domain/objects';
import type { Motif, PlacedObject } from '../../../../domain/types';
import { podiumDecals, podiumPrints } from '../../../../domain/podiumDecor';
import type { Crop } from '../../../../domain/print';
import { findMotif } from '../../../motifs';
import { Print } from '../drawerParts';
import { BLOCK, INK } from '../../../colors';
import { current, plateColor, productOf, useGrunnlag } from '../../../grunnlag';
import { linePx, usePlanScale } from '../planScale';
import type { PlanState } from '../nextArea';
import type { LayerCtx, Part, PartGroup } from './parts';
import type { Layer, Tool } from '../../tools';
import type { PlanSelection } from '../selection';
import { counterOutline } from '../counterOutline';
import { COUNTER_EDGE, DIMMED, HALO, HALO_OPACITY, outlineHalo } from '../planStyle';
import { CounterLines } from './CounterLines';
import { GONE_FILL } from './erasing';

/** Furniture by its footprint; one that collides is outlined in red. As parts (parts.tsx): one per piece. */
export function objectParts(
  { v, bad }: PlanState,
  { gone, hatch, sc }: LayerCtx,
  props: {
    selection: PlanSelection;
    tool: Tool;
    dim: (...layers: Layer[]) => number;
    /** A main product group the panel has hidden. */
    off: (group: string) => boolean;
    /** The motifs print and decals on a counter show (K20). */
    motifs?: Motif[];
  },
): PartGroup[] {
  const { selection, tool, dim, off, motifs } = props;
  // A piece of a furniture set chosen: its whole set has the halo, as it moves and turns as one (docs/pille-og-skuff.md, Møbel)
  const chosenSet = v.objects.find((o) => o.id === selection.objectId)?.set;
  const parts: Part[] = v.objects.flatMap((o) => {
    const f = objectFootprint(current().place, o);
    const counter = productOf(o.product)?.counter;
    // A counter in its plates' colour (K6), other furniture in its own
    const col = counter ? plateColor(counterRal(o)) : (current().idx.byArtnr.get(o.product)?.variant.color ?? 'oklch(0.3 0.004 250)');
    if (!f) return [];
    const isBad = bad.has(o.id);
    const sel = selection.objectId === o.id || (!!chosenSet && o.set === chosenSet);
    const stroke = isBad ? BLOCK : INK;
    // A thin ink edge round the furniture's own colour (docs/arbeidstegning.md, Linjer og felles stil), red and heavier when colliding; chosen is
    // the plan's halo round it, as for walls, takdrager, textile and shelves (docs/arbeidstegning.md, Linjer og felles stil)
    const sw = isBad ? Math.max(0.06, linePx(sc, 2)) : linePx(sc, 0.75);
    const halo = { fill: 'none', stroke: HALO, strokeWidth: outlineHalo(sc) };
    const g = gone('object', o.id);
    const op = off(mainGroupOf(productOf(o.product)?.group)) ? DIMMED : undefined;
    // A counter (K1, K10): one shape round all its sections, closed sides solid, open sides a hairline (CounterShape)
    if (counter)
      return {
        key: o.id,
        el: (
          <g>
            <CounterShape o={o} fill={col} stroke={stroke} bad={isBad} sel={sel} gone={g ? hatch : null} opacity={op} motifs={motifs} />
            <CounterLines b={counterBuildOf(o)} at={o} divide={linePx(sc, 0.75)} opacity={op} />
          </g>
        ),
      };
    // Turned round its middle: also between the quarters (15° steps, the turn grip)
    const shape = (fill: string, props: object) =>
      f.round ? (
        <circle cx={o.x} cy={o.y} r={f.w / 2} fill={fill} {...props} />
      ) : (
        <rect x={-f.w / 2} y={-f.d / 2} width={f.w} height={f.d} rx={0.03} transform={`translate(${o.x} ${o.y}) rotate(${o.rot})`} fill={fill} {...props} />
      );
    return {
      key: o.id,
      el: (
        <g>
          {sel && shape('none', { ...halo, strokeOpacity: HALO_OPACITY })}
          {shape(col, {
            stroke,
            strokeWidth: sw,
            opacity: op,
            fillOpacity: g ? GONE_FILL : undefined,
            style: { cursor: tool === 'select' && f.round ? 'move' : undefined },
          })}
          {g && shape(hatch, {})}
        </g>
      ),
    };
  });
  return [{ key: 'objects', opacity: dim('objects'), events: true, parts }];
}

/**
 * A counter seen from above (Byggeregler K8, K10): its plates' colour over all its sections, one halo round them when
 * chosen, and one outline round the whole counter (counterOutline): solid along the closed sides, a faint hairline along
 * the open ones (K16). Both strokes lie inside the outer edge, so the counter is drawn no
 * wider than it is: each is twice as wide and clipped to the counter.
 */
function CounterShape({
  o,
  fill,
  stroke,
  bad,
  sel,
  gone,
  opacity,
  motifs,
}: {
  o: PlacedObject;
  fill: string;
  stroke: string;
  bad: boolean;
  sel: boolean;
  gone: string | null;
  opacity?: number;
  motifs?: Motif[];
}) {
  const { place } = useGrunnlag();
  const sc = usePlanScale();
  const clip = `counter${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const boxes = objectBoxes(place, o);
  const each = (props: object) => boxes.map((r, i) => <rect key={i} x={r.x0} y={r.y0} width={r.x1 - r.x0} height={r.y1 - r.y0} {...props} />);
  const closed = bad ? Math.max(0.03, linePx(sc, 2)) : linePx(sc, COUNTER_EDGE.closed);
  const open = linePx(sc, COUNTER_EDGE.open);
  return (
    <g opacity={opacity}>
      <defs>
        <clipPath id={clip}>{each({})}</clipPath>
      </defs>
      {sel && <g opacity={HALO_OPACITY}>{each({ fill: 'none', stroke: HALO, strokeWidth: outlineHalo(sc) })}</g>}
      {each({ fill, fillOpacity: gone ? GONE_FILL : undefined })}
      {gone && each({ fill: gone })}
      <g clipPath={`url(#${clip})`}>
        <PrintMarks o={o} motifs={motifs} />
        <DoorMarks o={o} stroke={stroke} />
        {counterOutline(place, o).map((s, i) => (
          <line
            key={i}
            x1={s.a[0]}
            y1={s.a[1]}
            x2={s.b[0]}
            y2={s.b[1]}
            stroke={stroke}
            strokeWidth={2 * (s.open ? open : closed)}
            strokeOpacity={s.open ? COUNTER_EDGE.openOpacity : undefined}
          />
        ))}
      </g>
    </g>
  );
}

/** Print and decals on the sides of a counter of Disker og podier seen from above (K20): a thin band of the motif just
 *  inside the outer face, as long as the print or decal. Drawn in the counter's own frame, mm. */
function PrintMarks({ o, motifs }: { o: PlacedObject; motifs?: Motif[] }) {
  const sc = usePlanScale();
  if (!o.sections?.some((s) => s.sides) || !motifs?.length) return null;
  const ratio = (id: string) => findMotif(motifs, id)?.ratio ?? 0;
  const t = linePx(sc, 3) * 1000;
  const face = COUNTER_FACE;
  const band = (key: string, p: PodiumPart, t0: number, t1: number, motif: string, crop?: Crop) => {
    const m = findMotif(motifs, motif);
    if (!m) return null;
    const outer = p.at + p.out * face;
    const inner = outer - p.out * t;
    const [c0, c1] = [Math.min(outer, inner), Math.max(outer, inner)];
    const box = p.axis === 'z' ? { x: t0, y: c0, width: t1 - t0, height: c1 - c0 } : { x: c0, y: t0, width: c1 - c0, height: t1 - t0 };
    return <Print key={key} m={m} {...box} crop={crop ?? [0, 0.45, 1, 0.55]} />;
  };
  return (
    <g transform={`translate(${o.x} ${o.y}) rotate(${o.rot}) scale(0.001)`} pointerEvents="none">
      {podiumPrints(o.sections, ratio).map((w, i) =>
        band(`p${i}`, w.part, w.t0, w.t1, w.motif, [w.crop[0], (w.crop[1] + w.crop[3]) / 2 - 0.02, w.crop[2], (w.crop[1] + w.crop[3]) / 2 + 0.02]),
      )}
      {podiumDecals(o.sections).map((d) => band(d.decal.id, d.part, d.t0, d.t1, d.decal.motif))}
    </g>
  );
}

/** A sliding door in a side of Disker og podier seen from above (K17): its two leaves as two lines just inside the outer
 *  face, overlapping in the middle. */
function DoorMarks({ o, stroke }: { o: PlacedObject; stroke: string }) {
  const sc = usePlanScale();
  if (!o.sections?.some((s) => s.sides)) return null;
  const doors = podiumParts(o.sections).filter((p) => lightsOf(o.sections, p).includes('door'));
  const face = COUNTER_FACE;
  const { door } = RECIPES.counter;
  return (
    <g stroke={stroke} strokeWidth={linePx(sc, 0.75)}>
      {doors.flatMap((p) => {
        const mid = (p.a + p.b) / 2;
        const leaf = (a: number, b: number, inset: number) => {
          const at = p.at + p.out * (face - inset);
          const [u, w] = lineOf(p.axis, at, a, b).map((q) => toPlan(o, q));
          return <line key={`${partKey(p)}${inset}`} x1={u[0]} y1={u[1]} x2={w[0]} y2={w[1]} />;
        };
        return [leaf(p.a + 20, mid + door.overlap * 3, 30), leaf(mid - door.overlap * 3, p.b - 20, 55)];
      })}
    </g>
  );
}
