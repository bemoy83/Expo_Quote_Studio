// Drawer for a textile door (Byggeregel X21, Bjørn 16.12.2026): one drawer for the door and its header, laid out like
// the textile wall's (settings · the door seen straight on). Settings: the swing as on a Flex door (DoorSettings), the
// textile on the side shown (the same Duk section as a textile wall), the side switch and Roter. The drawing shows the
// jambs, the leaf on its hinges, the header and the door's own 194s on their foot plates; a click on the leaf or the
// header chooses that surface, so its textile is its own (as on a Flex door, DoorSurfacePanel).
import { ArrowLeftRight, DoorOpen, FlipHorizontal2, RotateCw } from 'lucide-react';
import { useRef } from 'react';
import type { TextileDoorBuild } from '../../../calc/textile/door';
import { canFlipTextileDoor, textileDoorRoom } from '../../../domain/doors';
import { leftOf, lengthOf, samePoint } from '../../../domain/geom';
import {
  doorSide,
  flipTextileDoor,
  flipTextileHinge,
  removeTextileDoor,
  setTextileDoorHeight,
  textileDoorHeight,
  type DoorAt,
} from '../../../domain/textile/door';
import { doorModule } from '../../../domain/textile/posts';
import { doorFaceOf, updateDoorFace, wholeDoorFace } from '../../../domain/textile/doorDecor';
import type { FaceKey } from '../../../domain/textile/free';
import type { DoorSurface, Motif, Variant } from '../../../domain/types';
import { doorOpening, RECIPES } from '../../../foga/recipes';
import { ALU_POST, BORDER_STRONG, FEET, INK, INK_MUTED, LAYER_COLOR } from '../../colors';
import { Button, Dim, IconButton, Section } from '../../controls';
import { floorBoxes, useGrunnlag } from '../../grunnlag';
import { fmt, mm } from '../../format';
import { findMotif } from '../../motifs';
import { useElementSize } from '../../useElementSize';
import { Chain } from './DimChain';
import { DIM_NEAR as NEAR, DIM_TOTAL as TOTAL } from './dims';
import { DrawerHead, FabricSection } from './drawerParts';
import { hintLine, REUSE_NOTE, textileDoorRemove, textileDoorWhere, toward } from './drawerText';
import { Raise, TextileFace } from './elevation';
import { useElevationGrips } from './elevationGrips';
import { WIRE_ROOM } from './raiseDrawing';
import { neighbourNotes, neighbourText, noteFor } from '../../../domain/neighbour';
import { beamNote } from '../../../calc/beams/beamLift';
import { fullTextileHeight } from '../../../domain/textile/inFrame';
import { planScale, sizePx } from './planScale';
import type { PlanSelection } from './selection';
import { turnTextileDoor } from './turn';
import { frame, MIN_VIEW } from './wallDrawer/elevationMeasure';
import type { End } from '../../../domain/ends';

interface Props {
  v: Variant;
  door: DoorAt;
  built: TextileDoorBuild;
  selection: PlanSelection;
  motifs: Motif[];
  onUpload: (f: File) => void;
  onSelect: (s: PlanSelection) => void;
  onEdit: (fn: (v: Variant) => Variant, history?: boolean) => void;
  onToast: (text: string) => void;
  onClose: () => void;
}

const SURFACE_NAME: Record<DoorSurface, string> = { leaf: 'dørblad', header: 'overstykke' };
const SURFACE_THE: Record<DoorSurface, string> = { leaf: 'dørbladet', header: 'overstykket' };

/** The heading's size over the drawing, screen px (as the textile wall's). */
const HEAD_FONT = 11.5;

export function TextileDoorDrawer(p: Props) {
  const { rules } = useGrunnlag();
  const { v, door: d, built: b, motifs } = p;
  const box = useRef<HTMLDivElement>(null);
  const size = useElementSize(box, true);
  // The grips are sized in screen px by the drawing's scale, known further down this render: read when they are drawn
  let pxNow = (n: number) => n;
  const { heightGrip } = useElevationGrips({ v, px: (n) => pxNow(n), onEdit: p.onEdit, onToast: p.onToast });
  const id = d.id;
  const face: FaceKey = p.selection.face ?? 'a';
  const part = p.selection.doorSurface;
  const select = (x: Partial<PlanSelection>) => p.onSelect({ textileDoorId: id, face, ...x });
  const remove = () => {
    p.onEdit((x) => removeTextileDoor(x, id));
    p.onClose();
  };

  // The textile shown in the settings: the surface chosen, else the whole door (the leaf's where they differ)
  const whole = wholeDoorFace(d.door, face);
  const shown = part ? doorFaceOf(d.door, face, part) : whole === 'mixed' ? doorFaceOf(d.door, face, 'leaf') : whole;
  const fill = shown?.fill ?? 'print';
  const setFace = (patch: Parameters<typeof updateDoorFace>[4]) => p.onEdit((x) => updateDoorFace(x, id, face, part, patch));
  const faceOf = (s: DoorSurface) => b.faces.find((x) => x.face === face && x.part === s);

  // Where it stands and which way it swings, said as on a Flex door
  const room = textileDoorRoom(v, id);
  const where = textileDoorWhere(room, d);
  const s = doorSide(d);
  const n = leftOf(d.dir);
  const swing = room ? (s === room.side ? 'inn i rommet' : 'ut av rommet') : toward([n[0] * s, n[1] * s]);
  // What each jamb is (X21, X23): a textile wall's end, a 194 or Flex post it shares, or a 194 of its own
  const jambOf = (at: End): string => {
    const j = d.jambs.find((x) => x.at === at);
    if (j) return j.corner ? 'tekstilvegg i hjørne' : 'tekstilvegg';
    const pt = at === 'from' ? d.door.from : d.door.to;
    if (d.own.some((q) => samePoint(q, pt, 0.06))) return 'egen 194';
    return 'stolpe';
  };
  const jambs = [...new Set([jambOf('from'), jambOf('to')])].join(' og ');

  // The drawing in metres: the door module from jamb centre to jamb centre, seen from the face shown; from face A the
  // door's from point is to the left, from face B it is mirrored (as the textile wall's drawing)
  const M = doorModule();
  const H = b.top / 1000;
  const x = (t: number) => (face === 'a' ? t : M - t);
  const e = (M - b.header.W / 1000) / 2;
  const leafX = (M - b.leaf.W / 1000) / 2;
  const leafY = H - (b.leaf.bottom + b.leaf.H) / 1000;
  const headerH = b.header.H / 1000;
  const hingeAt: End = (d.door.hinge ?? 1) === 1 ? 'from' : 'to';
  const hx = x(hingeAt === 'from' ? leafX : M - leafX);
  const inset = RECIPES.textileDoor.hinge.inset / 1000;
  const hinges = [leafY + inset, leafY + b.leaf.H / 1000 - inset];
  // Its own 194s stand on a foot plate (X23)
  const ownAt = b.own.map((o) => x(lengthOf({ from: o.p, to: d.door.from }) < lengthOf({ from: o.p, to: d.door.to }) ? 0 : M));
  // Over the standard top it hangs in wire where nothing holds it (X14, S9): mid header in line, at its own 194s alone
  const wires = (b.wireAt ?? []).map((a) => ({ x: x(e + a / 1000), len: 0 }));
  const view = frame(size, M, H, [], { chainOver: true, above: wires.length ? WIRE_ROOM : 0, minView: MIN_VIEW.wall });
  const sc = planScale(1 / view.u, {});
  const px = (n: number) => sizePx(sc, n);
  pxNow = px;
  // Each jamb as tall as what it is: a textile wall's end its wall, a 194 or Flex post the door (the header spans free
  // over a lower jamb, Bjørn 16.12.2026)
  const jambTop = (at: End) => {
    const j = d.jambs.find((q) => q.at === at);
    return j ? (j.run.height ?? fullTextileHeight()) : H;
  };
  const near = noteFor(neighbourNotes(v, rules), id);
  const beams = beamNote(v, rules, id);
  const PAD = 0.18;

  const surface = (s: DoorSurface, y: number, w: number, h: number, x0: number) => {
    const f = faceOf(s);
    const m = f?.fill === 'print' ? findMotif(motifs, f.motif ?? undefined) : undefined;
    const on = part === s;
    return (
      <g key={s} style={{ cursor: 'pointer' }} onClick={(ev) => (ev.stopPropagation(), select({ doorSurface: on ? undefined : s }))}>
        <TextileFace x={x0} y={y} w={w} h={h} m={m} fill={f?.fill ?? 'print'} u={view.u} />
        {/* Chosen as on a Flex door in the wall drawing (WallElevation) */}
        {on && <rect x={x0} y={y} width={w} height={h} fill={INK} fillOpacity={0.12} pointerEvents="none" />}
      </g>
    );
  };

  const title = `${b.pos}${part ? ` · ${SURFACE_NAME[part]}` : ''} · side ${face.toUpperCase()}`;
  const file = part ? faceOf(part) : undefined;

  return (
    <section className="wall-drawer drawer2" aria-label="Tekstildør sett forfra">
      <div className="wd-insp">
        <DrawerHead dot={LAYER_COLOR.textile} title={`Tekstildør ${b.pos}`} remove={{ label: textileDoorRemove(d), onClick: remove }} onClose={p.onClose} />
        <p className="wd-meta num">
          {[
            where,
            `åpning ${mm(doorOpening(RECIPES.textileDoor) / 1000)}`,
            `blad ${mm(b.leaf.W / 1000)} × ${mm(b.leaf.H / 1000)}`,
            `overstykke ${mm(b.header.W / 1000)} × ${mm(b.header.H / 1000)}`,
            b.standard ? 'standardsett' : `høyere enn standard · ${fmt(H, 2)} m`,
            b.wireAt?.length ? `${b.wireAt.length} vaier` : '',
            // The print file of the surface chosen, as on a textile wall
            file?.fill === 'print' ? `fil ${mm(file.pw / 1000)} × ${mm(file.ph / 1000)}` : '',
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <Section title="Mål">
          <div className="wd-dims">
            <Dim
              big
              label="Høyde"
              value={textileDoorHeight(d.door)}
              decimals={2}
              min={RECIPES.textileDoor.standardTop / 1000}
              max={rules.textile.maxHeight}
              onChange={(n) => p.onEdit((x) => setTextileDoorHeight(x, rules, id, n))}
            />
          </div>
        </Section>
        <hr className="set-rule" />
        <Section
          title="Slag"
          aside={swing}
          tools={
            <>
              {canFlipTextileDoor(v, id, floorBoxes) && (
                <IconButton icon={FlipHorizontal2} label="Snu slagretning" size={15} onClick={() => p.onEdit((x) => flipTextileDoor(x, id))} />
              )}
              <IconButton icon={ArrowLeftRight} label="Bytt hengselside" size={15} onClick={() => p.onEdit((x) => flipTextileHinge(x, id))} />
            </>
          }
        />
        <hr className="set-rule" />
        <FabricSection
          value={fill}
          onChange={(f) => setFace({ fill: f })}
          motifs={motifs}
          motif={whole === 'mixed' && !part ? undefined : shown?.motif}
          onPick={(m) => setFace({ motif: m })}
          onUpload={p.onUpload}
        />
        <div className="wd-foot">
          <Section
            title="Side"
            aside={face.toUpperCase()}
            tools={
              <IconButton
                icon={FlipHorizontal2}
                label={`Vis side ${face === 'a' ? 'B' : 'A'}`}
                size={15}
                onClick={() => select({ face: face === 'a' ? 'b' : 'a' })}
              />
            }
          />
          <div className="wd-actions">
            {part && (
              <Button
                variant="ghost"
                icon={DoorOpen}
                title="Duken gjelder hele døren igjen: blad og overstykke"
                onClick={() => select({ doorSurface: undefined })}
              >
                Hele døren
              </Button>
            )}
            <Button variant="ghost" icon={RotateCw} title="Roter 90° om midten (R)" onClick={() => turnTextileDoor(p, id)}>
              Roter
            </Button>
          </div>
        </div>
      </div>

      <div className="wd-view">
        <div ref={box} className="wd-fit">
          <svg
            className="wd-svg"
            viewBox={view.viewBox}
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label={`Tekstildør ${b.pos} side ${face.toUpperCase()}`}
            onClick={() => part && select({ doorSurface: undefined })}
          >
            {surface('header', 0, b.header.W / 1000, headerH, e)}
            {surface('leaf', leafY, b.leaf.W / 1000, b.leaf.H / 1000, leafX)}
            {/* The jambs: the uprights the leaf hangs on and the header is bolted to, centred on the door's points */}
            {(['from', 'to'] as const).map((at) => {
              const cx = x(at === 'from' ? 0 : M);
              const jt = Math.min(jambTop(at), H + 1);
              return <rect key={at} x={cx - 0.02} y={H - jt} width={0.04} height={jt} fill={ALU_POST} />;
            })}
            {wires.length > 0 && <Raise felts={[]} posts={[]} wires={wires} x={() => 0} />}
            {/* Hinges 400 on the jamb side of the leaf */}
            {hinges.map((hy) => (
              <rect key={`h${hy}`} x={hx - 0.012} y={hy - 0.04} width={0.024} height={0.08} fill={INK_MUTED} />
            ))}
            {ownAt.map((fx, i) => (
              <rect key={`f${i}`} x={fx - 0.04} y={H} width={0.08} height={0.03} fill={FEET} />
            ))}
            <line x1={-PAD} y1={H + 0.03} x2={M + PAD} y2={H + 0.03} stroke={BORDER_STRONG} strokeWidth={0.01} />
            <g pointerEvents="none">
              <text x={M / 2} y={view.top + px(14)} textAnchor="middle" style={{ font: `500 ${px(HEAD_FONT)}px var(--font-ui)`, fill: INK_MUTED }}>
                {title}
              </text>
              <Chain sc={sc} axis="x" at={H + px(NEAR)} ts={[leafX, M - leafX]} dir={1} suffix="blad" />
              <Chain sc={sc} axis="x" at={H + px(TOTAL)} ts={[e, M - e]} dir={1} />
              <Chain sc={sc} axis="y" at={-px(NEAR)} ts={[0, headerH, H]} dir={-1} />
              <Chain sc={sc} axis="y" at={-px(TOTAL)} ts={[0, H]} dir={-1} />
            </g>
            {heightGrip({ what: 'textileDoor', id }, M / 2, 0)}
          </svg>
        </div>
      </div>
      <div className="wd-hint">
        {hintLine(
          near && neighbourText(near),
          beams,
          fill === 'reuse' && REUSE_NOTE,
          part ? `Duken gjelder bare ${SURFACE_THE[part]} · trykk igjen for hele døren` : 'Trykk på dørbladet eller overstykket for å gi det egen duk',
          `slår ${swing} · karm: ${jambs}`,
          'Dra døren i planen for å flytte den',
          'Delete fjerner',
        )}
      </div>
    </section>
  );
}
