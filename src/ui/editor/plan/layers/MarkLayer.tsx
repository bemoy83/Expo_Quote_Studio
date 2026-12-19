// What a kalkyle line prices, marked in the plan while the line is hovered or open (ui/editor/calc/link.ts, docs/prismodell.md §5):
// the rest of the plan is dimmed and each of its drawn things gets a shade of ink over it, as the pick shade but
// stronger. Only marks: the plan's choice stays as it is.
import type { Positioned } from '../../../../calc/positions';
import type { Variant } from '../../../../domain/types';
import type { BuiltModule } from '../../../../domain/walls';
import { INK } from '../../../colors';
import { usePlanScale } from '../planScale';
import { wallWidth } from '../planStyle';
import type { PlanSelection } from '../selection';
import { shadeOf } from './shade';

const MARK_OPACITY = 0.45;

const asSelection = (x: Positioned): PlanSelection | null =>
  x.kind === 'textile' || x.kind === 'freeTextile'
    ? { textileId: x.id }
    : x.kind === 'door'
      ? { openingId: x.id }
      : x.kind === 'foil'
        ? { foilId: x.id }
        : x.kind === 'object'
          ? { objectId: x.id }
          : x.kind === 'shelf'
            ? { shelfId: x.id }
            : null;

export function MarkLayer({ v, mods, marks }: { v: Variant; mods: readonly BuiltModule[]; marks: readonly Positioned[] }) {
  const sc = usePlanScale();
  return (
    <g pointerEvents="none">
      {marks.map((x) => {
        if (x.kind === 'swap') {
          // A plate swap is a module of a stand wall
          const m = mods.find((k) => k.key === x.id);
          return m ? (
            <line
              key={x.kind + x.id}
              x1={m.a[0]}
              y1={m.a[1]}
              x2={m.b[0]}
              y2={m.b[1]}
              stroke={INK}
              strokeOpacity={MARK_OPACITY}
              strokeWidth={wallWidth(sc) * 1.6}
            />
          ) : null;
        }
        const sel = asSelection(x);
        return sel ? <g key={x.kind + x.id}>{shadeOf(v, mods, sc, sel, MARK_OPACITY)}</g> : null;
      })}
    </g>
  );
}
