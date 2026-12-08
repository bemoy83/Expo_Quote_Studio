// What a plate costs (Bjørn 8.12.2026): by its size, the same for wall, counter and fence. A felt takes the stock plate
// it is cut from, and a cut when it is not that size (foga/plateBank.ts); one no stock plate covers is ordered to
// size, by its m², with a surcharge per plate.
import { r3 } from '../domain/geom';
import { fromStock } from '../foga/plateBank';
import type { Use } from '../pricing/model';
import { ITEM } from '../pricing/data';

/** The price items of `n` plates of `w` × `h` mm. */
export function plateUses(w: number, h: number, n = 1): Use[] {
  const s = fromStock(w, h);
  if (!s) return [{ id: ITEM.plateSpecialM2, qty: r3(((w * h) / 1e6) * n) }, { id: ITEM.plateSpecial, qty: n }];
  return [{ id: ITEM.plate(...s.size), qty: n }, ...(s.cut ? [{ id: ITEM.plateCut, qty: n }] : [])];
}
