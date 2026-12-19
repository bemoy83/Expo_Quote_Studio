// The next variant the plan previews (docs/forhandsvisning.md): what the target's edit would store, its calc and where
// what follows from it (nextFollow.ts); the layers compare it with the sketch thing by thing (layers/parts.tsx), the
// floor by cell (nextArea.ts). Worked out again only when the target or the sketch changes, so
// moving the pointer within one target costs nothing.
import type { CalcResult } from '../../../calc/calc';
import { conflicts } from '../../../domain/objects';
import type { Variant } from '../../../domain/types';
import { current } from '../../grunnlag';
import type { NextOutcome, NextTarget } from './next';
import { floorDiff, type FloorArea, type PlanState } from './nextArea';
import { textileFollows, type Follow } from './nextFollow';

/** What an edit would store (App's onEdit without storing it) and its calc. */
export interface Preview {
  result: (fn: (v: Variant) => Variant) => Variant;
  calc: (v: Variant) => CalcResult;
}

/** What the pen would store, and the next variant as the plan draws it (null: the pen stores nothing). */
export interface NextState {
  outcome: NextOutcome;
  scene: (PlanState & { floor: FloorArea; follows: Follow[] }) | null;
}

/** The last next state worked out per sketch: moving the pointer within the same target reuses it. */
const cache = new WeakMap<Variant, { key: string; res: CalcResult; preview: Preview; value: NextState }>();

/** The next state for the target over the sketch `base`, worked out again only when the target or the sketch changes. */
export function nextOf(t: NextTarget, base: PlanState, preview: Preview): NextState {
  const c = cache.get(base.v);
  if (c && c.key === t.key && c.res === base.res && c.preview === preview) return c.value;
  const value = nextStateOf(t.outcome(), base, preview);
  cache.set(base.v, { key: t.key, res: base.res, preview, value });
  return value;
}

function nextStateOf(outcome: NextOutcome, base: PlanState, preview: Preview): NextState {
  const { v, res } = base;
  if (!outcome.edit) return { outcome, scene: null };
  const nv = preview.result(outcome.edit);
  if (nv === v) return { outcome, scene: null };
  const r = onlyObjects(v, nv) ? res : preview.calc(nv);
  const scene: PlanState = { v: nv, res: r, mods: r.built.mods, bad: conflicts(nv, current().place) };
  return { outcome, scene: { ...scene, floor: floorDiff(v, nv), follows: textileFollows(base, scene) } };
}

/** Only the furniture differs: the calc's frame (beams, posts, foot plates, free-standing textile) is the same. */
function onlyObjects(a: Variant, b: Variant): boolean {
  return (Object.keys(b) as (keyof Variant)[]).every((k) => k === 'objects' || a[k] === b[k]);
}
