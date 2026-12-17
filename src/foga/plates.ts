// The plates of everything built of Foga profiles and wall plates, in one place (felles plateregel, trinn A1, Bjørn
// 18.11.2026): a wall module, the header over a door or curtain, a counter's light openings. What a plate is cut to,
// and how the picking list counts it. A product (6120, 6560, 6570) is a combination of plates and profiles; the plate
// is the same HDF 3 mm, cut to size (Byggeregler V1, V5, K4, K11, K16, K17).
import { openingSection, plateWidth, upperFeltOf, wallSection } from './section';
import type { Recipes } from './recipes';
import type { BuiltModule } from '../domain/walls';
import type { BomSizes, ModuleSpec, RaiseSpec } from './structure';

/** Where the picking list puts a plate: with the walls, with the doors (a header), or with the counters built on site. */
export type PlateGroup = 'wall' | 'header' | 'counter';

/** One plate to pick: its colour and its cut size, mm. `note` is what the picking list says beside it. */
export interface PlateSpec {
  group: PlateGroup;
  ral: string;
  w: number;
  h: number;
  note?: string;
}

/** A built module as the Foga engine counts it: its plate colour, an opening, its length when not the whole 1000 (a
 *  shorter one, V1, or a fence's longer, V26), a lav vegg's or fence's post. */
export const moduleSpecOf = (m: BuiltModule, curtain: boolean): ModuleSpec => ({
  plate: m.plate,
  opening: !!m.opening,
  ...(curtain && { curtain: true }),
  ...(Math.abs(m.cc - 1) > 1e-6 && { cc: Math.round(m.cc * 1000) }),
  ...(m.low !== undefined && { low: m.low }),
  ...(m.product === 'fence' && { fence: true as const }),
});

/**
 * The plate of a wall module: a full plate (V5), cut narrower for a shorter module (V1), or the header plate over a door
 * or curtain (D2), as tall as the header between its rails plus what the plate goes into them.
 */
export function modulePlate(m: ModuleSpec, r: Recipes, z: BomSizes): PlateSpec {
  const plate = r.wall.plate;
  const cc = m.cc ?? z.cc;
  // Lav vegg: the felt's plate as the section builds it, as the counter's (Bjørn 7.12.2026)
  if (!m.opening && m.low !== undefined)
    return {
      group: 'wall',
      ral: m.plate,
      w: plateWidth(cc, r),
      h: wallSection(m.low, z.postLength, r).felts[0].plate,
      note: m.fence ? ' · gjerde' : ' · lav vegg',
    };
  if (!m.opening) return { group: 'wall', ral: m.plate, w: plateWidth(cc, r), h: plate.h };
  return { group: 'header', ral: m.plate, w: plate.w, h: openingSection(z.postLength, !!m.curtain, r).felts[0].plate, note: ' · overstykke' };
}

/**
 * The plate of a raised module's upper felt (Byggeregler V18, V20): between the old top rail (now the middle rail) and the new
 * top rail, as tall as the 94 joined on less the new rail, plus what a plate goes into its rails (the same as the wall
 * plate's: 2440 in 2420). A shorter module's is narrower, as its wall plate (V1).
 */
export function raisePlate(m: RaiseSpec, r: Recipes, z: BomSizes): PlateSpec {
  return { group: 'wall', ral: m.plate, w: plateWidth(m.cc ?? z.cc, r), h: upperFeltOf(z.postLength, m.len, r).plate, note: ' · øvre felt' };
}

/** A plate swapped into a stand wall the organiser builds: the full plate in the exhibitor's colour. */
export const swapPlate = (ral: string, r: Recipes): PlateSpec => ({
  group: 'wall',
  ral,
  w: r.wall.plate.w,
  h: r.wall.plate.h,
  note: ' · platebytte i standvegg',
});
