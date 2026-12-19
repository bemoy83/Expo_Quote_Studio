// Fabric: Tekstildør med overstykke (X21). Its grips: the door's (DOOR_MOVES), its own turn when alone, the turn of the
// textile group it stands in.
import { artnrName, current } from '../../grunnlag';
import { unitPrice } from './parts';
import { hint, type PenProduct } from './types';

export const textileDoor: PenProduct<{ kind: 'textileDoor' }> = {
  tool: 'fabric',
  name: () => ({
    name: artnrName(current().catalog.system.textileDoor.standard),
    meta: [unitPrice(current().catalog.system.textileDoor.standard), 'i frittstående tekstilvegg'].filter(Boolean).join(' · '),
  }),
  hint: () =>
    hint(
      'Klikk en tekstilvegg, en åpning eller gulvet for dør · dra for slagside',
      'Klikk en frittstående tekstilvegg for tekstildør med overstykke · døra settes der du trykker · dra mot siden og enden den skal slå og henge på før du slipper, som en Flex-dør · hele meter, Fin 250-steg, Fri 10 mm · veggen må være minst 2,54 m høy og ha plass til en kort ramme på hver side',
    ),
  grips: (on) => (on.type === 'door' && on.door === 'textile') || on.type === 'turnDoor' || (on.type === 'turn' && on.part.kind === 'textile'),
};
