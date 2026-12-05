// The settings of a textile wall in its drawer, one for every textile wall whatever it stands on (Byggeregel X18,
// Bjørn 28.11.2026): the frame's length and height, and the textile on the face shown. Every textile wall stands on the
// floor (X14).
import { frameLength, resizeTextile, setTextileSize, updateFace } from '../../domain/textile/edit'
import { textileHeight } from '../../domain/textile/inFrame'
import type { FaceKey } from '../../domain/textile/free'
import type { Motif, Variant } from '../../domain/types'
import { Button, Dim, Section } from '../controls'
import { signed } from '../format'
import { useRaiseOffer } from './raiseOffer'
import { ArrowUpToLine } from 'lucide-react'
import { rules } from '../env'
import { FabricSection } from './drawerParts'

export function TextileSettings(p: {
  v: Variant
  id: string
  face: FaceKey
  /** Byggeregel K24: the size is the counter's, so no Mål section. */
  fixed?: boolean
  motifs: Motif[]
  onEdit: (fn: (v: Variant) => Variant, history?: boolean) => void
  onUpload: (f: File) => void
  onToast: (text: string) => void
}) {
  const { v, id, face } = p
  // Byggeregel X15: a frame over its wall's top offers to raise the wall, beside the height that put it there
  const raise = useRaiseOffer(v, id)
  const t = v.textiles.find((x) => x.id === id)
  if (!t) return null
  const setLength = (n: number) => {
    const next = resizeTextile(v, rules, id, n)
    if (!next) return p.onToast('Tekstilveggen får ikke plass med den lengden')
    p.onEdit(() => next)
  }
  const fill = t[face]?.fill ?? 'print'
  return (
    <>
      {!p.fixed && (
        <>
          <Section title="Mål">
            <div className="wd-dims">
              <Dim big label="Lengde" value={frameLength(v, id)} decimals={2} min={rules.textile.minLength} onChange={setLength} />
              <Dim big label="Høyde" value={textileHeight(t, rules)} decimals={2} min={rules.textile.minHeight} max={rules.textile.maxHeight} onChange={(n) => p.onEdit((x) => setTextileSize(x, rules, id, { height: n }))} />
            </div>
            {raise && (
              <Button variant="ghost" icon={ArrowUpToLine} title={`${raise.title} · ${signed(raise.diff)} kr på tilbudet`} onClick={() => p.onEdit(() => raise.next)}>
                {raise.label} · {signed(raise.diff)} kr
              </Button>
            )}
          </Section>
          <hr className="set-rule" />
        </>
      )}
      <FabricSection
        value={fill}
        onChange={(f) => p.onEdit((x) => updateFace(x, id, face, { fill: f }))}
        motifs={p.motifs}
        motif={t[face]?.motif}
        onPick={(m) => p.onEdit((x) => updateFace(x, id, face, { motif: m }))}
        onUpload={p.onUpload}
      />
    </>
  )
}
