// What each drawing tool remembers behind its Pensel buttons (docs/pille-og-skuff.md, Hurtigvalget etter funksjon): the item last in hand per function
// (Disker og podier), the opening and its colours (Flex), the colour per floor type (Gulv), the single piece (Møbel),
// the graphics and the textile height (Fabric) and the graphics (Profilering). One function, so a new pen (heng on
// Hyller) adds one line here. Pure.
import { productWith } from '../../catalog/lookup';
import type { Product } from '../../catalog/types';
import { furniturePicksOf } from './furniturePen';
import { funcOf } from './podiumPen';
import type { Brush, PenPicks, PenTool } from './tools';
import { wallPicksOf } from './wallPen';

export type ToolPicks = Partial<Record<PenTool, PenPicks>>;

/** The picks after `b` was put in hand. */
export function rememberPick(picks: ToolPicks, b: Brush, products: readonly Product[]): ToolPicks {
  if (b.kind === 'podium') {
    const func = funcOf(b);
    return func ? { ...picks, podium: { ...picks.podium, [func]: b.stock } } : picks;
  }
  if (b.kind === 'opening') return { ...picks, wall: wallPicksOf(b) };
  if (b.kind === 'floor') {
    const type = productWith(products, b.product)?.id;
    return type ? { ...picks, floor: { ...picks.floor, [type]: b.product } } : picks;
  }
  // Fabric: the graphics and the textile pen's height (X14, X18: the pen remembers the last height)
  // The Tekstildør pen shares the height (a door alone stands as high, X21); without one it leaves Fabric as it was
  if (b.kind === 'textileDoor') return b.height === undefined ? picks : { ...picks, fabric: { ...picks.fabric, height: String(b.height) } };
  if (b.kind === 'textile') {
    const { height: _h, ...prev } = picks.fabric ?? {};
    return { ...picks, fabric: { ...prev, ...(b.motif ? { motif: b.motif } : {}), ...(b.height !== undefined ? { height: String(b.height) } : {}) } };
  }
  // Profilering: the graphics
  if (b.kind === 'motif') return { ...picks, profile: { ...picks.profile, motif: b.motif } };
  const single = furniturePicksOf(b, products);
  return single ? { ...picks, object: single } : picks;
}
