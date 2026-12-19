// A discount on the stand (docs/prismodell.md §5): the seller gives it in the kalkyle as a share or an amount, it is stored on
// the variant and the quote shows it as its own line under the lines. The lines keep their prices; only the sum moves.
// The organiser's lines are not in the stand's sum, so never discounted. docs/prismodell.md.
import type { Discount } from '../domain/types';

/** The discount in whole kroner on a sum, never more than the sum. */
export function discountKr(d: Discount | undefined, gross: number): number {
  if (!d || !(d.value > 0) || gross <= 0) return 0;
  const x = d.kind === 'pct' ? (gross * Math.min(d.value, 100)) / 100 : d.value;
  return Math.round(Math.min(x, gross));
}

/** How the discount reads on the quote and in the kalkyle: «Rabatt 10 %» or «Rabatt». */
export const discountName = (d: Discount | undefined) => (d?.kind === 'pct' ? `Rabatt ${String(d.value).replace('.', ',')} %` : 'Rabatt');
