// What several pen products share.
import { artnrName, idx } from '../env'
import { kr } from '../format'
import type { PenName } from './types'

/** «765 kr/lm», «150 kr/m²», «2 620 kr» for the art.nr. */
export function unitPrice(artnr: string): string | undefined {
  const r = idx.byArtnr.get(artnr)
  if (!r) return undefined
  return `${kr(r.variant.price)} kr${r.product.unit === 'stk' ? '' : `/${r.product.unit}`}`
}

/** A product by its art.nr: a set says how many pieces, else its price per unit. */
export function productName(artnr: string): PenName {
  const r = idx.byArtnr.get(artnr)
  if (r?.product.set) return { name: r.product.name, meta: `${r.product.set.length} deler · ${kr(r.variant.price)} kr` }
  return { name: artnrName(artnr), meta: unitPrice(artnr) }
}
