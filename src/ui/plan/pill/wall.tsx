// The pill on a wall and on a frame or decal on it (docs/pille-og-skuff.md): the wall's colour, print and a textile wall;
// the frame's motif and Fyll ledig vegg; the decal's motif. On a wall with textile walls one button steps between them.
import { Image as ImageIcon, Layers } from 'lucide-react'
import type { ReactNode } from 'react'
import { updateFoil } from '../../../domain/decor'
import { canMoveWall, eraseWalls } from '../../../domain/edit'
import { faces, sideOf } from '../../../domain/faces'
import { wallLength, wallModules } from '../../../domain/grid'
import { wallRal } from '../../../domain/plateDecor'
import { paintWallFace } from '../../../domain/paint'
import { fillPlates, printWall } from '../../../domain/print'
import { roomName } from '../../../domain/rooms'
import { addTextile, textilesOn } from '../../../domain/textile/inFrame'
import type { TextileWall, Variant, Wall } from '../../../domain/types'
import { isStandWall, wallLabel } from '../../../domain/walls'
import { innerWallName, isFence } from '../../../domain/wallProducts'
import { rules } from '../../env'
import { fmt } from '../../format'
import { printKept } from '../../fillKeeping'
import { findMotif } from '../../motifs'
import { QBtn, Sep } from '../quick/parts'
import type { ChosenOf, PlanSelection } from '../selection'
import { faceName } from '../wallDrawer/face'
import { withNeighbour } from './notes'
import { Colours, Motifs, MoveTools, type Content, type PillActions, type SecondFace } from './parts'
import { setTextilePost, type PostReason } from '../../../domain/textile/posts'
import { setFrameTee } from '../../../domain/textile/tees'


const ratioOf = (p: PillActions, id?: string | null) => findMotif(p.motifs, id ?? undefined)?.ratio ?? 0

/** Why a corner can only be a 194 (Byggeregler X7, X23), as the pill says it. */
const WHY: Record<PostReason, string> = {
  wall: 'ramme på vegg',
  oneSided: 'en side uten duk',
  height: 'ulik høyde',
  door: 'dørkarm',
  tee: 'rammer møtes',
}

/** Byggeregler X7, X23: the pill on a corner where textile walls end: a seamless 92LTX or a 194 post the frames end
 *  against. The choice is there only where a 92LTX may stand (two free-standing walls with textile on both faces, the
 *  same height; Bjørn 8.12.2026); elsewhere the pill says why it is a 194. */
export function freeCornerPill(p: PillActions, c: ChosenOf<'freeCorner'>): Content {
  const { at, post, forced, frameTee: tee } = c.corner
  const n = c.corner.ids.length
  // A T against a frame on a wall (X23, X11): split on a 194 by default, or the frame whole and the wall against it
  if (tee)
    return {
      name: tee.whole ? 'T mot ramme · rammen hel' : 'T mot ramme · stolpe 194',
      meta: tee.whole ? 'veggen står mot rammens flate' : 'rammen delt, alle tekstilspor nås',
      body: (
        <QBtn title={tee.whole ? 'Del rammen på en stolpe 194' : 'Hel ramme · veggen står mot rammens flate og stenger sporet der'} label={tee.whole ? 'Del rammen' : 'Hel ramme'} onClick={() => p.onEdit((x) => setFrameTee(x, tee.id, tee.end, !tee.whole))}>
          {tee.whole ? 'Del rammen' : 'Hel ramme'}
        </QBtn>
      ),
    }
  return {
    name: post ? (n > 2 ? 'Stolpe 194' : 'Hjørne · stolpe 194') : 'Hjørne · 92LTX',
    meta: forced ? (forced === 'tee' ? `${n} rammer møtes` : WHY[forced]) : post ? 'rammene står mot stolpen' : 'sømløs tekstil rundt hjørnet',
    body: forced ? null : (
      <QBtn title={post ? 'Sømløst hjørne · rammene deler en 92LTX' : 'Stolpe 194 · rammene står mot stolpen, fireveis kobling'} label={post ? '92LTX' : 'Stolpe 194'} onClick={() => p.onEdit((x) => setTextilePost(x, at, !post))}>
        {post ? 'Sømløst hjørne' : 'Stolpe 194'}
      </QBtn>
    ),
  }
}

export function foilPill(p: PillActions, c: ChosenOf<'foil'>, remove: () => void): Content {
  const F = c.foil
  return {
    name: F.full ? 'Print' : 'Dekal',
    meta: F.full ? 'hel plate' : `${fmt(F.width, 2)} m`,
    body: <Motifs motifs={p.motifs} value={F.motif ?? null} onPick={(m) => m && p.onEdit((x) => updateFoil(x, rules, F.id, { motif: m }, ratioOf(p, m)))} />,
    more: true,
    remove,
  }
}

export function wallPill(p: PillActions, c: ChosenOf<'wall'>, graphics: SecondFace): Content {
  const { v, onEdit, onSelect } = p
  const { wall: w, side: s } = c
  const stand = isStandWall(w)
  const room = w.room && v.rooms.find((r) => r.id === w.room!.id)
  const label = wallLabel(w)
  const L = wallLength(w)
  const tex = textilesOn(v, w.id, s)
  const ral = wallRal(v, w)
  const textile = () => {
    const r = addTextile(v, rules, w.id, s, L / 2, true)
    if (!r) return p.onToast('Ingen ledig veggflate på denne siden')
    onEdit(() => r.v)
    onSelect({ wallId: w.id, side: s, textileId: r.id })
  }
  /** The whole wall in a colour, as the drawer's paint bucket: printed plates on this face stay as they are. */
  const colour = (r: string) => {
    const x = paintWallFace(v, w.id, s, r)
    if (x.v !== v) onEdit(() => x.v)
    if (x.skipped) p.onToast(printKept(x.skipped))
  }
  const print = (m: string) => {
    if (!fillPlates(v, rules, w, s).length) return p.onToast('Ingen plate på denne siden kan ha print')
    onEdit((x) => printWall(x, rules, w.id, s, m, ratioOf(p, m)))
  }
  return {
    name: room ? `${roomName(room)} · vegg` : stand ? `${label} · standvegg` : innerWallName(w, rules),
    meta: withNeighbour(v, w.id, `${fmt(L, L % 1 ? 1 : 0)} m`),
    body: graphics.on ? (
      <>
        <Motifs motifs={p.motifs} value={undefined} onPick={(m) => m && print(m)} />
        <Sep />
        <QBtn title="Tilbake til farger" label="Farger" onClick={() => graphics.set(false)}>
          Farger
        </QBtn>
      </>
    ) : (
      <>
        {layerSwitch(v, w, p.selection, undefined, onSelect)}
        <Colours value={ral} title={(n) => `Hele veggen ${n}`} onPick={colour} />
        <Sep />
        {/* With textile walls on the wall the switch picks them; the button adds one on a face without */}
        {!tex.length && !isFence(w) && (
          <QBtn title="Legg til tekstilvegg på ledig flate" onClick={textile}>
            <i className="tex-thumb q-tex" />
            Tekstilvegg
          </QBtn>
        )}
        <QBtn title="Grafikk: print over hele siden" onClick={() => graphics.set(true)}>
          <ImageIcon size={15} />
          Grafikk
        </QBtn>
        {/* Byggeregel V7: an inner wall moves in 250 with Shift or Fin, as a free textile wall does */}
        {canMoveWall(w) && <MoveTools p={p} part={{ kind: 'wall', id: w.id }} />}
      </>
    ),
    more: true,
    remove: stand
      ? undefined
      : () => {
          onEdit((x) => eraseWalls(x, wallModules(w).map((m) => m.key)))
          onSelect({})
        },
    removeLabel: stand ? undefined : w.room ? 'Åpne siden' : 'Fjern veggen',
  }
}

/**
 * On a wall with textile walls on it: one button, its icon and where it goes («Tekstil», «Vegg»), that steps wall → the
 * textile on each face → wall (Bjørn 8.11.2026), so a click that took the wall for the textile, or the other way round,
 * is put right in one tap. The pill's name says which is chosen. Per face the textile over the selected one's middle,
 * else the face's first. Nothing on a wall without textile walls.
 */
export function layerSwitch(v: Variant, w: Wall, sel: PlanSelection, T: TextileWall | undefined, onSelect: (s: PlanSelection) => void): ReactNode {
  const mid = T ? T.from + T.width / 2 : null
  const onFace = faces(v, w).flatMap((s) => {
    const on = textilesOn(v, w.id, s)
    const t = (mid !== null && on.find((x) => x.from <= mid && x.from + x.width >= mid)) || on[0]
    return t ? [{ s, t }] : []
  })
  if (!onFace.length) return null
  const side = T ? sideOf(v, T) : sel.side
  // The wall, then each face's textile, round again
  const steps: PlanSelection[] = [{ wallId: w.id, side }, ...onFace.map(({ s, t }) => ({ wallId: w.id, side: s, textileId: t.id }))]
  const at = T ? steps.findIndex((x) => x.textileId === T.id) : 0
  const next = steps[(Math.max(0, at) + 1) % steps.length]
  const title = next.textileId ? `Velg tekstilveggen ${faceName(w, next.side!).toLowerCase()}` : 'Velg veggen'
  // Names where a tap goes, with an icon and text like «Fyll ledig vegg» (Bjørn 8.11.2026)
  const text = next.textileId ? (onFace.length > 1 ? `Tekstil ${faceName(w, next.side!).toLowerCase()}` : 'Tekstil') : 'Vegg'
  return (
    <>
      <QBtn title={title} label={title} onClick={() => onSelect(next)}>
        <Layers size={15} />
        {text}
      </QBtn>
      <Sep />
    </>
  )
}
