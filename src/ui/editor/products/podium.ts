// Disker og podier (K1–K24): a standard counter placed by a click, or sections drawn. Its grips: a counter's (K14), its
// turn and its move.
import { stockByArtnr, stockSize } from '../../../domain/podiumStock';
import { HEIGHT } from '../../../domain/podiums';
import { artnrName } from '../../grunnlag';
import { kr } from '../../format';
import { hint, type PenProduct } from './types';

export const podium: PenProduct<{ kind: 'podium'; product: string; ral: string; h?: number; stock?: string; turn?: number }> = {
  tool: 'podium',
  name: (b) => {
    // The item in hand and its size, or «Fri fasong» with what a click sets
    const s = b.stock ? stockByArtnr(b.stock) : undefined;
    if (!s) return { name: 'Fri fasong', meta: `RAL ${b.ral} · høyde ${b.h ?? HEIGHT}` };
    const z = stockSize(s);
    return { name: artnrName(s.artnr), meta: `${kr(z.length)} × ${kr(z.depth)}` };
  },
  hint: (b) => {
    // K22: a click places the item behind the function in hand, named, never by art.nr (Bjørn 14.11.2026)
    if (b.stock) {
      const s = stockByArtnr(b.stock);
      const name = artnrName(s?.artnr ?? b.stock);
      const disk = s?.func === 'disker';
      // A drag draws the function's product built on site, named from the product list (K13)
      const built = artnrName(b.product).toLowerCase();
      return hint(
        disk
          ? `Klikk setter ${name} med fronten mot gangen · dra for å tegne ${built}`
          : `Klikk setter ${name} · høyden velger varen · dra for å tegne ${built}`,
        `${disk ? `Klikk setter ${name} med fronten mot gangen` : `Klikk setter ${name}, høyden i pillen velger varen`} · trykk og dra for å tegne ${built} i fri fasong · «…» har de andre i katalogen · velg Fri over verktøyene for å tegne fasongen selv · fyll gir alle diskene og podiene fargen · velg en disk for å bytte farge eller rotere den`,
      );
    }
    return hint(
      'Klikk for en seksjon, dra for å tegne disk eller podie',
      'Klikk for en seksjon på 500 × 500 (eller velg Disk eller Podie over verktøyene), eller trykk og dra for å gjøre den større i 500-steg i hver retning · seksjonen du trykket i står fast · Shift (eller Fin) tegner i 250: seksjonen blir 250 × 250 og vokser i 250-steg · alle sider er tette · fyll gir alle diskene og podiene fargen · velg en disk for å bytte farge eller rotere den',
    );
  },
  grips: (on) => on.type === 'podium' || on.type === 'rotate' || (on.type === 'move' && on.what === 'object'),
};
