// Everything drawn as a line has end grips the same way (Bjørn 7.12.2026: grips act on the shape, the product only says
// where it may stand and its steps). One entry per kind of line: where its run is, which ends have grips, its fine
// step, whether Fri applies, how a drag of an end is checked and stored, and its hint. dragEndGrip (grips.ts) is the
// one drag for them all. To give a new kind of line end grips: add it here.
import type { Point, Variant } from '../../domain/types'
import type { RunEnd } from '../../domain/grips'
import { stretchWall, wallGripEnds } from '../../domain/wallEnds'
import { stretchInnerBeam } from '../../domain/innerBeams'
import { BEAM_UNIT, TEXTILE_UNIT } from '../../domain/runDraw'
import { CELL } from '../../domain/outline'
import { standardRuns } from '../../calc/beams/beams'
import { freeGripEnds, stretchFreeTextile } from '../../domain/textile/free'
import { freeTextiles } from '../../domain/textile/mounts'
import { stretchFrame } from '../../domain/textile/inFrame'
import type { TextileStep } from '../../domain/textile/limits'
import { rules } from '../env'
import type { Brush } from '../tools'

/** A kind of line with end grips. */
export interface LineEnds {
  /** Its run, from–to, plan m; undefined when gone. */
  run(v: Variant, id: string): { from: Point; to: Point } | undefined
  /** The ends that have grips. */
  ends(v: Variant, id: string): RunEnd[]
  /** Its step with Shift or Fin (whole metres without), m. */
  fine: number
  /** Whether Fri (Alt) drags it in free length. */
  free: boolean
  /** The sketch with end `end` moved `d` m along the run (out when d > 0), or why not ('' or null: the kind's own no). */
  stretch(v: Variant, id: string, end: RunEnd, d: number, how: TextileStep): Variant | { error: string } | null
  /** Why not, when the stretch says no without a reason. */
  no: string
  /** The hint on its end grip. */
  hint: string
  /** The pen whose grips they are (gripWith). */
  pen: Brush['kind']
}

/** How a textile wall's end steps (Byggeregel X9, Bjørn 29.11.2026). */
export const TEXTILE_STEPS = 'hele meter, Shift eller Fin standardlengder, Alt eller Fri fri lengde'

const both = (): RunEnd[] => ['from', 'to']

/** The beams standing whole on standard lengths, once per sketch (a drag tries many steps). */
const standard = new WeakMap<Variant, ReturnType<typeof standardRuns>>()
const standardOf = (v: Variant) => standard.get(v) ?? standard.set(v, standardRuns(v, rules.beam.max)).get(v)!

const result = (r: { v: Variant } | { error: string }) => ('error' in r ? r : r.v)

export const LINE_ENDS = {
  /** An inner wall (Byggeregel V13): whole metres, 250 with Fin. */
  wall: {
    run: (v, id) => v.walls.find((w) => w.id === id),
    ends: (v, id) => {
      const w = v.walls.find((x) => x.id === id)
      return w ? wallGripEnds(v, w) : []
    },
    fine: CELL,
    free: false,
    stretch: (v, id, end, d) => stretchWall(v, id, end, d),
    no: 'Veggen kan ikke gå dit: en dør, en annen vegg eller standkanten er i veien',
    hint: 'Dra for å forlenge eller korte veggen · hele meter, Shift eller Fin 250',
    pen: 'wall',
  },
  /** A free-standing textile wall (X9): Fin on standard lengths, Fri in 10 mm. */
  textile: {
    run: (v, id) => freeTextiles(v).find((t) => t.id === id),
    ends: (v, id) => {
      const t = freeTextiles(v).find((x) => x.id === id)
      return t ? freeGripEnds(v, t) : []
    },
    fine: TEXTILE_UNIT,
    free: true,
    stretch: (v, id, end, d, how) => result(stretchFreeTextile(v, rules, id, end, d, how === 'standard' ? 'standard' : 'free')),
    no: '',
    hint: `Dra for å forlenge eller korte tekstilveggen · ${TEXTILE_STEPS}`,
    pen: 'textile',
  },
  /** A textile frame on a system wall (X12): both ends, also one in a 92LTX corner, which a drag takes out of it. */
  frame: {
    run: (v, id) => v.textiles.find((t) => t.id === id),
    ends: both,
    fine: TEXTILE_UNIT,
    free: true,
    stretch: (v, id, end, d, how) => result(stretchFrame(v, rules, id, end, d, how)),
    no: '',
    hint: `Dra for å forlenge eller korte rammen · inn i hjørnet gir 92LTX · ${TEXTILE_STEPS}`,
    pen: 'textile',
  },
  /** A drawn takdrager (T8): whole metres, 500 with Fin. */
  beam: {
    run: (v, id) => v.innerBeams?.find((b) => b.id === id),
    ends: both,
    fine: BEAM_UNIT,
    free: false,
    stretch: (v, id, end, d) => stretchInnerBeam(v, id, end, d, standardOf(v)),
    no: 'Takdrageren kan ikke gå dit: en vegg eller takdrager langs linjen, eller standkanten, er i veien',
    hint: 'Dra for å forlenge eller korte takdrageren · hele meter, Shift eller Fin halve meter',
    pen: 'beam',
  },
} satisfies Record<string, LineEnds>

/** A kind of line with end grips. */
export type LineKind = keyof typeof LINE_ENDS
