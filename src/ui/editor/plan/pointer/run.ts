// The drawing tool of the pens that draw a straight run (Bjørn 14.11.2026: one drawing tool, one thing to learn): Vegg,
// Tekstil and Takdrager, as Disker og podier (domain/runDraw.ts, draw.ts); only what is stored differs. The pen shows
// what a click stores; a press and drag grows the module shown from there. With Shift (or «Fin») the pen shows and draws
// in its fine step (`runStep`): the grid it shows is the step it draws in; Shift pressed or let go during a drag goes on
// from what is drawn. The plan shows what a release
// stores from the drag itself (plan/next.ts).
import { paintWalls } from '../../../../domain/edit';
import { drawInnerBeam } from '../../../../domain/innerBeams';
import { BEAM_UNIT, RUN_UNIT, TEXTILE_UNIT, fromNode, rebaseRun, runTo, shownModule, startRun } from '../../../../domain/runDraw';
import { current } from '../../../grunnlag';
import { STANDARD_STEP, textileStepOf } from '../../../../domain/textile/limits';
import type { Point, Stand } from '../../../../domain/types';
import { pressMove, startPress } from './draw';
import { textileClick, textileRun, textileToast } from './textile';
import type { DragHandlers, Drag, P, PointerCtx } from './types';
import { feilTekst } from '../../../feilTekster';

export type RunPress = Extract<Drag, { kind: 'run' }>;

const pt = (q: P): Point => [q.x, q.y];

/** The textile pen's fine step: with Fin 500 on the 500 grid, the standard lengths (X9); with Fri 10 mm from the 250
 *  grid, from its shortest frame (X17). In units of 10 mm, so the two can change during a drag. */
const textileFine = (free: boolean) => {
  const step = free ? 1 : Math.round(STANDARD_STEP / TEXTILE_UNIT);
  return { unit: TEXTILE_UNIT, grid: free ? RUN_UNIT : STANDARD_STEP, step, min: free ? Math.round(current().rules.textile.minLength / TEXTILE_UNIT) : step };
};

/** How a pen draws with Shift or Fin, the finest step its product is built in (Bjørn 28.11.2026), and the grid it shows
 *  is the step it draws in (Bjørn 29.11.2026): `unit` the unit, m, `grid` where the module it shows lies, m, `step` the
 *  fine step in units, `min` the shortest run, units. 500 for Takdrager (whole and half metres, Byggeregel T8); for
 *  Tekstil textileFine; else 250. */
export const runStep = (pens: { beamTool: boolean; textileTool?: boolean }, free = false): { unit: number; grid: number; step: number; min: number } =>
  pens.beamTool
    ? { unit: BEAM_UNIT, grid: BEAM_UNIT, step: 1, min: 1 }
    : pens.textileTool
      ? textileFine(free)
      : { unit: RUN_UNIT, grid: RUN_UNIT, step: 1, min: 1 };

/** The run a press at q starts, with the pen's step `s`: Fri from the node nearest the press. */
function pressRun(stand: Stand, q: Point, on: boolean, free: boolean, s: ReturnType<typeof runStep>) {
  const r = startRun(stand, shownModule(stand, { x: q[0], y: q[1] }, on, s.grid), q, on, s.unit, s.min, s.step);
  return free ? { ...fromNode(r), free } : r;
}

/** A press at q. `fine`: Shift or Fin; `free`: the textile pen with Fri or Alt, which draws in 10 mm from the node
 *  nearest the press. */
export function startRunDrag(c: PointerCtx, q: P, fine: boolean, free = false): RunPress {
  return { kind: 'run', ...startPress(q), run: pressRun(c.v.stand, pt(q), fine || free, free, runStep(c.pens, free)) };
}

/** Shift or Alt pressed or let go since the last move (or Fin, Fri): goes on from what is drawn, at the pointer before
 *  this move. Between Fin and Fri on the textile pen (`textile`) the step changes with what the run stores; before a
 *  move the press starts again, with the module the pen now shows. */
export function runShift(d: RunPress, fine: boolean, free = false, textile = false) {
  const on = fine || free;
  const to = textile ? textileFine(free) : undefined;
  const same = d.run.fine === on && (!to || !on || to.step === (d.run.step ?? 1));
  if (!same && !d.moved && to) d.run = pressRun(d.run.stand, d.run.p0, on, free, to);
  else if (!same) d.run = d.moved ? rebaseRun(d.run, pt(d.last), on, to) : { ...d.run, fine: on };
  if (!!d.run.free !== free) d.run = { ...d.run, free };
}

/** How the textile pen stores the run drawn (Bjørn 29.11.2026, domain/textile/limits.ts). */
export const runTextileStep = (d: RunPress) => textileStepOf(d.run.fine, !!d.run.free);

/** What a release at q stores: the run drawn, or for a click the module shown. */
export const runOf = (d: RunPress, q: P): [Point, Point] => (d.moved ? runTo(d.run, pt(q)) : [d.run.shown.a, d.run.shown.b]);

export const run: DragHandlers<'run'> = {
  move: (_c, d, q) => pressMove(d, q),
  up(c, d, q) {
    const [a, b] = runOf(d, q);
    const { v, brush } = c;
    if (brush?.kind === 'textile') {
      // Without Fin whole metres, with Fin standard lengths, with Fri as drawn (X9)
      const step = runTextileStep(d);
      const r = d.moved ? textileRun(v, a, b, d.p0, brush, step) : textileClick(v, c.hits, d.at, brush, d.run.shown, step);
      if ('print' in r) return c.onEdit(r.print);
      if ('error' in r) return c.onToast(feilTekst(r.error));
      c.onEdit(() => r.v);
      return c.onToast(textileToast(r));
    }
    if (c.pens.beamTool) {
      const r = drawInnerBeam(v, a, b, c.standardRuns);
      if ('error' in r) return c.onToast(feilTekst(r.error));
      return c.onEdit(() => r.v);
    }
    if (brush?.kind !== 'wall') return;
    // A room the stroke closes is chosen by App's onEdit, with its grips (R8)
    c.onEdit(() => paintWalls(v, a, b, brush.ral, brush.top, brush.product));
  },
};
