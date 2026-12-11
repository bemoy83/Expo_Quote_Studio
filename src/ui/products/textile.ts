// Fabric: Tekstilvegg (X1–X23), on a system wall or free on foot plates. Its grips: a free one's move and group (M6),
// its ends and a frame's (X12), and a textile room's (X22, R8).
import { artnrName, catalog } from '../env'
import { findMotif } from '../motifs'
import { hint, type PenProduct } from './types'

export const textile: PenProduct<{ kind: 'textile'; motif?: string; height?: number }> = {
  tool: 'fabric',
  name: (b, motifs) => ({ name: artnrName(catalog.system.textileFill.print), meta: (b.motif ? (findMotif(motifs, b.motif)?.name ?? 'Motiv') : undefined) ?? 'uten motiv · vegg eller fritt' }),
  hint: () =>
    hint(
      'Klikk for en modul, dra for lengre · ved en vegg fylles den',
      'Klikk ved en systemvegg for å fylle den, eller på gulvet for 970 frittstående på fotplater · trykk og dra for lengre i standardlengder (hele meter − 30), modulen du ser står fast · dra langs en systemvegg for tekstilvegg på veggen · hold Shift (Fin på iPad) for fri lengde i 10 mm (kapp) · start der en frittstående slutter for hjørne · motivet i pillen trykkes på tekstilen, og et klikk på en tekstilvegg gir den motivet',
    ),
  grips: (on) =>
    (on.type === 'room' && on.profile === 'textile') ||
    (on.type === 'move' && (on.what === 'textile' || on.what === 'textileRoom')) ||
    (on.type === 'end' && (on.what === 'textile' || on.what === 'frame')) ||
    (on.type === 'corner' && (on.h.kind === 'textile' || on.v.kind === 'textile')) ||
    (on.type === 'turn' && on.part.kind === 'textile'),
}
