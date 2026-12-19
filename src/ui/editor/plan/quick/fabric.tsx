// Fabric (docs/pille-og-skuff.md, Fabric): the textile walls in 43TX as their own tool, apart from Flex (system walls, doors and
// curtains, beams) and Profilering (print and decals on wall felts). Pensel is Tekstilvegg and Tekstildør, each its own
// pen, named from the product list; Farge is the graphics the textile wall is printed with (the newest motifs and
// upload); Tilpasset its height (standard heights as quick picks, the pen keeps the last: X14, X18) and «Fin» and «Fri»
// (standard lengths as Shift, any length as Alt: X9). Tekstildør takes the same steps along the wall it goes in (X21).
import { DoorClosed, Upload } from 'lucide-react';
import { shortName } from '../../../../catalog/lookup';
import { ImageInput } from '../../../controls';
import { productOf, useGrunnlag } from '../../../grunnlag';
import { motifOn, profilePen, withMotif, type ProfilePen } from '../../profilePen';
import { MotifRow, QBtn, Sep, TextileHeights, TextileSteps } from './parts';
import type { QuickCtx, QuickPicksProps } from './types';

/** Farge: the graphics, on the pen in hand, and the customer's own upload. Shared by Fabric and Profilering. */
export function MotifPicks({ p, cur }: { p: QuickPicksProps; cur: ProfilePen | null }) {
  return (
    <>
      <Sep />
      <MotifRow motifs={p.motifs} on={(id) => motifOn(p.brush, id)} onPick={(id) => p.onPick(withMotif(cur, id))} />
      <label className="q-btn" title="Last opp kundens eget motiv" aria-label="Last opp motiv">
        <Upload size={15} />
        <ImageInput onFile={p.onUpload} />
      </label>
    </>
  );
}

export function FabricPicks({ p, head, more }: QuickCtx) {
  const { catalog } = useGrunnlag();
  const { brush, onPick } = p;
  const wall = brush?.kind === 'textile' ? brush : null;
  const doorPen = brush?.kind === 'textileDoor' ? brush : null;
  const last = p.picks.fabric?.motif ?? p.picks.profile?.motif;
  const lastHeight = p.picks.fabric?.height ? Number(p.picks.fabric.height) : undefined;
  const textile = shortName(productOf(catalog.system.textile) ?? { name: 'Tekstilvegg' });
  const door = shortName(productOf(catalog.system.textileDoor.standard) ?? { name: 'Tekstildør' });
  return (
    <>
      {head}
      <QBtn
        on={!!wall}
        title={`${textile} · på systemvegg eller frittstående · motivet trykkes på den`}
        label="Tekstilvegg"
        onClick={() => onPick(wall ?? profilePen('textile', null, last, lastHeight)!)}
      >
        <i className="tex-thumb q-tex" />
        Tekstilvegg
      </QBtn>
      <QBtn
        on={brush?.kind === 'textileDoor'}
        title={`${door} · klikk en frittstående tekstilvegg · døra slår mot siden du klikker`}
        label="Tekstildør"
        onClick={() => onPick(doorPen ?? { kind: 'textileDoor', ...(lastHeight !== undefined ? { height: lastHeight } : {}) })}
      >
        <DoorClosed size={15} />
        Tekstildør
      </QBtn>
      {wall && (
        <>
          <MotifPicks p={p} cur={wall} />
          <Sep />
          <TextileHeights value={wall.height} onPick={(height) => onPick({ ...wall, height })} />
        </>
      )}
      {/* A door alone on the floor stands as high as this (X21); in a wall it takes the wall's */}
      {doorPen && (
        <>
          <Sep />
          <TextileHeights value={doorPen.height} onPick={(height) => onPick({ ...doorPen, height })} />
        </>
      )}
      <Sep />
      <TextileSteps what={wall ? 'draw' : 'door'} />
      {more}
    </>
  );
}
