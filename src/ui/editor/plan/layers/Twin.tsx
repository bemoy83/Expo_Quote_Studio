// One plan layer drawn from its parts (parts.ts): the sketch as it is, and the parts the next variant draws differently,
// dimmed, or at full strength where they only follow from the edit.
import { Fragment, useId } from 'react';
import { usePlanScale } from '../planScale';
import { useErasing } from './erasing';
import { changedParts, partId, type DrawParts, type LayerCtx, type Part, type TwinNext } from './parts';
import type { PlanState } from '../nextArea';

const drawn = (ps: Part[]) => ps.map((p) => <Fragment key={p.key}>{p.el}</Fragment>);

/**
 * One plan layer: the sketch as it is, and, with a next variant, each part that changes drawn as it will be in its
 * place, dimmed, while the sketch's own part there is left out. Nothing else is hidden or drawn twice.
 */
export function Twin({ draw, base, next }: { draw: DrawParts; base: PlanState; next?: TwinNext | null }) {
  const { gone, hatch } = useErasing();
  const sc = usePlanScale();
  const uid = useId().replace(/:/g, '');
  const ctx: LayerCtx = { gone, hatch, sc, uid };
  const a = draw(base, ctx);
  const b = next ? draw(next.s, ctx) : null;
  const changed = b ? changedParts(a, b) : new Set<string>();
  const keys = [...new Set([...a, ...(b ?? [])].map((g) => g.key))];
  return (
    <>
      {keys.map((k) => {
        const ga = a.find((g) => g.key === k);
        const gb = b?.find((g) => g.key === k);
        const g = gb ?? ga!;
        const was = ga ? ga.parts.filter((p) => !changed.has(partId(ga, p))) : [];
        const will = gb ? gb.parts.filter((p) => changed.has(partId(gb, p))) : [];
        const follows = (p: Part) => !!p.owner && !!next?.follow.has(p.owner);
        const dimmed = will.filter((p) => !follows(p));
        return (
          <g key={k} opacity={g.opacity} pointerEvents={g.events ? undefined : 'none'}>
            {drawn(was)}
            {dimmed.length > 0 && <g opacity={next!.strength}>{drawn(dimmed)}</g>}
            {drawn(will.filter(follows))}
          </g>
        );
      })}
    </>
  );
}
