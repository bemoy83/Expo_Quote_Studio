// Walls and doors in the plan.
import { onRim, rooms } from '../../../domain/areas'
import type { Point, Variant } from '../../../domain/types'
import { openingPose } from '../../../domain/doors'
import { isStandWall, type BuiltModule } from '../../../domain/walls'
import { INK } from '../../colors'
import { plateColor, productOf, rules } from '../../env'
import type { Layer } from '../../tools'
import type { PlanSelection } from '../selection'
import { HALO, HALO_OPACITY, haloWidth, headerCore, headerWidth, wallCore, wallWidth } from '../planStyle'
import { linePx, usePlanScale } from '../planScale'
import { DoorMark } from './DoorMark'
import { Seg } from './Seg'
import { GONE, useErasing } from './erasing'

/**
 * Walls and openings. A wall is an ink line with its plate's RAL in the core, so a white and a blue wall differ without
 * a note; a selected wall gets the plan's chosen halo.
 */
export function WallLayer({ v, mods, selection, dim }: { v: Variant; mods: BuiltModule[]; selection: PlanSelection; dim: (...layers: Layer[]) => number }) {
  const { gone, hatch } = useErasing()
  const sc = usePlanScale()
  const ww = wallWidth(sc)
  /** A wall module about to be erased, on its own or with the room it stands round (R4: the walls only it has). */
  const all = rooms(v)
  const going = all.filter((r) => gone('room', r.room.id))
  const goneWall = (m: BuiltModule) =>
    gone('wall', m.key) ||
    (going.some((r) => onRim(r, m.a, m.b)) && !all.some((r) => !going.includes(r) && onRim(r, m.a, m.b)) && !isStandWall(v.walls.find((w) => w.id === m.wallId)!))
  return (
    <>
      <g opacity={dim('walls')} pointerEvents="none">
        {mods.filter((m) => !m.opening).map((m) => {
          const sel = selection.wallId === m.wallId
          const g = goneWall(m)
          return (
            <g key={m.key} opacity={g ? GONE : undefined}>
              {sel && <Seg a={m.a} b={m.b} stroke={HALO} strokeOpacity={HALO_OPACITY} strokeWidth={haloWidth(sc, ww)} />}
              <Seg a={m.a} b={m.b} stroke={INK} strokeWidth={ww} />
              <Seg a={m.a} b={m.b} stroke={plateColor(m.plate)} strokeWidth={wallCore(sc)} />
            </g>
          )
        })}
        {mods.filter((m) => !m.opening && goneWall(m)).map((m) => <Seg key={m.key} a={m.a} b={m.b} stroke={hatch} strokeWidth={ww} />)}
      </g>

      {/* Openings */}
      <g opacity={dim('openings')} pointerEvents="none">
        {mods.filter((m) => m.opening).map((m) => {
          const g = gone('door', m.opening!.id) || goneWall(m)
          return (
            <g key={m.key}>
              <g opacity={g ? GONE : undefined}>
                <OpeningMark v={v} m={m} selected={selection.wallId === m.wallId || selection.openingId === m.opening!.id} />
              </g>
              {g && <Seg a={m.a} b={m.b} stroke={hatch} strokeWidth={ww} />}
            </g>
          )
        })}
      </g>
    </>
  )
}

export function OpeningMark({ v, m, selected }: { v: Variant; m: BuiltModule; selected: boolean }) {
  const o = m.opening!
  const w = v.walls.find((x) => x.id === o.wallId)!
  // Where its module lies (off the whole metres too, Byggeregel D8), the hinge and the side it swings to
  const pose = openingPose(v.stand, w, o, rules)
  const [a, b] = pose.ends
  const door = productOf(o.product)?.opening === 'door'
  const sc = usePlanScale()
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
  )
}

/** A soft zigzag just inside the opening. */
function curtainPath(a: Point, b: Point, n: Point): string {
  const k = 8
  const pts: string[] = []
  for (let i = 0; i <= k; i++) {
    const t = i / k
    const off = (i % 2 ? 0.08 : 0.02)
    pts.push(`${a[0] + (b[0] - a[0]) * t + n[0] * off} ${a[1] + (b[1] - a[1]) * t + n[1] * off}`)
  }
  return `M${pts.join(' L')}`
}
