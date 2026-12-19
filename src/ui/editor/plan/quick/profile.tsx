// Profilering by product (docs/pille-og-skuff.md, Profilering): Pensel is Print and Dekal, each its own pen, named from the product list;
// Farge is the graphics they share: the newest motifs and upload, on the pen in hand. Tekstil has its own tool, Fabric
// (quick/fabric.tsx, docs/pille-og-skuff.md, Fabric).
import { Image, Sticker } from 'lucide-react';
import type { ReactNode } from 'react';
import { shortName } from '../../../../catalog/lookup';
import { current, productOf } from '../../../grunnlag';
import { profileKind, profilePen, type MotifPen } from '../../profilePen';
import { MotifPicks } from './fabric';
import { QBtn } from './parts';
import type { QuickCtx } from './types';

const PENS: { kind: 'print' | 'decal'; artnr: () => string; title: string }[] = [
  { kind: 'print', artnr: () => current().catalog.system.foilFull, title: 'hele veggfeltet i folie · klikk et veggfelt' },
  { kind: 'decal', artnr: () => current().catalog.system.foil, title: 'dekal i folie på et veggfelt · klikk et veggfelt' },
];

const ICON: Record<'print' | 'decal', ReactNode> = {
  print: <Image size={15} />,
  decal: <Sticker size={15} />,
};

export function ProfilePicks({ p, head, more }: QuickCtx) {
  const { brush, onPick } = p;
  const cur: MotifPen | null = brush?.kind === 'motif' ? brush : null;
  const kind = cur ? profileKind(cur) : undefined;
  // The graphics last in hand, else the newest in the library
  const last = p.picks.profile?.motif ?? p.picks.fabric?.motif ?? p.motifs.at(-1)?.id;
  return (
    <>
      {head}
      {PENS.map((x) => {
        const name = shortName(productOf(x.artnr()) ?? { name: x.kind });
        const pen = profilePen(x.kind, cur, last);
        return (
          <QBtn key={x.kind} on={kind === x.kind} disabled={!pen} title={`${name} · ${x.title}`} label={name} onClick={() => pen && onPick(pen)}>
            {ICON[x.kind]}
            {name}
          </QBtn>
        );
      })}
      <MotifPicks p={p} cur={cur} />
      {more}
    </>
  );
}
