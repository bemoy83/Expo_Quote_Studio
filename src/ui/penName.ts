// The head of every quick pill, «I hånden» (Bjørn 14.11.2026): the product the pen in hand draws, named from the product
// list as the calc and the quote name it, and one line under it: its price per unit, or what decides the item (the
// colour, the motif, the size). Each product says it in its own file (motor 3, ui/products/).
import type { Motif } from '../domain/types'
import { productName } from './products'
import type { PenName } from './products/types'
import type { Brush } from './tools'

export { unitPrice } from './products/parts'
export type { PenName }

/** Name and meta line of what the pen in hand draws. */
export const penName = (b: Brush | null, motifs: Motif[]): PenName => (b ? productName(b, motifs) : { name: 'Pensel' })
