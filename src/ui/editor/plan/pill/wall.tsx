// The pill on a wall and on a frame or decal on it (docs/pille-og-skuff.md): the wall's colour, print and a textile wall;
// the frame's motif and Fyll ledig vegg; the decal's motif. On a wall with textile walls one button steps between them.
import { Image as ImageIcon, Layers, Link, Unlink } from 'lucide-react';
import type { ReactNode } from 'react';
import { updateFoil } from '../../../../domain/decor';
import { canMoveWall, eraseWalls } from '../../../../domain/edit';
import { faces, sideOf } from '../../../../domain/faces';
import { wallLength, wallModules } from '../../../../domain/grid';
import { wallRal } from '../../../../domain/plateDecor';
import { paintWallFace } from '../../../../domain/paint';
import { fillPlates, printWall } from '../../../../domain/print';
import { roomName } from '../../../../domain/rooms';
import { onRim, rooms } from '../../../../domain/areas';
import { addTextile, textilesOn } from '../../../../domain/textile/inFrame';
import type { TextileWall, Variant, Wall } from '../../../../domain/types';
import { isStandWall, wallLabel } from '../../../../domain/walls';
import { innerWallName, isFence } from '../../../../domain/wallProducts';
import { current } from '../../../grunnlag';
import { fmt } from '../../../format';
import { printKept } from '../../fillKeeping';
import { findMotif } from '../../../motifs';
import { QBtn, Sep } from '../quick/parts';
import type { ChosenOf, PlanSelection } from '../selection';
import { faceName } from '../wallDrawer/face';
import { withNeighbour } from './notes';
import { Colours, Motifs, MoveTools, type Content, type PillActions, type SecondFace } from './parts';
import { type PostReason } from '../../../../domain/textile/posts';
import { setLoose } from '../../../../domain/textile/cornerJoin';
import { loosenCorner } from '../../../../calc/textile/loosen';

const ratioOf = (p: PillActions, id?: string | null) => findMotif(p.motifs, id ?? undefined)?.ratio ?? 0;

/** Why a corner can only be a 194 (Byggeregler X7, X23), as the pill says it. */
const WHY: Record<PostReason, string> = {
  inside: 'hjørnet ses bare innenfra',
  height: 'ulik høyde',
  door: 'dørkarm',
  tee: 'rammer møtes',
};

/** Byggeregler X7, X23, X24: the pill on a point where textile walls are coupled. The engine chooses what stands there
 *  (a seamless 92LTX or a 194 the frames end against) and the pill says why; its one switch lets the coupling go
 *  («Løs opp»: one frame stands against the other's face) or makes it again (X24). */
export function freeCornerPill(p: PillActions, c: ChosenOf<'freeCorner'>): Content {
  const { post, forced, loose, canLoose } = c.corner;
  const n = c.corner.ids.length;
  return {
    name: loose ? 'Løst opp' : post ? (n > 2 ? 'Stolpe 194' : 'Hjørne · stolpe 194') : 'Hjørne · 92LTX',
    meta: loose
      ? 'rammen står mot den andres flate'
      : forced
        ? forced === 'tee'
          ? `${n} rammer møtes`
          : WHY[forced]
        : post
          ? 'rammene står mot stolpen'
          : 'sømløs tekstil rundt hjørnet',
    body: canLoose ? (
      <QBtn
        title={loose ? 'Koble · rammene kobles i hjørnet igjen' : 'Løs opp · ingen kobling, rammen står mot den andres flate og stenger sporet der'}
        label={loose ? 'Koble' : 'Løs opp'}
        onClick={() => p.onEdit((x) => (loose ? setLoose(x, c.corner, false) : loosenCorner(x, current().rules, c.corner)))}
      >
        {loose ? <Link size={15} /> : <Unlink size={15} />}
        {loose ? 'Koble' : 'Løs opp'}
      </QBtn>
    ) : null,
  };
}

export function foilPill(p: PillActions, c: ChosenOf<'foil'>, remove: () => void): Content {
  const F = c.foil;
  return {
    name: F.full ? 'Print' : 'Dekal',
    meta: F.full ? 'hel plate' : `${fmt(F.width, 2)} m`,
    body: (
      <Motifs
        motifs={p.motifs}
        value={F.motif ?? null}
        onPick={(m) => m && p.onEdit((x) => updateFoil(x, current().rules, F.id, { motif: m }, ratioOf(p, m)))}
      />
    ),
    more: true,
    remove,
  };
}

export function wallPill(p: PillActions, c: ChosenOf<'wall'>, graphics: SecondFace): Content {
  const { v, onEdit, onSelect } = p;
  const { wall: w, side: s } = c;
  const stand = isStandWall(w);
  // A wall round a room is named by it (R1); it is a wall like any other
  const room = stand ? undefined : rooms(v).find((r) => wallModules(w).some((m) => onRim(r, m.a, m.b)))?.room;
  const label = wallLabel(w);
  const L = wallLength(w);
  const tex = textilesOn(v, w.id, s);
  const ral = wallRal(v, w);
  const textile = () => {
    const r = addTextile(v, current().rules, w.id, s, L / 2, true);
    if (!r) return p.onToast('Ingen ledig veggflate på denne siden');
    onEdit(() => r.v);
    onSelect({ wallId: w.id, side: s, textileId: r.id });
  };
  /** The whole wall in a colour, as the drawer's paint bucket: printed plates on this face stay as they are. */
  const colour = (r: string) => {
    const x = paintWallFace(v, w.id, s, r);
    if (x.v !== v) onEdit(() => x.v);
    if (x.skipped) p.onToast(printKept(x.skipped));
  };
  const print = (m: string) => {
    if (!fillPlates(v, current().rules, w, s).length) return p.onToast('Ingen plate på denne siden kan ha print');
    onEdit((x) => printWall(x, current().rules, w.id, s, m, ratioOf(p, m)));
  };
  return {
    name: room ? `${roomName(room)} · vegg` : stand ? `${label} · standvegg` : innerWallName(w),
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
          onEdit((x) =>
            eraseWalls(
              x,
              wallModules(w).map((m) => m.key),
            ),
          );
          onSelect({});
        },
    removeLabel: stand ? undefined : 'Fjern veggen',
  };
}

/**
 * On a wall with textile walls on it: one button, its icon and where it goes («Tekstil», «Vegg»), that steps wall → the
 * textile on each face → wall (docs/pille-og-skuff.md, Innhold per valg), so a click that took the wall for the textile, or the other way round,
 * is put right in one tap. The pill's name says which is chosen. Per face the textile over the selected one's middle,
 * else the face's first. Nothing on a wall without textile walls.
 */
export function layerSwitch(v: Variant, w: Wall, sel: PlanSelection, T: TextileWall | undefined, onSelect: (s: PlanSelection) => void): ReactNode {
  const mid = T ? T.from + T.width / 2 : null;
  const onFace = faces(v, w).flatMap((s) => {
    const on = textilesOn(v, w.id, s);
    const t = (mid !== null && on.find((x) => x.from <= mid && x.from + x.width >= mid)) || on[0];
    return t ? [{ s, t }] : [];
  });
  if (!onFace.length) return null;
  const side = T ? sideOf(v, T) : sel.side;
  // The wall, then each face's textile, round again
  const steps: PlanSelection[] = [{ wallId: w.id, side }, ...onFace.map(({ s, t }) => ({ wallId: w.id, side: s, textileId: t.id }))];
  const at = T ? steps.findIndex((x) => x.textileId === T.id) : 0;
  const next = steps[(Math.max(0, at) + 1) % steps.length];
  const title = next.textileId ? `Velg tekstilveggen ${faceName(w, next.side!).toLowerCase()}` : 'Velg veggen';
  // Names where a tap goes, with an icon and text like «Fyll ledig vegg» (docs/pille-og-skuff.md, Innhold per valg)
  const text = next.textileId ? (onFace.length > 1 ? `Tekstil ${faceName(w, next.side!).toLowerCase()}` : 'Tekstil') : 'Vegg';
  return (
    <>
      <QBtn title={title} label={title} onClick={() => onSelect(next)}>
        <Layers size={15} />
        {text}
      </QBtn>
      <Sep />
    </>
  );
}
