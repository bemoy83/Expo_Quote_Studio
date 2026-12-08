// The plates in stock (plan step 5, Bjørn 8.12.2026). A plate is a part with two measures and no way up: a lav vegg
// 1000 c/c on a 2040 post and a fence 2000 c/c on a 1040 post take the same plate, turned. A felt takes the plate in
// stock its size is, or one it is cut from; a felt no stock plate covers is still allowed by the building system (both
// sides over 976 is a limit of what is stocked, not of the profiles), its plate is then ordered.
import { RECIPES, type Recipes } from './recipes';

/** The stock plate a felt's plate of `w` × `h` mm comes from, turned as it stands, and whether it is cut; null when
 *  none in stock covers it. */
export function fromStock(w: number, h: number, r: Recipes = RECIPES): { size: readonly [number, number]; cut: boolean } | null {
  const fits = (a: number, b: number) => r.wall.plate.stock.map(([x, y]) => [[x, y], [y, x]] as const).flat().filter(([x, y]) => a <= x && b <= y);
  const all = fits(w, h);
  if (!all.length) return null;
  // The smallest that covers it: an exact one is not cut
  const best = all.reduce((m, s) => (s[0] * s[1] < m[0] * m[1] ? s : m));
  return { size: best, cut: best[0] !== w || best[1] !== h };
}
