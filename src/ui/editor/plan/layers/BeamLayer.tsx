// The frame in the plan: takdragere, posts and the foot plates under walls that stand free.
import { RECIPES } from '../../../../foga/recipes';
import type { CalcResult } from '../../../../calc/calc';
import { beamOffsets } from '../../../../calc/beams/beamOffsets';
import { DIM_NEAR } from '../dims';
import { Chain } from '../DimChain';
import type { InnerBeam, Point, Variant } from '../../../../domain/types';
import { INK, INK_MUTED, SURFACE } from '../../../colors';
import { linePx, sizePx, usePlanScale, type PlanScale } from '../planScale';
import type { PlanState } from '../nextArea';
import type { Part, PartGroup, LayerCtx } from './parts';
import { BEAM_FILL, beamBody, beamDash, footDash, footStroke, HALO, HALO_OPACITY, haloWidth, postSize } from '../planStyle';
import { current } from '../../../grunnlag';
import type { Point as P } from '../../../../domain/types';
import type { Layer } from '../../tools';
import type { PlanSelection } from '../selection';
import { Seg } from './Seg';
import { GONE } from './erasing';
import type { Segment } from '../../../../domain/ends';
import { EPS } from '../../../../domain/geom';

/**
 * Takdragere dashed as on hall maps (in full detail a light body with two dashed edges, compact one dashed line), the
 * same for standard, støttedrager and drawn ones; støtteplater under free walls; and posts. As parts (parts.tsx): one
 * per beam segment, measure, foot plate, post and wire.
 */
export function beamParts(
  { v, res }: PlanState,
  { gone, hatch, sc }: LayerCtx,
  { selection, dim, measured }: { selection: PlanSelection; dim: (...layers: Layer[]) => number; measured?: string | true },
): PartGroup[] {
  const goneBeam = (v.innerBeams ?? []).find((b) => gone('beam', b.id));
  const ps = postSize(sc);
  const body = beamBody(sc, current().rules.beam.thickness);
  const { along: fa, across: fd } = RECIPES.wall.support.foot;
  return [
    {
      key: 'beams',
      opacity: dim('beams'),
      parts: [
        ...(v.innerBeams ?? [])
          .filter((b) => b.id === selection.beamId)
          .map((b) => ({ key: `halo:${b.id}`, el: <Seg a={b.from} b={b.to} stroke={HALO} strokeOpacity={HALO_OPACITY} strokeWidth={haloWidth(sc, body)} /> })),
        ...res.beams.segments.map((s) => ({
          key: `${s.from}-${s.to}`,
          el: (
            <g opacity={s.inner && goneBeam && along(goneBeam, s) ? GONE : undefined}>
              <BeamStroke a={s.from} b={s.to} body={body} />
            </g>
          ),
        })),
        ...(goneBeam ? [{ key: 'gone', el: <Seg a={goneBeam.from} b={goneBeam.to} stroke={hatch} strokeWidth={haloWidth(sc, body)} /> }] : []),
      ],
    },
    { key: 'measures', opacity: dim('beams'), parts: measured ? offsetMeasures(v, res, sc, measured === true ? undefined : measured) : [] },
    {
      key: 'frame',
      opacity: dim('walls', 'beams'),
      parts: [
        // Støtteplater under walls that stand free, across the wall
        ...res.wallSupports.map(({ at: [x, y], orientation }) => {
          const w = (orientation === 'h' ? fa : fd) / 1000;
          const d = (orientation === 'h' ? fd : fa) / 1000;
          return {
            key: `f${x},${y}`,
            el: (
              <rect
                x={x - w / 2}
                y={y - d / 2}
                width={w}
                height={d}
                fill="none"
                stroke={INK_MUTED}
                strokeWidth={footStroke(sc)}
                strokeDasharray={footDash(sc)}
              />
            ),
          };
        }),
        // Posts: white squares with an ink edge, over the wall ends
        ...res.posts.map((q) => ({
          key: `p${q}`,
          el: <rect x={q[0] - ps / 2} y={q[1] - ps / 2} width={ps} height={ps} fill={SURFACE} stroke={INK} strokeWidth={linePx(sc, 1)} />,
        })),
        // Ceiling wires on raised walls (Byggeregel S9): a circle with a cross over the post, as on the elevation
        ...(res.wires ?? []).map(({ at }) => ({ key: `w${at}`, el: <WireMark at={at} r={ps * 0.9} /> })),
      ],
    },
  ];
}

/** A beam segment lying on the drawn takdrager. */
function along(b: InnerBeam, s: Segment) {
  const on = (p: Point) =>
    b.from[0] === b.to[0]
      ? p[0] === b.from[0] && p[1] >= Math.min(b.from[1], b.to[1]) && p[1] <= Math.max(b.from[1], b.to[1])
      : p[1] === b.from[1] && p[0] >= Math.min(b.from[0], b.to[0]) && p[0] <= Math.max(b.from[0], b.to[0]);
  return on(s.from) && on(s.to);
}

/** One takdrager segment: compact one dashed ink line, full detail a body with two dashed edges. */
export function BeamStroke({ a, b, body }: { a: P; b: P; body: number }) {
  const sc = usePlanScale();
  const dash = beamDash(sc);
  if (sc.detail === 'compact') return <Seg a={a} b={b} stroke={INK} strokeWidth={linePx(sc, 1)} strokeDasharray={dash} />;
  const hz = Math.abs(a[1] - b[1]) < EPS;
  const [ox, oy] = hz ? [0, body / 2] : [body / 2, 0];
  const edge = linePx(sc, 0.8);
  return (
    <g>
      <Seg a={a} b={b} stroke={SURFACE} strokeWidth={body} />
      <Seg a={a} b={b} stroke={INK} strokeOpacity={BEAM_FILL} strokeWidth={body} />
      <Seg a={[a[0] - ox, a[1] - oy]} b={[b[0] - ox, b[1] - oy]} stroke={INK} strokeWidth={edge} strokeDasharray={dash} />
      <Seg a={[a[0] + ox, a[1] + oy]} b={[b[0] + ox, b[1] + oy]} stroke={INK} strokeWidth={edge} strokeDasharray={dash} />
    </g>
  );
}

/** Byggeregel T15: from each end of a drawn beam off the grid, along the wall or beam it hangs on, to the nearest post or
 *  hook, while it is moved or selected, and for every one on the work order (calc/beams/beamOffsets.ts). Drawn as the plan's
 *  and the wall drawing's own dimension chains (DimChain.tsx, Bjørn 10.11.2026): a muted hairline with slashes and the
 *  number beside it, just off the wall or beam on the side towards the stand's middle, where it stays clear of the aisle
 *  and the stand's own measures and inside the work order's plan. */
function offsetMeasures(v: Variant, res: CalcResult, sc: PlanScale, id?: string): Part[] {
  const centre: Point = [v.stand.width / 2, v.stand.depth / 2];
  const clear = beamBody(sc, current().rules.beam.thickness) / 2 + sizePx(sc, DIM_NEAR);
  return beamOffsets(v, res, id).map((o) => {
    const hz = Math.abs(o.from[1] - o.to[1]) < EPS;
    const k = hz ? 1 : 0;
    const at = o.from[k];
    const dir: 1 | -1 = centre[k] >= at ? 1 : -1;
    const ts = [o.from[1 - k], o.to[1 - k]].sort((a, b) => a - b);
    return { key: `${o.from}`, el: <Chain sc={sc} axis={hz ? 'x' : 'y'} at={at + dir * clear} ts={ts} dir={dir} keep /> };
  });
}

/** A ceiling wire's mark (Byggeregel S9, Bjørn 27.11.2026): a circle with a cross, the hanefot's gathering point. */
export function WireMark({ at: [x, y], r }: { at: P; r: number }) {
  const sc = usePlanScale();
  const k = r * Math.SQRT1_2;
  return (
    <g stroke={INK} strokeWidth={linePx(sc, 1)} fill="none">
      <circle cx={x} cy={y} r={r} fill={SURFACE} />
      <path d={`M${x - k} ${y - k}L${x + k} ${y + k}M${x + k} ${y - k}L${x - k} ${y + k}`} />
    </g>
  );
}
