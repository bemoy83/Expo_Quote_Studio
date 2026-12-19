// Flex: Takdrager (innvendig, T8). Its grips: both ends and the move in its middle (motor 1).
import { artnrName, current } from '../../grunnlag';
import { unitPrice } from './parts';
import { hint, type PenProduct } from './types';

export const beam: PenProduct<{ kind: 'beam' }> = {
  tool: 'wall',
  name: () => ({ name: artnrName(current().catalog.system.beam), meta: unitPrice(current().catalog.system.beam) }),
  hint: () =>
    hint(
      'Dra langs rutenettet for takdrager',
      'Dra langs rutenettet for innvendig takdrager · en ende på en annen takdrager henger på krok, ellers stolpe med fotplate · tegn en tverrdrager mot en stolpe for å spare fotplaten · i Velg flytter Shift + dra (eller Fin i pillen) den på tvers i 50 mm-steg',
    ),
  grips: (on) => (on.type === 'end' || on.type === 'move') && on.what === 'beam',
};
