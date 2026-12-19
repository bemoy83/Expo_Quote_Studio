// The plan and the kalkyle point at each other (docs/prismodell.md §5): what is chosen in the plan opens its group in the
// kalkyle and marks its lines, and a line hovered or opened in the kalkyle marks only the drawn things it prices.
// Both go through the position numbers (calc/positions.ts): one article per drawn thing, the same as on the quote.
// What has no number (walls, takdrager, floor) goes by its group. Pure, with tests (link.test.ts).
import { mainGroupOf } from '../../../catalog/groups';
import type { Catalog } from '../../../catalog/types';
import { lineKey as articleOf, type Positioned, type Positions } from '../../../calc/positions';
import type { CalcGroup, CalcLine } from '../../../calc/types';
import type { BuiltModule } from '../../../domain/walls';
import type { PlanSelection } from '../plan/selection';

/** What the plan's choice is in the kalkyle: the main group to open and the articles of the lines to mark. */
export interface Chosen {
  group: string | null;
  keys: ReadonlySet<string>;
}

/** The drawn things a plan choice is: by id, a wall by the plate swaps in its modules. */
function chosenItems(sel: PlanSelection, pos: Positions, mods: readonly BuiltModule[]): Positioned[] {
  const by = (kinds: Positioned['kind'][], id: string | undefined) => (id ? pos.items.filter((x) => kinds.includes(x.kind) && x.id === id) : []);
  if (sel.textileId) return by(['textile', 'freeTextile'], sel.textileId);
  if (sel.openingId) return by(['door'], sel.openingId);
  if (sel.foilId) return by(['foil'], sel.foilId);
  if (sel.shelfId) return by(['shelf'], sel.shelfId);
  if (sel.objectId) return by(['object'], sel.objectId);
  if (sel.wallId) {
    const keys = new Set(mods.filter((m) => m.wallId === sel.wallId).map((m) => m.key));
    return pos.items.filter((x) => x.kind === 'swap' && keys.has(x.id));
  }
  return [];
}

/** The group of what has no number of its own. */
function groupOfKind(sel: PlanSelection): string | null {
  if (sel.textileId || sel.foilId) return 'prof';
  if (sel.shelfId) return 'hyll';
  if (sel.lane || sel.fill) return 'gulv';
  if (sel.wallId || sel.openingId || sel.roomId || sel.beamId) return 'vegg';
  return null;
}

/** The kalkyle's part of what is chosen in the plan; null when nothing is. */
export function chosenLines(sel: PlanSelection, pos: Positions, mods: readonly BuiltModule[], groups: readonly CalcGroup[], catalog: Catalog): Chosen | null {
  const keys = new Set(chosenItems(sel, pos, mods).map((x) => x.key));
  const lines = groups.flatMap((g) => g.lines);
  const first = keys.size ? lines.find((l) => keys.has(articleOf(catalog, l))) : undefined;
  const group = first ? mainGroupOf(first.group) : groupOfKind(sel);
  if (!keys.size && !group) return null;
  return { group: group && groups.some((g) => g.id === group) ? group : null, keys };
}

/** The drawn things a kalkyle line prices: none for a line nothing drawn has a number on. */
export const marksOf = (l: CalcLine, pos: Positions, catalog: Catalog): Positioned[] => {
  const key = articleOf(catalog, l);
  return pos.items.filter((x) => x.key === key);
};

/** The article of a line, the key `Chosen.keys` holds. */
export const articleKey = (l: CalcLine, catalog: Catalog) => articleOf(catalog, l);
