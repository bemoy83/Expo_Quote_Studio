// Profilering: Print (the whole felt in foil) and Dekal on a wall felt.
import { artnrName, catalog } from '../env'
import { findMotif } from '../motifs'
import { hint, type PenProduct } from './types'

export const motif: PenProduct<{ kind: 'motif'; motif: string; pen?: 'print' | 'decal' }> = {
  tool: 'profile',
  name: (b, motifs) => ({ name: artnrName(b.pen === 'print' ? catalog.system.foilFull : catalog.system.foil), meta: findMotif(motifs, b.motif)?.name ?? 'Motiv' }),
  hint: (b) =>
    b.pen === 'print'
      ? hint('Klikk et veggfelt for print', 'Klikk et veggfelt for å printe hele feltet med motivet · samme motiv igjen gjør ingenting · tekstilvegger trykkes med Tekstilvegg i Fabric')
      : hint('Klikk et veggfelt for dekal', 'Klikk et veggfelt for en dekal med motivet · velg dekalen for å flytte eller endre størrelse · tekstilvegger trykkes med Tekstilvegg i Fabric'),
}
