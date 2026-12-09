// What the pill on a textile wall does that its settings do not (Byggeregler X13, M5, M6), in the drawer's foot as
// well, so the drawer has what the pill has (docs/pille-og-skuff.md): on a wall «Løsne» from it and its 92LTX corners;
// on foot plates Roter and «Løsne» from its group. The standard lengths (X9) stay in the pill, the drawer has Lengde.
import { RotateCw, Unlink } from 'lucide-react'
import { loosenMounted } from '../../domain/textile/mount'
import { mountedOn } from '../../domain/textile/mounts'
import type { Variant } from '../../domain/types'
import { Button } from '../controls'
import { rules } from '../env'
import type { PlanSelection } from './selection'
import { turnPart } from './turn'

export function TextileActions(p: {
  v: Variant
  id: string
  selection: PlanSelection
  onEdit: (fn: (v: Variant) => Variant) => void
  onSelect: (s: PlanSelection) => void
  onToast: (text: string) => void
}) {
  const { v, id } = p
  const m = mountedOn(v, id)
  if (m) {
    const loosen = () => {
      const r = loosenMounted(v, rules, id)
      if ('error' in r) return p.onToast(r.error)
      p.onEdit(() => r.v)
      p.onSelect({ textileId: r.id })
    }
    return (
      <>
        <Button variant="ghost" icon={Unlink} title="Løsne fra veggen · står fritt på fotplater foran veggen" onClick={loosen}>
          Løsne
        </Button>
      </>
    )
  }
  const loose = !!p.selection.loose
  return (
    <>
      <Button variant="ghost" icon={RotateCw} title="Roter 90° om midten (R)" onClick={() => turnPart(p, { kind: 'textile', id }, loose)}>
        Roter
      </Button>
      <Button
        variant="ghost"
        icon={Unlink}
        aria-pressed={loose}
        title={loose ? 'Dra flytter bare denne, forbi magneten · trykk for å flytte med det den er koblet til' : 'Løsne: dra flytter bare denne, ut av det den er koblet til og forbi magneten · på desktop også Alt + dra'}
        onClick={() => p.onSelect({ ...p.selection, loose: !loose })}
      >
        Løsne
      </Button>
    </>
  )
}
