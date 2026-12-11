// The pill on what stands on the floor: a room, a drawn takdrager, furniture, a counter and a frittstående tekstilvegg
// (docs/pille-og-skuff.md).
import { Move, MoveHorizontal, MoveVertical, RotateCw, Unlink } from 'lucide-react'
import { ROOM_LABELS, roomName, roomSize } from '../../../domain/rooms'
import { nameTextileRoom, textileRoomName } from '../../../domain/textile/rooms'
import { counterRal, loosenObject, objectFootprint, setMembers, setObjectProduct } from '../../../domain/objects'
import { paintCounter } from '../../../domain/paint'
import { podiumHeights } from '../../../domain/podiums'
import { counterName, idx, place } from '../../env'
import { mm } from '../../format'
import { objectFamily } from '../../objectFamily'
import { FinBtn, QBtn, Sep, Sw, TextileSteps } from '../quick/parts'
import type { ChosenOf } from '../selection'
import { turnObject } from '../turn'
import { Colours, type Content, type PillActions } from './parts'


/** A room: «Fin» (ui/fine.tsx) makes its drags move and stretch it in 250, as Shift + drag on desktop (Byggeregel R5). */
export function roomPill(_p: PillActions, c: ChosenOf<'room'>, remove: () => void): Content {
  const r = c.room
  return {
    name: roomName(r),
    meta: roomSize(r),
    body: (
      <FinBtn title={{ on: 'Dra flytter og strekker rommet i 250 · trykk for hele meter igjen', off: 'Flytt og strekk rommet i 250, utenfor meterrasteret · på desktop også Shift + dra' }}>
        <Move size={15} />
      </FinBtn>
    ),
    remove,
  }
}

/** A room of textile walls (Byggeregel X22): its name, one of the room names, Fin and Fri for its grips (R8), and
 *  Delete takes it with its walls. A drag on its floor moves it with its walls (M2). */
export function textileRoomPill(p: PillActions, c: ChosenOf<'textileRoom'>, remove: () => void): Content {
  const { room, area } = c.at
  const name = textileRoomName(room)
  return {
    name,
    meta: `tekstil · ${roomSize({ outline: area.outline })}`,
    body: (
      <>
        {ROOM_LABELS.map((l) => (
          <QBtn key={l} on={name === l} setting title={`Kall rommet ${l.toLowerCase()}`} onClick={() => p.onEdit((x) => nameTextileRoom(x, room.id, l))}>
            {l}
          </QBtn>
        ))}
        <Sep />
        <TextileSteps what="room" />
      </>
    ),
    remove,
    removeLabel: 'Fjern rommet med tekstilveggene (Delete)',
  }
}

export function beamPill(_p: PillActions, c: ChosenOf<'beam'>, remove: () => void): Content {
  const b = c.beam
  // «Fin» (ui/fine.tsx): drags move it across in 50 mm steps, off the 1 m grid, as Shift + drag on desktop (Byggeregel T15)
  const Across = b.from[1] === b.to[1] ? MoveVertical : MoveHorizontal
  return {
    name: 'Takdrager',
    meta: mm(Math.abs(b.to[0] - b.from[0]) + Math.abs(b.to[1] - b.from[1])),
    body: (
      <FinBtn title={{ on: 'Dra flytter i 50 mm-steg på tvers · trykk for hele meter igjen', off: 'Flytt på tvers i 50 mm-steg, utenfor meterrasteret · på desktop også Shift + dra' }}>
        <Across size={15} />
      </FinBtn>
    ),
    remove,
  }
}

export function objectPill(p: PillActions, c: ChosenOf<'object'>, remove: () => void): Content {
  const { v, onEdit } = p
  const o = c.object
  const f = idx.byArtnr.get(o.product)
  const fp = objectFootprint(place, o)
  const family = objectFamily(o.product)
  // Disker og podier: «Disk» or «Podie» by its shape, as on the quote (Byggeregel K13)
  const name = o.sections ? counterName(o) : (family.find((x) => x.artnr === o.product)?.name ?? f?.product.name ?? 'Møbel')
  // A piece of a furniture set moves and turns with its set until it is loosened (Bjørn 14.11.2026)
  const set = o.set ? setMembers(v, o).length : 0
  const turns = (fp && !fp.round) || set > 1
  return {
    name,
    meta: set > 1 ? `i sett med ${set - 1} til` : fp ? `${fp.round ? `ø ${mm(fp.w)}` : `${mm(fp.w)} × ${mm(fp.d)}`}${o.sections ? ` · H ${podiumHeights(o).map((x) => mm(x / 1000)).join('/')}` : ''}${o.rot ? ` · ${o.rot}°` : ''}` : undefined,
    body: (
      <>
        {/* A counter's plates in the wall colours, as on a wall (Byggeregel K6): the whole counter, a printed plate stays as it is */}
        {f?.product.counter && (
          <>
            <Colours value={counterRal(o)} title={(n) => `Disken ${n}`} onPick={(r) => onEdit((x) => paintCounter(x, o.id, r).v)} />
            {!fp?.round && <Sep />}
          </>
        )}
        {family.length > 1 &&
          family.map((x) => (
            <Sw
              key={x.artnr}
              color={x.color}
              title={x.name}
              on={x.artnr === o.product}
              onClick={() => {
                if (x.artnr === o.product) return
                const next = setObjectProduct(v, place, o.id, x.artnr)
                if (!next) return p.onToast(`Ikke plass til ${x.name.toLowerCase()} her`)
                onEdit(() => next)
              }}
            />
          ))}
        {family.length > 1 && turns && <Sep />}
        {turns && (
          <QBtn title={set > 1 ? 'Roter settet 90° om midten (R)' : 'Roter 90° (R)'} label="Roter" onClick={() => turnObject(p, o.id)}>
            <RotateCw size={15} />
          </QBtn>
        )}
        {set > 1 && (
          <QBtn title="Løsne fra settet · flyttes og roteres for seg" label="Løsne" onClick={() => onEdit((x) => loosenObject(x, o.id))}>
            <Unlink size={15} />
            Løsne
          </QBtn>
        )}
      </>
    ),
    // Disker og podier has a drawer: its sides, one at a time (trinn 2)
    more: !!o.sections,
    remove,
    ...(set > 1 && { removeLabel: 'Slett settet (Delete)' }),
  }
}
