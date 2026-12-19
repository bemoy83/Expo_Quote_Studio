// Møbel: a piece of furniture (or a set) put on the floor.
import { productOf } from '../../grunnlag';
import { hint, type PenProduct } from './types';
import { productName } from './parts';

export const object: PenProduct<{ kind: 'object'; product: string }> = {
  tool: 'object',
  name: (b) => productName(b.product),
  hint: (b) => hint(`Klikk i planen for å sette ut ${productOf(b.product)?.name.toLowerCase() ?? 'varen'}`),
};
