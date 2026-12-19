// The pill on a door or curtain: door or curtain, swing and hinge, the leaf's colour or the curtain's; remove makes it
// wall again
// (docs/pille-og-skuff.md).
import { ArrowLeftRight, Blinds, DoorClosed, FlipHorizontal2, RotateCw } from 'lucide-react';
import { fabricOf, shortName } from '../../../../catalog/lookup';
import {
  canFlipDoor,
  canFlipTextileDoor,
  doorFace,
  doorRal,
  flipHinge,
  flipSwing,
  openingRoom,
  setCurtainFabric,
  setOpeningProduct,
  textileDoorRoom,
} from '../../../../domain/doors';
import { paintLeaf } from '../../../../domain/paint';
import { roomName } from '../../../../domain/rooms';
import { isStandWall } from '../../../../domain/walls';
import { current, floorBoxes, openingProducts, productOf } from '../../../grunnlag';
import { flipTextileDoor, flipTextileHinge } from '../../../../domain/textile/door';
import { updateDoorFace, wholeDoorFace } from '../../../../domain/textile/doorDecor';
import { turnTextileDoor } from '../turn';
import { textileDoorRemove, textileDoorWhere } from '../drawerText';
import { mm } from '../../../format';
import { QBtn, Sep, Sw } from '../quick/parts';
import { fabricSwatches } from '../swatches';
import type { Chosen } from '../selection';
import { Colours, Motifs, type Content, type PillActions } from './parts';

export function doorPill(p: PillActions, c: Extract<Chosen, { kind: 'opening' }>, remove: () => void): Content {
  const { v, onEdit } = p;
  const { opening: o, wall: w } = c;
  const product = productOf(o.product);
  const door = product?.opening === 'door';
  const room = openingRoom(v, o);
  const where = room ? roomName(room.room).toLowerCase() : isStandWall(w) ? 'standvegg' : 'innervegg';
  const ral = doorRal(v, o);
  const fabric = fabricOf(product, o.fabric);
  return {
    name: product?.name ?? (door ? 'Dør' : 'Forheng'),
    meta: `${where} · ${door ? mm(current().rules.door.swing) : mm(current().rules.wall.span.max - current().rules.wall.post)}`,
    body: (
      <>
        {openingProducts().map((x) => {
          const a = x.variants[0].artnr;
          return (
            <QBtn
              key={x.id}
              setting
              on={o.product === a}
              title={x.name}
              label={shortName(x)}
              onClick={() => o.product !== a && onEdit((y) => setOpeningProduct(y, o.id, a))}
            >
              {x.opening === 'door' ? <DoorClosed size={15} /> : <Blinds size={15} />}
              {shortName(x)}
            </QBtn>
          );
        })}
        {door && (
          <>
            <Sep />
            {canFlipDoor(v, w, o, floorBoxes) && (
              <QBtn title="Snu slagretning" label="Snu slag" onClick={() => onEdit((y) => flipSwing(y, o.id, floorBoxes))}>
                <FlipHorizontal2 size={15} />
              </QBtn>
            )}
            <QBtn title="Bytt hengselside" label="Snu hengsel" onClick={() => onEdit((y) => flipHinge(y, o.id))}>
              <ArrowLeftRight size={15} />
            </QBtn>
            <Sep />
            {/* The leaf is what is chosen, so the last stroke wins: its print on the face shown comes off */}
            <Colours value={ral} title={(n) => `Dørblad ${n}`} onPick={(r) => onEdit((y) => paintLeaf(y, o.id, p.selection.side ?? doorFace(v, w, o), r))} />
          </>
        )}
        {!door && product?.fabrics && fabric && (
          <>
            <Sep />
            {fabricSwatches(
              product.fabrics,
              fabric.key,
              (n) => `Forheng ${n}`,
              (f) => f !== fabric.key && onEdit((y) => setCurtainFabric(y, o.id, f)),
            ).map(({ key, ...x }) => (
              <Sw key={key} {...x} />
            ))}
          </>
        )}
      </>
    ),
    more: true,
    remove,
    removeLabel: 'Gjør om til vegg (Delete)',
  };
}

/**
 * The pill on a textile door (Byggeregel X21), built as the textile wall's (Bjørn 16.12.2026): name and where it stands,
 * the motif on the side clicked (leaf and header alike), swing and hinge as on a Flex door, from the same door block
 * (D7: «Snu slag» only when the other side has free floor), Roter as a textile wall, and Detaljer; remove fills the
 * opening with textile again.
 */
export function textileDoorPill(p: PillActions, c: Extract<Chosen, { kind: 'textileDoor' }>, remove: () => void): Content {
  const { v, onEdit } = p;
  const { door: d, face } = c;
  const id = d.id;
  const built = p.res.production.doors.find((x) => x.id === id);
  const room = textileDoorRoom(v, id);
  const whole = wholeDoorFace(d.door, face);
  // The motif shown as chosen only when leaf and header carry the same print
  const motif = whole === 'mixed' || whole?.fill ? undefined : (whole?.motif ?? null);
  // As short as the textile wall's: where it stands (its room, else in a wall or alone) and the side; sizes in the drawer
  const meta = [built?.pos, textileDoorWhere(room, d).toLowerCase(), `side ${face.toUpperCase()}`].filter(Boolean).join(' · ');
  return {
    name: 'Tekstildør',
    meta,
    body: (
      <>
        <Motifs motifs={p.motifs} value={motif} onPick={(m) => onEdit((y) => updateDoorFace(y, id, face, undefined, { motif: m }))} />
        <Sep />
        {canFlipTextileDoor(v, id, floorBoxes) && (
          <QBtn title="Snu slagretning" label="Snu slag" onClick={() => onEdit((y) => flipTextileDoor(y, id))}>
            <FlipHorizontal2 size={15} />
          </QBtn>
        )}
        <QBtn title="Bytt hengselside" label="Snu hengsel" onClick={() => onEdit((y) => flipTextileHinge(y, id))}>
          <ArrowLeftRight size={15} />
        </QBtn>
        <Sep />
        <QBtn title="Roter 90° om midten (R)" label="Roter" onClick={() => turnTextileDoor(p, id)}>
          <RotateCw size={15} />
        </QBtn>
      </>
    ),
    more: true,
    remove,
    removeLabel: textileDoorRemove(d),
  };
}
