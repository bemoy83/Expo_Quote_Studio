// What a plate costs (Bjørn 8.12.2026): the same for wall, counter and fence. Every plate is cut from a bought
// 976 × 2440 and the whole of it is used, so a plate costs its share of one by area, with no waste. The sizes of the
// range (RECIPES.wall.plate.stock) have a price each; any other size that fits a whole plate is priced by its m²; one no
// whole plate covers (both sides over 976) is ordered to size, by its m², with a surcharge per plate.
import { r3 } from '../domain/geom';
import { fromStock } from '../foga/plateBank';
import type { Use } from '../pricing/model';
import { ITEM } from '../pricing/data';

/** Whether a plate of `w` × `h` mm is a size of the range, either way round. */
export const inRange = (w: number, h: number) => fromStock(w, h)?.cut === false;

/** The price items of `n` plates of `w` × `h` mm. */
export function plateUses(w: number, h: number, n = 1): Use[] {
  if (inRange(w, h)) return [{ id: ITEM.plate(w, h), qty: n }];
  const m2 = r3(((w * h) / 1e6) * n);
  if (fromStock(w, h)) return [{ id: ITEM.plateM2, qty: m2 }];
  return [{ id: ITEM.plateSpecialM2, qty: m2 }, { id: ITEM.plateSpecial, qty: n }];
}
