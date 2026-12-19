// What the pill on a textile wall does that its settings do not (Byggeregler X13, M5, M6), in the drawer's foot as
// well, so the drawer has what the pill has (docs/pille-og-skuff.md): on a wall «Løsne» from it and its corners;
// on foot plates Roter and «Løsne», every coupling let go (X24). The standard lengths (X9) stay in the pill, the drawer has Lengde.
import { RotateCw, Unlink } from 'lucide-react';
import { loosenMounted } from '../../../domain/textile/mount';
import { mountedOn } from '../../../domain/textile/mounts';
import type { Variant } from '../../../domain/types';
import { Button } from '../../controls';
import { useGrunnlag } from '../../grunnlag';
import type { PlanSelection } from './selection';
import { turnPart } from './turn';
import { frameCouplings, loosenFrame } from '../../../calc/textile/loosen';
import { feilTekst } from '../../feilTekster';

export function TextileActions(p: {
  v: Variant;
  id: string;
  selection: PlanSelection;
  onEdit: (fn: (v: Variant) => Variant) => void;
  onSelect: (s: PlanSelection) => void;
  onToast: (text: string) => void;
}) {
  const { rules } = useGrunnlag();
  const { v, id } = p;
  const m = mountedOn(v, id);
  if (m) {
    const loosen = () => {
      const r = loosenMounted(v, rules, id);
      if ('error' in r) return p.onToast(feilTekst(r.error));
      p.onEdit(() => r.v);
      p.onSelect({ textileId: r.id });
    };
    return (
      <>
        <Button variant="ghost" icon={Unlink} title="Løsne fra veggen · står fritt på fotplater foran veggen" onClick={loosen}>
          Løsne
        </Button>
      </>
    );
  }
  const coupled = frameCouplings(v, id).length > 0;
  return (
    <>
      <Button variant="ghost" icon={RotateCw} title="Roter 90° om midten (R)" onClick={() => turnPart(p, { kind: 'textile', id })}>
        Roter
      </Button>
      {coupled && (
        <Button
          variant="ghost"
          icon={Unlink}
          title="Løsne · alle koblingene løses opp, rammen flyttes klar og står for seg"
          onClick={() => p.onEdit((x) => loosenFrame(x, rules, id))}
        >
          Løsne
        </Button>
      )}
    </>
  );
}
