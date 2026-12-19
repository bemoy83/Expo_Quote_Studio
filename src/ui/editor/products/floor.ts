// Gulv: tiles and engangsteppe.
import { hint, type PenProduct } from './types';
import { productName } from './parts';

export const floor: PenProduct<{ kind: 'floor'; product: string }> = {
  tool: 'floor',
  name: (b) => productName(b.product),
  hint: (_b, carpet) =>
    carpet
      ? hint(
          'Dra et område · klikk ledig gulv for å fylle det · klikk en bane for å bytte farge',
          'Dra et område for engangsteppe, banene legges slik det koster minst · klikk ledig gulv for å fylle alt ledig gulv, klikk en bane for å gi den denne fargen · spannet fyller hele standen · Velg teppet for andre forslag til legging, eller en bane for å snu eller endre lengden',
        )
      : hint('Klikk og dra for å legge gulv', 'Klikk og dra for å tegne gulv · velg penselstørrelse over verktøyene'),
};
