// What a plate costs (Bjørn 8.12.2026): the same for wall, counter and fence. Every plate is cut from a bought
// 976 × 2440 and the whole of it is used, so a plate costs its share of one by area, with no waste. Each size of the
// range (domain/plateRange.ts) has its price; a plate outside it is ordered to size, by its m², with a surcharge per
// plate.
import { r3 } from '../domain/geom';
import { inRange } from '../domain/plateRange';
import type { Use } from '../pricing/model';
import { ITEM } from '../pricing/data';

/** The price items of `n` plates of `w` × `h` mm. */
export function plateUses(w: number, h: number, n = 1): Use[] {
  if (inRange(w, h)) return [{ id: ITEM.plate(w, h), qty: n }];
  return [
    { id: ITEM.plateSpecialM2, qty: r3(((w * h) / 1e6) * n) },
    { id: ITEM.plateSpecial, qty: n },
  ];
}
