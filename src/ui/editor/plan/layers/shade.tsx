// A shade of ink over one thing in the plan, at its own width, so a wall's mark never covers the textile beside it:
// what a click would choose (PickLayer.tsx) and what a kalkyle line prices (MarkLayer.tsx).
import { roomById } from '../../../../domain/areas';
import type { ReactNode } from 'react';
import { foilSpan } from '../../../../domain/decor';
import { faceSegment, sideOf } from '../../../../domain/faces';
import { laneAt } from '../../../../domain/floor/edit';
import { fillTilesOf } from '../../../../domain/floor/rollFill';
import { CELL } from '../../../../domain/grid';
import { objectBoxes } from '../../../../domain/objects';
import { shelfBox, shelvesOf } from '../../../../domain/shelves/model';
import { wallTextiles } from '../../../../domain/textile/mounts';
import type { Point, Variant } from '../../../../domain/types';
import type { BuiltModule } from '../../../../domain/walls';
import { INK } from '../../../colors';
import { current } from '../../../grunnlag';
import type { PlanScale } from '../planScale';
import { beamBody, printBand, printOffset, textileOffset, textileWidth, wallWidth } from '../planStyle';
import type { PlanSelection } from '../selection';

/** The shade over what `picked` names, at `opacity`; null when it names nothing in the plan. */
export function shadeOf(v: Variant, mods: readonly BuiltModule[], sc: PlanScale, picked: PlanSelection, opacity: number): ReactNode {
  const band = (a: Point, b: Point, width: number) => <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={INK} strokeOpacity={opacity} strokeWidth={width} />;
  const cells = (ts: { i: number; j: number; w: number; h: number }[]) =>
    ts.map((t) => <rect key={`${t.i},${t.j}`} x={t.i * CELL} y={t.j * CELL} width={t.w * CELL} height={t.h * CELL} fill={INK} fillOpacity={opacity / 2} />);
  // A door or curtain: its module of the wall
  const om = picked.openingId ? mods.find((m) => m.opening?.id === picked.openingId) : undefined;
  if (om) return band(om.a, om.b, wallWidth(sc));
  const ib = picked.beamId ? (v.innerBeams ?? []).find((b) => b.id === picked.beamId) : undefined;
  if (ib) return band(ib.from, ib.to, beamBody(sc, current().rules.beam.thickness));
  // Engangsteppe: the whole fill, or the lane on its own
  if (picked.fill) return cells(fillTilesOf(v, picked.fill));
  const lane = picked.lane ? laneAt(v, picked.lane.i, picked.lane.j) : undefined;
  if (lane) return cells([lane]);
  const t = picked.textileId ? wallTextiles(v).find((x) => x.id === picked.textileId) : undefined;
  const tw = t && v.walls.find((w) => w.id === t.wallId);
  if (t && tw) {
    const [a, b] = faceSegment(tw, sideOf(v, t), t.from, t.from + t.width, textileOffset(sc));
    return band(a, b, textileWidth(sc));
  }
  const ft = picked.textileId ? v.textiles.find((x) => x.id === picked.textileId) : undefined;
  if (ft) return band(ft.from, ft.to, textileWidth(sc));
  const sh = picked.shelfId ? shelvesOf(v).find((x) => x.id === picked.shelfId) : undefined;
  const sb = sh && shelfBox(v, current().rules, sh);
  if (sb) return <rect x={sb.x0} y={sb.y0} width={sb.x1 - sb.x0} height={sb.y1 - sb.y0} fill={INK} fillOpacity={opacity} />;
  const o = picked.objectId ? v.objects.find((x) => x.id === picked.objectId) : undefined;
  // One shade over what it covers (an L's pieces overlap in the corner)
  const boxes = o ? objectBoxes(current().place, o) : [];
  if (boxes.length)
    return (
      <g opacity={opacity}>
        {boxes.map((r, i) => (
          <rect key={i} x={r.x0} y={r.y0} width={r.x1 - r.x0} height={r.y1 - r.y0} fill={INK} />
        ))}
      </g>
    );
  // Print or decal: the band on the face it is on
  const f = picked.foilId ? v.foils.find((x) => x.id === picked.foilId) : undefined;
  const fw = f && v.walls.find((x) => x.id === f.wallId);
  if (f && fw) {
    const [from, to] = foilSpan(v, current().rules, f);
    const [a, b] = faceSegment(fw, sideOf(v, f), from, to, printOffset(sc));
    return band(a, b, printBand(sc));
  }
  const room = roomById(v, picked.roomId);
  if (room) return <polygon points={room.area.outline.map((p) => p.join(',')).join(' ')} fill={INK} fillOpacity={opacity / 2} />;
  const w = picked.wallId ? v.walls.find((x) => x.id === picked.wallId) : undefined;
  if (w) return band(w.from, w.to, wallWidth(sc));
  return null;
}
