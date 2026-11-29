// The drawing tool of the pens that draw a straight run (Bjørn 14.11.2026: one drawing tool, one thing to learn): Vegg,
// Tekstil and Takdrager, as Disker og podier (domain/runDraw.ts, draw.ts); only what is stored differs. The pen shows
// what a click stores; a press and drag grows the module shown from there. With Shift (or «Fin») the pen shows 250 and
// draws in 250 steps; Shift pressed or let go during a drag goes on from what is drawn. The plan shows what a release
// stores from the drag itself (plan/next.ts).
import { paintWalls } from '../../../domain/edit'
import { drawInnerBeam } from '../../../domain/innerBeams'
import { BEAM_UNIT, RUN_UNIT, TEXTILE_UNIT, rebaseRun, runTo, shownModule, startRun } from '../../../domain/runDraw'
import { rules } from '../../env'
import { textileStepOf } from '../../../domain/textile/limits'
import type { Point } from '../../../domain/types'
import { pressMove, startPress } from './draw'
import { textileClick, textileRun, textileToast } from './textile'
import type { DragHandlers, Drag, P, PointerCtx } from './types'

export type RunPress = Extract<Drag, { kind: 'run' }>

const pt = (q: P): Point => [q.x, q.y]

/** How a pen draws with Shift or Fin, the finest step its product is built in (Bjørn 28.11.2026): `unit` the step, m,
 *  `grid` where the module it shows lies, m, `min` the shortest run, steps. 500 for Takdrager (whole and half metres,
 *  Byggeregel T8); 10 mm for Tekstil with Fin and Fri, from its shortest frame on the 250 grid (X9, X17: Fin stores a standard length, Fri
 *  as drawn); else 250. */
export const runStep = (pens: { beamTool: boolean; textileTool?: boolean }): { unit: number; grid: number; min: number } =>
  pens.beamTool ? { unit: BEAM_UNIT, grid: BEAM_UNIT, min: 1 } : pens.textileTool ? { unit: TEXTILE_UNIT, grid: RUN_UNIT, min: Math.round(rules.textile.minLength / TEXTILE_UNIT) } : { unit: RUN_UNIT, grid: RUN_UNIT, min: 1 }

/** A press at q. `fine`: Shift or Fin; `free`: the textile pen with Fri or Alt, which draws in 10 mm too. */
export function startRunDrag(c: PointerCtx, q: P, fine: boolean, free = false): RunPress {
  const { unit, grid, min } = runStep(c.pens)
  const r = startRun(c.v.stand, shownModule(c.v.stand, q, fine || free, grid), pt(q), fine || free, unit, min)
  return { kind: 'run', ...startPress(q), run: free ? { ...r, free } : r }
}

/** Shift or Alt pressed or let go since the last move (or Fin, Fri): goes on from what is drawn, at the pointer before
 *  this move. Between Fin and Fri on the textile pen only what the run stores changes (both draw in 10 mm). */
export function runShift(d: RunPress, fine: boolean, free = false) {
  const on = fine || free
  if (d.run.fine !== on) d.run = d.moved ? rebaseRun(d.run, pt(d.last), on) : { ...d.run, fine: on }
  if (!!d.run.free !== free) d.run = { ...d.run, free }
}

/** How the textile pen stores the run drawn (Bjørn 29.11.2026, domain/textile/limits.ts). */
export const runTextileStep = (d: RunPress) => textileStepOf(d.run.fine, !!d.run.free)

/** What a release at q stores: the run drawn, or for a click the module shown. */
export const runOf = (d: RunPress, q: P): [Point, Point] => (d.moved ? runTo(d.run, pt(q)) : [d.run.shown.a, d.run.shown.b])

export const run: DragHandlers<'run'> = {
  move: (_c, d, q) => pressMove(d, q),
  up(c, d, q) {
    const [a, b] = runOf(d, q)
    const { v, brush } = c
    if (brush?.kind === 'textile') {
      // Without Fin whole metres, with Fin standard lengths, with Fri as drawn (X9)
      const step = runTextileStep(d)
      const r = d.moved ? textileRun(v, a, b, d.p0, brush.motif, step) : textileClick(v, c.hits, d.at, brush.motif, d.run.shown, step)
      if ('print' in r) return c.onEdit(r.print)
      if ('error' in r) return c.onToast(r.error)
      c.onEdit(() => r.v)
      return c.onToast(textileToast(r))
    }
    if (c.pens.beamTool) {
      const r = drawInnerBeam(v, a, b, c.standardRuns)
      if ('error' in r) return c.onToast(r.error)
      return c.onEdit(() => r.v)
    }
    if (brush?.kind !== 'wall') return
    // A room the stroke closes is chosen by App's onEdit, with its grips (R8)
    c.onEdit(() => paintWalls(v, a, b, brush.ral))
  },
}
