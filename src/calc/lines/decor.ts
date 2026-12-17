// Foil (decal within one plate, and full plate) and print setup: one motif stretched over several plates (paint
// bucket with «Print»), where the file is fitted and cut per plate. A counter of Disker og podier (Byggeregel K20): its
// print on its own article by the m² of the plates and doors it covers, with the sizes cut (Bjørn 13.11.2026), its
// decals on the decal line by their m², a setup per print stretched over more than one part.
import { podiumDecorAreas } from '../../domain/podiumDecor';
import { stretchedRuns } from '../../domain/print';
import type { CalcContext } from '../context';
import type { CalcLine } from '../types';
import { r3 } from '../../domain/geom';
import { isLow } from '../../rules/rules';

/** Foil m², decal and full plate, for the lines and the key figures. */
export function foilAreas(c: CalcContext): { decal: number; full: number; fullCount: number; upperCount: number; lowCount: number } {
  const { v, rules } = c;
  const wallIds = new Set(v.walls.map((w) => w.id));
  // A lav vegg's felt is its own light opening (V23): by the foil's area, as the upper felt
  const low = new Set(v.walls.filter((w) => isLow(w)).map((w) => w.id));
  const fullFelt = (rules.wall.plate.width * rules.wall.plate.height) / 1e6;
  const foils = v.foils.filter((f) => wallIds.has(f.wallId));
  const fullCount = foils.filter((f) => f.full).length;
  // A print on one surface of a door (its header or leaf, the brush) is that window of the plate, one on an upper felt
  // (V20) its light opening, by its area; the rest a whole felt
  const full = foils.filter((f) => f.full).reduce((a, f) => a + (f.door || f.upper || low.has(f.wallId) ? f.width * f.height : fullFelt), 0);
  return {
    decal: foils.filter((f) => !f.full).reduce((a, f) => a + f.width * f.height, 0),
    full,
    fullCount,
    upperCount: foils.filter((f) => f.full && f.upper).length,
    lowCount: foils.filter((f) => f.full && !f.upper && low.has(f.wallId)).length,
  };
}

/** Print and decals on the counters of Disker og podier (K20). */
export function podiumFoil(c: CalcContext): { decal: number; full: number; parts: number; runs: number; sizes: Map<string, number> } {
  const out = { decal: 0, full: 0, parts: 0, runs: 0, sizes: new Map<string, number>() };
  for (const o of c.v.objects) {
    if (!o.sections?.some((s) => s.sides)) continue;
    const a = podiumDecorAreas(o.sections);
    out.decal += a.decal;
    out.full += a.full;
    out.parts += a.parts;
    out.runs += a.runs;
    for (const [k, n] of a.sizes) out.sizes.set(k, (out.sizes.get(k) ?? 0) + n);
  }
  return out;
}

/** «2 × 960 × 960 mm · 1 × 460 × 960 mm», largest first. */
const diskSizes = (sizes: Map<string, number>) =>
  [...sizes]
    .sort(([a], [b]) => area(b) - area(a))
    .map(([k, n]) => `${n} × ${k} mm`)
    .join(' · ');
const area = (k: string) => k.split(' × ').reduce((a, n) => a * Number(n), 1);

export function decorLines(c: CalcContext): CalcLine[] {
  const { rules, sys } = c;
  const plateSize = `${rules.wall.plate.width} × ${rules.wall.plate.height} mm`;
  const foil = foilAreas(c);
  const disk = podiumFoil(c);
  const runs = [...stretchedRuns(c.v).values()];
  const and = (s: string, extra: string | false) => [s, extra].filter(Boolean).join(' · ');
  return [
    c.line(sys.foil, r3(foil.decal + disk.decal), {
      meta: and(foil.decal > 0 || !disk.decal ? 'innenfor ett veggfelt' : '', disk.decal > 0 && 'dekal på disk'),
    }),
    // Upper felts of raised walls (V20) are their own size: counted apart
    c.line(sys.foilFull, r3(foil.full), {
      meta: foil.fullCount
        ? [
            foil.fullCount > foil.upperCount + foil.lowCount ? `${foil.fullCount - foil.upperCount - foil.lowCount} felt · ${plateSize}` : '',
            foil.upperCount > 0 && `${foil.upperCount} øvre felt`,
            foil.lowCount > 0 && `${foil.lowCount} felt på lav vegg`,
          ]
            .filter(Boolean)
            .join(' · ')
        : '',
    }),
    c.line(sys.foilCounter, r3(disk.full), { meta: diskSizes(disk.sizes) }),
    c.line(sys.printSetup, runs.length + disk.runs, {
      meta: [...runs.map((r) => `${r.length} plater`), ...(disk.runs ? [`${disk.runs} på disk`] : [])].join(' · '),
    }),
  ];
}
