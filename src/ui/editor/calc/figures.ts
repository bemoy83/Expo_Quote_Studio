// How the kalkyle panel writes its figures: percent, DG against its target, and a difference against another variant.
import { kr } from '../../format';

export const pct = (x: number) => `${Math.round(x * 100)} %`;
/** DG and its target as numbers to print, with a decimal when whole percents would read the same (71,6 and 72,0). */
export function against(t: { dg: number; target: number }) {
  const same = Math.round(t.dg * 100) === Math.round(t.target * 100);
  const n = (x: number) => (same ? (x * 100).toFixed(1).replace('.', ',') : String(Math.round(x * 100)));
  return { dg: n(t.dg), target: n(t.target) };
}
/** A difference against another variant: +1 200 dearer, −800 cheaper, ±0 the same. */
export const signed = (x: number) => (Math.round(x) === 0 ? '±0' : `${x > 0 ? '+' : '−'}${kr(Math.abs(x))}`);
