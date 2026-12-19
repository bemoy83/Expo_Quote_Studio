// Flex: Dør og forheng (D1–D8). Its grips: the door's (DOOR_MOVES) and the turn of the wall group it stands in.
import { hint, type PenProduct } from './types';
import { productName } from './parts';

export const opening: PenProduct<{ kind: 'opening'; product: string; ral?: string; fabric?: string }> = {
  tool: 'wall',
  name: (b) => productName(b.product),
  hint: () =>
    hint('Klikk en vegg eller en tom kant', 'Klikk en vegg eller en tom kant for å sette inn åpning med overstykke · klikk en åpning for å bytte fyll'),
  grips: (on) => (on.type === 'door' && on.door === 'flex') || (on.type === 'turn' && on.part.kind === 'wall'),
};
