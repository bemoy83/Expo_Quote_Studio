// Flex: Vegg (innervegg, lav vegg V23) and Gjerde (V26, the same build with longer spans). Its grips: a room's, the move, corner and turn of a wall group (M6), its ends (V13).
import { artnrName, current } from '../../grunnlag';
import { RULES, wallTop } from '../../../rules/rules';
import { unitPrice } from './parts';
import { hint, type PenProduct } from './types';

export const wall: PenProduct<{ kind: 'wall'; ral: string; top?: number; product?: 'fence' }> = {
  tool: 'wall',
  name: (b) => {
    if (b.product === 'fence')
      return { name: 'Gjerde', meta: [`RAL ${b.ral}`, `spenn opptil ${Math.round(RULES.fence.span.max * 1000)}`, `${wallTop(b)}`].join(' · ') };
    const r = current().idx.wallByRal.get(b.ral);
    return {
      name: r ? artnrName(r.variant.artnr) : `RAL ${b.ral}`,
      meta: [`RAL ${b.ral}`, r && unitPrice(r.variant.artnr), b.top && `lav vegg ${b.top}`].filter(Boolean).join(' · '),
    };
  },
  hint: () =>
    hint(
      'Klikk en vegg for å farge den · dra for flere plater · klikk en tom kant for ny vegg',
      'Klikk en vegg for å farge platen · dra langs veggen for flere plater · klikk en tom kant for en modul, eller trykk og dra for å gjøre den lengre i hele meter · modulen du ser står fast, dra på tvers for hjørne · hold Shift (Fin på iPad) for å tegne i 250, resten blir en kortere modul sist · høyden over verktøyene gir lav vegg · Esc avbryter',
    ),
  grips: (on) =>
    on.type === 'room' ||
    (on.type === 'move' && (on.what === 'room' || on.what === 'wall')) ||
    (on.type === 'end' && on.what === 'wall') ||
    (on.type === 'corner' && (on.h.kind === 'wall' || on.v.kind === 'wall')) ||
    (on.type === 'turn' && on.part.kind === 'wall'),
};
