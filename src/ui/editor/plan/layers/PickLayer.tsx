// Velg: what a click would select, marked faintly under the pointer (on touch while the press is held), so a wall can
// be told from the textile walls on its faces before the click (docs/forhandsvisning.md, Prinsippet). A shade of ink over the thing
// itself (shade.tsx); nothing for what is already selected.
import type { Variant } from '../../../../domain/types';
import type { BuiltModule } from '../../../../domain/walls';
import { usePlanScale } from '../planScale';
import { selectionKey, type PlanSelection } from '../selection';
import { shadeOf } from './shade';

/** How strong the mark is: a shade of ink over the thing's own width, it only says «this one». */
const PICK_OPACITY = 0.28;

export function PickLayer({ v, mods, picked, selection }: { v: Variant; mods: BuiltModule[]; picked: PlanSelection | null; selection: PlanSelection }) {
  const sc = usePlanScale();
  if (!picked) return null;
  const key = selectionKey(picked);
  if (!key || key === selectionKey(selection)) return null;
  return <g pointerEvents="none">{shadeOf(v, mods, sc, picked, PICK_OPACITY)}</g>;
}
