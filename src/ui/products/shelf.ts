// Hyller: hylle 6311 in a wall felt (H1–H13).
import { artnrName, catalog } from '../env'
import { unitPrice } from './parts'
import { hint, type PenProduct } from './types'

export const shelf: PenProduct<{ kind: 'shelf' }> = {
  tool: 'fitting',
  name: () => ({ name: artnrName(catalog.system.shelf), meta: unitPrice(catalog.system.shelf) }),
  hint: () =>
    hint(
      'Klikk et veggfelt for hylle · dra langs veggen for flere',
      'Klikk et veggfelt på siden hyllen skal stå, 1500 mm fra gulvet · dra langs veggen for en rad · ikke i dør, under tekstil eller ved hjørne- og T-stolper · velg hyllen for å endre høyden eller legge til flere over hverandre i skuffen',
    ),
}
