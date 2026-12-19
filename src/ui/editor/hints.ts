// What a click or drag does now, after the stand chip (under it when the stage is narrow): a short line for the eye, the full help on hover (title).
import type { Brush, Tool } from './tools';
import { productHint } from './products';
import { hint as h, type Hint } from './products/types';

export const HINT_3D = h(
  'Dra for å rotere · rull for å zoome',
  'Dra for å rotere · rull for å zoome · klikk en dør for å endre den · dra møbler, en innervegg eller grafikk for å flytte · dra et rom i taket for å flytte det med veggene, grepene på det valgte rommet endrer størrelsen · dra grafikk eller tekstilvegg fra Profilering i panelet til en vegg',
);

/** `carpet`: the floor pen lays engangsteppe (the carpet brush). */
export function hint(tool: Tool, brush: Brush | null, carpet = false): Hint {
  if (tool === 'select')
    return h(
      'Klikk for å velge · Detaljer i pillen for å endre · dra for å flytte · Delete fjerner',
      'Klikk for å velge, klikk tomt gulv eller Esc for å slippe · Detaljer i pillen åpner skuffen for en vegg, dør, tekstilvegg eller engangsteppe · dra en innervegg, innvendig takdrager eller møbler for å flytte · Shift + dra en innvendig takdrager (eller Fin i pillen) flytter den på tvers i 50 mm-steg · dra gulvet i et rom for å flytte rommet med veggene, grepene på sidene for å endre størrelsen · Delete fjerner valgt møbel, hylle, dør, takdrager eller rom',
    );
  if (tool === 'erase')
    return h(
      'Klikk det du vil fjerne · dra for flere',
      'Klikk det som ligger øverst under pekeren for å fjerne det: grafikk før veggen den sitter på, dør før veggen, møbel før gulvet · klikk i et rom fjerner hele rommet · dra langs en vegg eller takdrager for å fjerne et strekk, ellers fjerner et drag mer av samme slag · standvegger kan ikke fjernes',
    );
  // The pen's product says what it does (motor 3, ui/editor/products/); with none in hand, Flex's wall
  return productHint(brush ?? { kind: 'wall', ral: '' }, carpet);
}
