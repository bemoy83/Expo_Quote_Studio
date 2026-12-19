// What an edit stores: the change itself, then decor and free-standing textile fitted to it, the plates' own colours carried along, and walls that close an
// area round a door made a room (R3). App's onEdit stores it; the plan's preview (docs/forhandsvisning.md) shows the same thing
// before the click, so the two never differ.
import { closeRooms } from '../../domain/rooms';
import { carryDoors } from '../../domain/textile/door';
import { doorFaceOf } from '../../domain/textile/doorDecor';
import { fitDecor } from '../../domain/decor';
import { facesNeighbour, neighbourDistance, neighbourNotes, whiteToNeighbour } from '../../domain/neighbour';
import { sideOf } from '../../domain/faces';
import { fitBreaks } from '../../domain/replaceWalls';
import { settleSwings, shutsDoor } from '../../domain/doors';
import { newFootClash } from '../../calc/footPlates';
import { carryDecor } from '../../domain/plateDecor';
import { carryTextiles, freeTextiles, settleCorners } from '../../domain/textile/mounts';
import { splitFramesAtTees } from '../../domain/textile/tees';
import { carryCounterTextiles, settleCounterTextiles } from '../../domain/textile/onCounter';
import { framesInObjects, furnitureOnPlates } from '../../domain/objects';
import { clearFramedDecor } from '../../domain/podiumDecor';
import { fitShelves } from '../../domain/shelves/edit';
import { blocked, fitFreeTextiles } from '../../domain/textile/free';
import type { Motif, Variant } from '../../domain/types';
import { current, floorBoxes, floorOfVariant, footPlatesOf } from '../grunnlag';
import { findMotif } from '../motifs';
import { fitFencePosts } from '../../domain/fencePosts';
import { beamPostsOf } from '../../calc/beams/beams';
import { isPodium } from '../../domain/types';
import { feilTekst } from '../feilTekster';
import { feil } from '../../domain/result';

/** A decal's width over height, by motif; 0 for an unknown motif. */
export const ratioFor = (motifs: Motif[] | undefined) => (id: string | undefined) => findMotif(motifs, id)?.ratio ?? 0;

/** The change with walls laid out round their doors (D8), fences round the takdrager posts in their line (V26), decor (none behind a frame on a counter, K24), frames in corners joined (X7) also with free-standing runs ending at them (X11), a frame on a wall split where a run or a door meets its middle in a T (X23), free-standing textile and shelves fitted to it, textile faces toward a near neighbour white (N1), and doors turned to a side with free floor (D7). */
export const settle = (x: Variant, ratio: (id: string | undefined) => number) =>
  settleSwings(
    whiteToNeighbour(
      fitShelves(
        fitFreeTextiles(
          splitFramesAtTees(settleCorners(clearFramedDecor(settleCounterTextiles(fitDecor(laidWalls(x), current().rules, ratio)))), current().rules),
          current().rules,
        ),
        current().rules,
      ),
      current().rules,
    ).v,
    current().place.swings,
    floorBoxes,
  );

/** The walls laid round their doors (D8), then the fences round the takdrager posts standing in them (V26). */
const laidWalls = (x: Variant) => {
  const v = fitBreaks(x);
  return fitFencePosts(v, beamPostsOf(v, current().rules.beam));
};

/** `fn` on v, the textile walls mounted on walls and counters it moved taken along (Byggeregler X13, M1, K24), and the
 *  textile doors whose walls it moved (X21). */
const edited = (v: Variant, fn: (v: Variant) => Variant) => {
  const after = fn(v);
  return carryDoors(v, carryCounterTextiles(v, carryTextiles(v, after)));
};

/** `fn` on v settled and the plates' decor carried to where they went, or v itself when it would leave a door with no
 *  free floor on either side (Byggeregel D7), or put a free-standing textile wall where something stands (F1, F2). */
export function guarded(v: Variant, fn: (v: Variant) => Variant, ratio: (id: string | undefined) => number): Variant {
  const raw = edited(v, fn);
  const after = carryDecor(v, settle(raw, ratio));
  return shutsDoor(v, after, current().place.swings, floorBoxes) || physical(v, raw, after) ? v : after;
}

/** Byggeregler F1, F2: why `after` puts a free-standing textile wall where something already stands, that `before` did
 *  not: its frame in a counter or furniture, or its foot plates on a plate or foot. Null when nothing new is in the way. */
function physical(before: Variant, raw: Variant, after: Variant): string | null {
  if (before === raw) return null;
  // A textile wall the edit would put a wall in or through (F1) is not taken away: the edit stops (Bjørn 21.11.2026)
  const stood = new Set(
    freeTextiles(before)
      .filter(
        (t) =>
          !blocked(
            before,
            current().rules,
            t,
            freeTextiles(before).filter((o) => o.id !== t.id),
          ),
      )
      .map((t) => t.id),
  );
  for (const t of freeTextiles(raw)) {
    if (!stood.has(t.id)) continue;
    const why = blocked(
      raw,
      current().rules,
      t,
      freeTextiles(raw).filter((o) => o.id !== t.id),
    );
    if (why) return feilTekst(why);
  }
  const was = new Set(framesInObjects(before, current().place));
  if (framesInObjects(after, current().place).some((id) => !was.has(id))) return 'Tekstilveggen står i en disk eller et møbel';
  // Furniture on a foot plate (F2): only worked out when there is furniture, as it lays out every plate
  if (after.objects.some((o) => !isPodium(o) && !current().place.isCounter(o.product))) {
    const sat = new Set(furnitureOnPlates(before, current().place, footPlatesOf(before)));
    if (furnitureOnPlates(after, current().place, footPlatesOf(after)).some((id) => !sat.has(id))) return 'Fotplatene treffer et møbel';
  }
  return feilTekst(newFootClash(floorOfVariant(before), floorOfVariant(after)));
}

/** Why `fn` on v is refused, said in a toast: a door left without free floor (D7), a textile wall where something
 *  stands (F1, F2); or null. */
export function refused(v: Variant, fn: (v: Variant) => Variant, ratio: (id: string | undefined) => number): string | null {
  const raw = edited(v, fn);
  const after = settle(raw, ratio);
  if (shutsDoor(v, after, current().place.swings, floorBoxes)) return feilTekst(feil('dør-slagrom'));
  return physical(v, raw, after);
}

/** Why `fn` on v is refused (`refused`), or else what Byggeregel N1 did to it on its own: textile faces toward a near
 *  neighbour turned white, print and decals taken off upper felts facing one. Null when neither, for the toast. */
export function editNote(v: Variant, fn: (v: Variant) => Variant, ratio: (id: string | undefined) => number): string | null {
  const raw = edited(v, fn);
  const after = settle(raw, ratio);
  if (shutsDoor(v, after, current().place.swings, floorBoxes)) return feilTekst(feil('dør-slagrom'));
  return physical(v, raw, after) ?? (after === v ? null : neighbourNote(v, after));
}

/** What N1 changed from `before` to `after` by itself, said in a toast; null when nothing. */
export function neighbourNote(before: Variant, after: Variant): string | null {
  const white = neighbourNotes(after, current().rules).filter((n) => {
    if (!n.face) return false;
    // A textile door (X21): its leaf or header on that side was not white before
    if (n.kind === 'textileDoor') {
      const d = before.textileDoors?.find((x) => x.id === n.id);
      return !!d && (['leaf', 'header'] as const).some((p) => doorFaceOf(d, n.face!, p)?.fill !== 'white');
    }
    const t = before.textiles.find((x) => x.id === n.id);
    return !!t && t[n.face]?.fill !== 'white';
  }).length;
  const gone = before.foils.filter(
    (f) => f.upper && facesNeighbour(after, current().rules, f.wallId, sideOf(before, f)) && !after.foils.some((g) => g.id === f.id),
  ).length;
  const parts = [white ? 'siden mot naboen blir hvit duk' : '', gone ? 'print og dekal mot naboen er tatt bort' : ''].filter(Boolean);
  return parts.length ? `Nærmere naboen enn ${neighbourDistance(current().rules)}: ${parts.join(', ')}` : null;
}

/** What onEdit with history stores for `fn` on v. */
export function editResult(v: Variant, fn: (v: Variant) => Variant, motifs: Motif[] | undefined): Variant {
  const ratio = ratioFor(motifs);
  const after = guarded(v, fn, ratio);
  return closeRooms(v, after)?.v ?? after;
}
