// The grunnlag in use as plain names, for the code not moved to the store yet (ui/grunnlag.ts): kept in step with it, so
// each name is the store's current value. Goes when every reader takes it from the store (delplan D, PR 10b).
import { builtProduct } from '../catalog/podium'
import { displayName } from '../catalog/lookup'
import { doorFloors, type FloorBoxes } from '../domain/doors'
import { objectBoxes } from '../domain/objects'
import type { Floor } from '../calc/footPlates'
import type { PlanRect } from '../domain/counters'
import type { Product } from '../catalog/types'
import { soldAs } from '../domain/podiumStock'
import type { PlacedObject, Variant } from '../domain/types'
import { current, subscribe } from './grunnlag'

export { DEFAULT_IN_FRAME, revertBasis, saveBasisVersion, setCatalogEdits, setCostBasis, setInFrame, subscribe } from './grunnlag'

export let grunnlag = current().grunnlag
export let edits = current().edits
export let rules = current().rules
export let catalog = current().catalog
export let idx = current().idx
export let place = current().place
export let costBasis = current().costBasis
export let pricing = current().pricing
export let costHistory = current().costHistory

subscribe(() => {
  const s = current()
  ;({ grunnlag, edits, rules, catalog, idx, place, costBasis, pricing, costHistory } = s)
})

export const productOf = (artnr: string): Product | undefined => idx.byArtnr.get(artnr)?.product

export const plateColor = (ral: string) => idx.wallByRal.get(ral)?.variant.color ?? '#ddd'
export const plateName = (ral: string) => idx.wallByRal.get(ral)?.variant.name ?? `RAL ${ral}`

/** Wall colours: the variants of the wall product (level 1). */
export const wallPlates = () => catalog.products.find((p) => p.id === catalog.system.wall)?.variants ?? []

/** Disker og podier (Byggeregel K13): the product built on site for a function (`disker`, `podier`). */
export const builtOf = (func: string) => builtProduct(catalog.products, func)
export const isCounter = (artnr: string) => place.isCounter(artnr)

/** Furniture, counters and the doors' own free floor as boxes: none may stand in a door's free floor (Byggeregel D7). */
export const floorBoxes: FloorBoxes = (v) => [...v.objects.flatMap((o) => objectBoxes(place, o)), ...doorFloors(v, place.swings)]

export const openingProducts = () => catalog.products.filter((p) => p.opening)

/** What an art.nr is called: its name in the product list, the same as the calc and the quote (`displayName`): «Bardisk»,
 *  «Podie 50 × 50 75 cm» (Bjørn 14.11.2026: every name comes from the product list). */
export const artnrName = (artnr: string) => {
  const r = idx.byArtnr.get(artnr)
  return r ? displayName(r) : artnr
}

/** The name of a counter of Disker og podier: the standard item it is (K22), else the product it is built as on site,
 *  «Disk» or «Podie» (K13). */
export const counterName = (o: Pick<PlacedObject, 'product' | 'sections'>) => artnrName(soldAs(o))

/** What the counters of a variant stand among, with the grunnlag in use (calc/standsOn.ts). */
const standsOnHere = (v: Variant) => current().standsOn(v)

/** Every foot plate of a variant (Byggeregel K23). */
export const footPlatesOf = (v: Variant): readonly PlanRect[] => standsOnHere(v).plates

/** What lies on the floor of a variant, as the calc lays it out (Byggeregel F2). */
export const floorOfVariant = (v: Variant): Floor => standsOnHere(v).floor
