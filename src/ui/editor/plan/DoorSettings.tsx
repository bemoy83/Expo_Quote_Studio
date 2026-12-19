// Door settings in the wall drawer: a door or curtain chosen in the plan, 3D or the wall drawing. Door or curtain,
// swing and hinge side, a curtain's fabric (sort, grå, blå: a curtain is no surface, Bjørn 18.11.2026). A door's colour
// and print are on its surfaces, the header and the leaf, chosen in the drawing (DoorSurfacePanel). The wall drawer shows these in its settings column, the
// mini plan (DoorMap) in the middle to move the door, and the door in its wall in the drawing.
import type { ReactNode } from 'react';
import { ArrowLeftRight, FlipHorizontal2 } from 'lucide-react';
import { fabricOf } from '../../../catalog/lookup';
import { canFlipDoor, doorRal, doorSwing, flipHinge, flipSwing, openingRoom, setCurtainFabric, setOpeningProduct, sideName } from '../../../domain/doors';
import { wallDirection, wallLength } from '../../../domain/grid';
import { roomName, roomSize } from '../../../domain/rooms';
import { roomSideOf } from '../../../domain/areas';
import { moduleEnds } from '../../../domain/grid';
import type { Opening, Point, Variant, Wall } from '../../../domain/types';
import { isPerimeterWall, isStandWall } from '../../../domain/walls';
import { LAYER_COLOR } from '../../colors';
import { FlatChoice, IconButton, Section } from '../../controls';
import { floorBoxes, openingProducts, plateColor, productOf, useGrunnlag } from '../../grunnlag';
import { fmt } from '../../format';
import { DrawerHead } from './drawerParts';
import { toward } from './drawerText';
import { Sw } from './quick/parts';
import { fabricSwatches } from './swatches';

interface Props {
  v: Variant;
  o: Opening;
  w: Wall;
  onEdit: (fn: (v: Variant) => Variant) => void;
  /** Turn the door back into a wall plate. */
  onRemove: () => void;
  onClose: () => void;
  /** Header buttons beside delete and close (the wall drawer's face switch). */
  children?: ReactNode;
}

export function DoorSettings({ v, o, w, onEdit, onRemove, onClose, children }: Props) {
  const { rules } = useGrunnlag();
  const product = productOf(o.product);
  const door = product?.opening === 'door';
  const room = openingRoom(v, o);
  const [dx, dy] = wallDirection(w);
  const s = doorSwing(v.stand, w, o);
  const n: Point = [-dy * s, dx * s];
  // Out of the room: the side of the wall it is not on
  const away = room ? (roomSideOf(room, ...moduleEnds(w, o.module)) === 1 ? -1 : 1) : 1;
  const out: Point = [-dy * away, dx * away];
  const ral = doorRal(v, o);
  const fabric = fabricOf(product, o.fabric);

  const where = room
    ? `${roomName(room.room)} ${roomSize(room.area)} · ${sideName(out).toLowerCase()}`
    : isStandWall(w)
      ? 'Standvegg'
      : `Innervegg ${fmt(wallLength(w), 2)} m`;
  const swing = isPerimeterWall(v.stand, w) ? 'inn i standen' : room ? (s === away ? 'ut av rommet' : 'inn i rommet') : toward(n);

  return (
    <>
      <DrawerHead
        dot={door ? plateColor(ral) : LAYER_COLOR.walls}
        title={door ? 'Dør' : 'Forheng'}
        remove={{
          label: 'Gjør om til vegg (Delete)',
          onClick: onRemove,
        }}
        onClose={onClose}
      >
        {children}
      </DrawerHead>
      <p className="wd-meta num">
        {where} ·{' '}
        {door
          ? `blad ${fmt(rules.door.swing * 100, 0)} × ${fmt(rules.door.height * 100, 0)} cm`
          : `åpning ${fmt((rules.wall.span.max - rules.wall.post) * 1000, 0)} mm`}
      </p>
      <Section title="Type">
        <FlatChoice<string>
          label="Type"
          value={o.product}
          onChange={(a) => onEdit((x) => setOpeningProduct(x, o.id, a))}
          options={openingProducts().map((x) => ({ value: x.variants[0].artnr, label: x.opening === 'door' ? 'Dør' : 'Forheng' }))}
        />
      </Section>
      {!door && product?.fabrics && fabric && (
        <Section title="Stoff" aside={fabric.name.toLowerCase()}>
          <div className="stand-swatches">
            {fabricSwatches(
              product.fabrics,
              fabric.key,
              (n) => `Forheng ${n}`,
              (f) => f !== fabric.key && onEdit((x) => setCurtainFabric(x, o.id, f)),
            ).map(({ key, ...x }) => (
              <Sw key={key} {...x} />
            ))}
          </div>
        </Section>
      )}
      {door && (
        <Section
          title="Slag"
          aside={swing}
          tools={
            <>
              {canFlipDoor(v, w, o, floorBoxes) && (
                <IconButton icon={FlipHorizontal2} label="Snu slagretning" size={15} onClick={() => onEdit((x) => flipSwing(x, o.id, floorBoxes))} />
              )}
              <IconButton icon={ArrowLeftRight} label="Bytt hengselside" size={15} onClick={() => onEdit((x) => flipHinge(x, o.id))} />
            </>
          }
        />
      )}
    </>
  );
}
