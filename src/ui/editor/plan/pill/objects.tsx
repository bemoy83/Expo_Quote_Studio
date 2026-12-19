// The pill on what stands on the floor: a room, a drawn takdrager, furniture, a counter and a frittstående tekstilvegg
// (docs/pille-og-skuff.md).
import { Move, MoveHorizontal, MoveVertical, RotateCw, Unlink } from 'lucide-react';
import { nameRoom, ROOM_LABELS, roomName, roomSize } from '../../../../domain/rooms';
import { roomProfile } from '../../../../domain/areas';
import { counterRal, loosenObject, objectFootprint, setMembers, setObjectProduct } from '../../../../domain/objects';
import { paintCounter } from '../../../../domain/paint';
import { podiumHeights } from '../../../../domain/podiums';
import { counterName, current } from '../../../grunnlag';
import { mm } from '../../../format';
import { objectFamily } from '../../objectFamily';
import { FinBtn, QBtn, Sep, Sw, TextileSteps } from '../quick/parts';
import type { ChosenOf } from '../selection';
import { turnObject } from '../turn';
import { Colours, type Content, type PillActions } from './parts';
import { isPodium } from '../../../../domain/types';

/** A room (Byggeregel R1): its name, one of the room names, the steps for its grips (R5, R8: Fin for a room with a Flex
 *  door, Fin and Fri for one with a textile door), and Delete takes it with the walls only it has (R4). */
export function roomPill(p: PillActions, c: ChosenOf<'room'>, remove: () => void): Content {
  const { room, area } = c.at;
  const name = roomName(room);
  const textile = roomProfile(c.at) === 'textile';
  return {
    name,
    meta: roomSize(area),
    body: (
      <>
        {ROOM_LABELS.map((l) => (
          <QBtn key={l} on={name === l} setting title={`Kall rommet ${l.toLowerCase()}`} onClick={() => p.onEdit((x) => nameRoom(x, room.id, l))}>
            {l}
          </QBtn>
        ))}
        <Sep />
        {textile ? (
          <TextileSteps what="room" />
        ) : (
          <FinBtn
            title={{
              on: 'Dra flytter og strekker rommet i 250 · trykk for hele meter igjen',
              off: 'Flytt og strekk rommet i 250, utenfor meterrasteret · på desktop også Shift + dra',
            }}
          >
            <Move size={15} />
          </FinBtn>
        )}
      </>
    ),
    remove,
    removeLabel: 'Fjern rommet med veggene bare det har (Delete)',
  };
}

export function beamPill(_p: PillActions, c: ChosenOf<'beam'>, remove: () => void): Content {
  const b = c.beam;
  // «Fin» (ui/editor/fine.tsx): drags move it across in 50 mm steps, off the 1 m grid, as Shift + drag on desktop (Byggeregel T15)
  const Across = b.from[1] === b.to[1] ? MoveVertical : MoveHorizontal;
  return {
    name: 'Takdrager',
    meta: mm(Math.abs(b.to[0] - b.from[0]) + Math.abs(b.to[1] - b.from[1])),
    body: (
      <FinBtn
        title={{
          on: 'Dra flytter i 50 mm-steg på tvers · trykk for hele meter igjen',
          off: 'Flytt på tvers i 50 mm-steg, utenfor meterrasteret · på desktop også Shift + dra',
        }}
      >
        <Across size={15} />
      </FinBtn>
    ),
    remove,
  };
}

export function objectPill(p: PillActions, c: ChosenOf<'object'>, remove: () => void): Content {
  const { v, onEdit } = p;
  const o = c.object;
  const f = current().idx.byArtnr.get(o.product);
  const fp = objectFootprint(current().place, o);
  const family = objectFamily(o.product);
  // Disker og podier: «Disk» or «Podie» by its shape, as on the quote (Byggeregel K13)
  const name = isPodium(o) ? counterName(o) : (family.find((x) => x.artnr === o.product)?.name ?? f?.product.name ?? 'Møbel');
  // A piece of a furniture set moves and turns with its set until it is loosened (docs/pille-og-skuff.md, Møbel)
  const set = o.set ? setMembers(v, o).length : 0;
  const turns = (fp && !fp.round) || set > 1;
  return {
    name,
    meta:
      set > 1
        ? `i sett med ${set - 1} til`
        : fp
          ? `${fp.round ? `ø ${mm(fp.w)}` : `${mm(fp.w)} × ${mm(fp.d)}`}${
              isPodium(o)
                ? ` · H ${podiumHeights(o)
                    .map((x) => mm(x / 1000))
                    .join('/')}`
                : ''
            }${o.rot ? ` · ${o.rot}°` : ''}`
          : undefined,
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
                if (x.artnr === o.product) return;
                const next = setObjectProduct(v, current().place, o.id, x.artnr);
                if (!next) return p.onToast(`Ikke plass til ${x.name.toLowerCase()} her`);
                onEdit(() => next);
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
    more: isPodium(o),
    remove,
    ...(set > 1 && { removeLabel: 'Slett settet (Delete)' }),
  };
}
