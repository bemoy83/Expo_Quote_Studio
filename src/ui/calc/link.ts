// The plan and the kalkyle point at each other (Bjørn 30.11.2026): what is chosen in the plan opens its group in the
// kalkyle and marks its lines, and a line hovered or opened in the kalkyle marks only the drawn things it prices.
// Both go through the position numbers (calc/positions.ts): one article per drawn thing, the same as on the quote.
// What has no number (walls, takdrager, floor) goes by its group. Shelves have no number either (all shelves are one
// line), but the shelf line and a shelf point at each other all the same (Bjørn 1.12.2026). Pure, with tests (link.test.ts).
import { mainGroupOf } from '../../catalog/groups'
import type { Catalog } from '../../catalog/types'
import { lineKey as articleOf, type Positioned, type Positions } from '../../calc/positions'
import type { CalcGroup, CalcLine } from '../../calc/types'
import type { Variant } from '../../domain/types'
import type { BuiltModule } from '../../domain/walls'
import type { PlanSelection } from '../plan/selection'

/** What the plan's choice is in the kalkyle: the main group to open and the articles of the lines to mark. */
export interface Chosen {
  group: string | null
  keys: ReadonlySet<string>
}

/** The drawn things a plan choice is: by id, a wall by the plate swaps in its modules. */
function chosenItems(sel: PlanSelection, pos: Positions, mods: readonly BuiltModule[]): Positioned[] {
  const by = (kinds: Positioned['kind'][], id: string | undefined) => (id ? pos.items.filter((x) => kinds.includes(x.kind) && x.id === id) : [])
  if (sel.textileId) return by(['textile', 'freeTextile'], sel.textileId)
  if (sel.openingId) return by(['door'], sel.openingId)
  if (sel.foilId) return by(['foil'], sel.foilId)
  if (sel.objectId) return by(['object'], sel.objectId)
  if (sel.wallId && !sel.shelfId) {
    const keys = new Set(mods.filter((m) => m.wallId === sel.wallId).map((m) => m.key))
    return pos.items.filter((x) => x.kind === 'swap' && keys.has(x.id))
  }
  return []
}

/** The group of what has no number of its own. */
function groupOfKind(sel: PlanSelection): string | null {
  if (sel.textileId || sel.foilId) return 'prof'
  if (sel.shelfId) return 'hyll'
  if (sel.lane || sel.fill) return 'gulv'
  if (sel.wallId || sel.openingId || sel.roomId || sel.beamId) return 'vegg'
  return null
}

/** A drawn thing marked in the plan: one with a position number, or a shelf. */
export type Mark = Pick<Positioned, 'kind' | 'id'> | { kind: 'shelf'; id: string }

/** The kalkyle's part of what is chosen in the plan; null when nothing is. */
export function chosenLines(sel: PlanSelection, pos: Positions, mods: readonly BuiltModule[], groups: readonly CalcGroup[], catalog: Catalog): Chosen | null {
  const keys = new Set(chosenItems(sel, pos, mods).map((x) => x.key))
  const lines = groups.flatMap((g) => g.lines)
  // A shelf: the shelf line, when the kalkyle has one
  if (sel.shelfId && lines.some((l) => l.artnr === catalog.system.shelf)) keys.add(catalog.system.shelf)
  const first = keys.size ? lines.find((l) => keys.has(articleOf(catalog, l))) : undefined
  const group = first ? mainGroupOf(first.group) : groupOfKind(sel)
  if (!keys.size && !group) return null
  return { group: group && groups.some((g) => g.id === group) ? group : null, keys }
}

/** The drawn things a kalkyle line prices: the shelf line all shelves, else what has its number; none for a line
 *  nothing drawn has a number on. */
export const marksOf = (l: CalcLine, pos: Positions, catalog: Catalog, v: Pick<Variant, 'shelves'>): Mark[] => {
  const key = articleOf(catalog, l)
  if (key === catalog.system.shelf) return (v.shelves ?? []).map((s) => ({ kind: 'shelf', id: s.id }))
  return pos.items.filter((x) => x.key === key)
}

/** The article of a line, the key `Chosen.keys` holds. */
export const articleKey = (l: CalcLine, catalog: Catalog) => articleOf(catalog, l)
