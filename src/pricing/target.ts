// The DG target of a kalkyle line, a group or a stand (derived from the price items, not one number: docs/prismodell.md §5).
// Each price item the engine costs has a DG target from its kind (utleie, arbeid, salg; parametere.dg) and so a target
// price: cost × (1 + indirect) / (1 − DG target) (cost/items.ts). The target of a line is the sum of its items' target
// prices; a set of lines meets its target when its sum is at least theirs. Lines the engine prices meet it by
// construction; a catalog (OMS) price can fall below. A line whose items are not all costed has no target and is left
// out on both sides. docs/prismodell.md.
import type { PriceList } from '../cost/items';
import type { Use } from './model';
import { EPS_EXACT } from '../domain/geom';

interface Targeted {
  sum: number;
  cost: number | null;
  uses?: readonly Use[];
}

/** Target price of a line: its items' target prices, or null when it has none or one is not costed. */
export function targetPrice(l: Targeted, list: PriceList): number | null {
  if (l.cost === null || !l.uses?.length) return null;
  let t = 0;
  for (const u of l.uses) {
    if (u.qty <= 0) continue;
    const it = list.get(u.id);
    if (!it?.trace) return null;
    t += it.trace.price * u.qty;
  }
  return t > 0 ? t : null;
}

export interface DgTarget {
  /** DG target on direct cost, over the lines that have one: 1 − cost / target price. */
  target: number;
  /** DG of the same lines at their price. */
  dg: number;
  /** Their sum is below the target price (by more than rounding to whole kroner per line). */
  below: boolean;
}

/** Target and actual DG of a set of lines, over the lines that have a target; null when none has. `off`: a discount
 *  on the stand as a share of its sum (0–1), taken off these lines alike. */
export function dgTarget(lines: readonly Targeted[], list: PriceList, off = 0): DgTarget | null {
  let sum = 0;
  let cost = 0;
  let target = 0;
  let n = 0;
  for (const l of lines) {
    const t = targetPrice(l, list);
    if (t === null) continue;
    sum += l.sum;
    cost += l.cost!;
    target += t;
    n++;
  }
  sum *= 1 - off;
  if (!n || target <= 0 || sum <= 0) return null;
  return { target: 1 - cost / target, dg: 1 - cost / sum, below: sum < target - n };
}

/**
 * The order cost (once per quote, cost only: administration, walking, print start, lift) when it alone puts the stand
 * under its target (docs/prismodell.md §5): the stand's DG is under the target with the order cost, and at or over it
 * without. Then the kalkyle says so under DG, so a low DG on a small quote reads right. `sum`: the stand's sum. Null
 * otherwise, also when lines without a target (floor, furniture) pull the stand down by themselves.
 */
export function orderDrag(standDg: number, order: number, sum: number, t: DgTarget | null): number | null {
  if (!t || t.below || order <= 0 || sum <= 0) return null;
  return standDg < t.target && standDg + order / sum >= t.target - EPS_EXACT ? order : null;
}
