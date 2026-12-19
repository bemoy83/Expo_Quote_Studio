// Shelves (hylle 6311) in the plan: the board as seen from above, 300 mm deep in front of its wall face, white with a
// thin ink edge like furniture. Shelves stacked in one felt are drawn once, with their count on the board (×3). Heights
// were tried there and left out: a full felt says more than fits (Bjørn 9.11.2026); they are in the wall drawing. In a
// corner the board is cut to fit and the 01 rails it rests on show as small ink bars (Byggeregler H10–H12).
import { cornerLayout, railBox } from '../../../../domain/shelves/corners';
import { shelfBox, shelfStacks } from '../../../../domain/shelves/model';
import { INK, SURFACE } from '../../../colors';
import { current } from '../../../grunnlag';
import type { Layer } from '../../tools';
import { linePx, sizePx } from '../planScale';
import type { PlanState } from '../nextArea';
import type { LayerCtx, Part, PartGroup } from './parts';
import { chosenShelves, type PlanSelection } from '../selection';
import { HALO, HALO_OPACITY, outlineHalo } from '../planStyle';
import { GONE_FILL } from './erasing';

export function shelfParts(
  { v }: PlanState,
  { gone, hatch, sc }: LayerCtx,
  { selection, dim }: { selection: PlanSelection; dim: (...layers: Layer[]) => number },
): PartGroup[] {
  const chosen = new Set(chosenShelves(v, selection));
  // A wall chosen on its own shows its dimension chain over the boards: their counts give way (Bjørn 9.11.2026)
  const wallChosen = selection.wallId && !selection.shelfId && !selection.textileId ? selection.wallId : null;
  const layout = cornerLayout(v, current().rules);
  const rails: Part[] = layout.rails.flatMap((r) => {
    const b = railBox(v, current().rules, r);
    return b ? [{ key: `rail:${r.key}`, el: <rect x={b.x0} y={b.y0} width={b.x1 - b.x0} height={b.y1 - b.y0} fill={INK} /> }] : [];
  });
  const stacks: Part[] = shelfStacks(v).flatMap((stack) => {
    // A stack in a corner may mix boards (narrow where a rail passes behind): the plan shows the widest
    const area = (x: ReturnType<typeof shelfBox>) => (x ? (x.x1 - x.x0) * (x.y1 - x.y0) : -1);
    const b = stack.map((f) => shelfBox(v, current().rules, f, layout)).reduce((m, x) => (area(x) > area(m) ? x : m), null);
    if (!b) return [];
    const sel = stack.some((f) => chosen.has(f.id));
    const g = stack.some((f) => gone('shelf', f.id));
    const rect = (props: object) => <rect x={b.x0} y={b.y0} width={b.x1 - b.x0} height={b.y1 - b.y0} {...props} />;
    const cx = (b.x0 + b.x1) / 2;
    const cy = (b.y0 + b.y1) / 2;
    return {
      key: stack[0].id,
      el: (
        <g>
          {sel && rect({ fill: 'none', stroke: HALO, strokeOpacity: HALO_OPACITY, strokeWidth: outlineHalo(sc) })}
          {rect({ fill: SURFACE, fillOpacity: g ? GONE_FILL : undefined, stroke: INK, strokeWidth: linePx(sc, 0.75) })}
          {g && rect({ fill: hatch })}
          {stack.length > 1 && sc.detail === 'full' && stack[0].wallId !== wallChosen && (
            <text x={cx} y={cy + sizePx(sc, 3)} textAnchor="middle" style={{ font: `500 ${sizePx(sc, 9)}px var(--font-numeric)`, fill: INK }}>
              ×{stack.length}
            </text>
          )}
        </g>
      ),
    };
  });
  return [{ key: 'shelves', opacity: dim('objects'), parts: [...rails, ...stacks] }];
}
