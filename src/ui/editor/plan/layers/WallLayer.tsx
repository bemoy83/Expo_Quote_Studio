// Walls and doors in the plan.
import { onRim, rooms } from '../../../../domain/areas';
import type { Point } from '../../../../domain/types';
import type { DoorPose } from '../../../../domain/doorPose';
import { openingPose } from '../../../../domain/doors';
import { isStandWall, type BuiltModule } from '../../../../domain/walls';
import { INK } from '../../../colors';
import { current, plateColor, productOf } from '../../../grunnlag';
import type { Layer } from '../../tools';
import type { PlanSelection } from '../selection';
import { HALO, HALO_OPACITY, haloWidth, headerCore, headerWidth, wallCore, wallWidth } from '../planStyle';
import { linePx, usePlanScale } from '../planScale';
import type { PlanState } from '../nextArea';
import type { LayerCtx, PartGroup } from './parts';
import { DoorMark } from './DoorMark';
import { Seg } from './Seg';
import { GONE } from './erasing';

/**
 * Walls and openings. A wall is an ink line with its plate's RAL in the core, so a white and a blue wall differ without
 * a note; a selected wall gets the plan's chosen halo. Drawn as parts (parts.tsx): one per module and opening.
 */
export function wallParts(
  { v, mods }: PlanState,
  { gone, hatch, sc }: LayerCtx,
  { selection, dim }: { selection: PlanSelection; dim: (...layers: Layer[]) => number },
): PartGroup[] {
  const ww = wallWidth(sc);
  /** A wall module about to be erased, on its own or with the room it stands round (R4: the walls only it has). */
  const all = rooms(v);
  const going = all.filter((r) => gone('room', r.room.id));
  const goneWall = (m: BuiltModule) =>
    gone('wall', m.key) ||
    (going.some((r) => onRim(r, m.a, m.b)) &&
      !all.some((r) => !going.includes(r) && onRim(r, m.a, m.b)) &&
      !isStandWall(v.walls.find((w) => w.id === m.wallId)!));
  const walls = mods.filter((m) => !m.opening);
  return [
    {
      key: 'walls',
      opacity: dim('walls'),
      parts: [
        ...walls.map((m) => ({
          key: m.key,
          el: (
            <g opacity={goneWall(m) ? GONE : undefined}>
              {selection.wallId === m.wallId && <Seg a={m.a} b={m.b} stroke={HALO} strokeOpacity={HALO_OPACITY} strokeWidth={haloWidth(sc, ww)} />}
              <Seg a={m.a} b={m.b} stroke={INK} strokeWidth={ww} />
              <Seg a={m.a} b={m.b} stroke={plateColor(m.plate)} strokeWidth={wallCore(sc)} />
            </g>
          ),
        })),
        ...walls.filter(goneWall).map((m) => ({ key: `gone:${m.key}`, el: <Seg a={m.a} b={m.b} stroke={hatch} strokeWidth={ww} /> })),
      ],
    },
    {
      key: 'openings',
      opacity: dim('openings'),
      parts: mods
        .filter((m) => m.opening)
        .map((m) => {
          const g = gone('door', m.opening!.id) || goneWall(m);
          const w = v.walls.find((x) => x.id === m.opening!.wallId)!;
          return {
            key: m.key,
            el: (
              <g>
                <g opacity={g ? GONE : undefined}>
                  <OpeningMark
                    pose={openingPose(v.stand, w, m.opening!, current().rules)}
                    m={m}
                    selected={selection.wallId === m.wallId || selection.openingId === m.opening!.id}
                  />
                </g>
                {g && <Seg a={m.a} b={m.b} stroke={hatch} strokeWidth={ww} />}
              </g>
            ),
          };
        }),
    },
  ];
}

/** A door or curtain where its module lies (off the whole metres too, Byggeregel D8), hung and swinging as `pose`. */
export function OpeningMark({ pose, m, selected }: { pose: DoorPose; m: BuiltModule; selected: boolean }) {
  const o = m.opening!;
  const [a, b] = pose.ends;
  const door = productOf(o.product)?.opening === 'door';
  const sc = usePlanScale();
  return (
    <g>
      {selected && <Seg a={a} b={b} stroke={HALO} strokeOpacity={HALO_OPACITY} strokeWidth={haloWidth(sc, wallWidth(sc))} />}
      {/* Header panel over the opening: a thin line in its plate's RAL */}
      <Seg a={a} b={b} stroke={INK} strokeWidth={headerWidth(sc)} />
      <Seg a={a} b={b} stroke={plateColor(m.plate)} strokeWidth={headerCore(sc)} />
      {door ? (
        <DoorMark pose={pose} />
      ) : (
        <path d={curtainPath(a, b, pose.normal)} fill="none" stroke={INK} strokeWidth={linePx(sc, 1.2)} strokeLinejoin="round" />
      )}
    </g>
  );
}

/** A soft zigzag just inside the opening. */
function curtainPath(a: Point, b: Point, n: Point): string {
  const k = 8;
  const pts: string[] = [];
  for (let i = 0; i <= k; i++) {
    const t = i / k;
    const off = i % 2 ? 0.08 : 0.02;
    pts.push(`${a[0] + (b[0] - a[0]) * t + n[0] * off} ${a[1] + (b[1] - a[1]) * t + n[1] * off}`);
  }
  return `M${pts.join(' L')}`;
}
