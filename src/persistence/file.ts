// Sketch file: JSON `{ format: 'standskisse', versjon, prosjekt, varianter, egneMotiver }`.
// Only the current version opens; older ones are refused with an explanation (version 8: Flex doors stored where they
// stand, Variant.doors, Bjørn 6.12.2026: no code for older sketches; version 9: a wall's height stored as its top,
// Wall.top and Room.tops, 7.12.2026; version 10: textile doors stored as sections of their own, Variant.textileDoors,
// 8.12.2026, read from version 9 by `textileDoorsOf`).
import type { Discount, Motif, Point, Project, Textile, TextileDoor, Variant } from '../domain/types';
import { createProject, createVariant } from '../domain/variant';
import { doorModule, doorOut } from '../domain/textile/posts';
import { facesFrom } from '../domain/textile/door';
import { pointOut } from '../domain/geom';

export const FORMAT = 'standskisse';
export const VERSION = 10;

export interface SketchFile {
  format: typeof FORMAT;
  versjon: typeof VERSION;
  prosjekt: Project;
  varianter: Variant[];
  egneMotiver: Motif[];
}

export interface Sketch {
  project: Project;
  variants: Variant[];
  motifs: Motif[];
}

/** Stand a new sketch starts with: the classic 4 × 3 m corner stand, open to the right, with its standard walls and
 *  nothing else (Bjørn 2.11.2026). */
export const NEW_STAND = { width: 4, depth: 3, type: 'corner', cornerSide: 'right' } as const;

/** A new, empty sketch ("Ny"): blank customer fields, one variant, no own motifs. */
export function newSketch(): Sketch {
  return { project: createProject(), variants: [createVariant('A', { ...NEW_STAND })], motifs: [] };
}

export type ParseResult = { ok: true; sketch: Sketch } | { ok: false; error: string };

export function serialize(s: Sketch): string {
  const file: SketchFile = { format: FORMAT, versjon: VERSION, prosjekt: s.project, varianter: s.variants, egneMotiver: s.motifs };
  return JSON.stringify(file, null, 2);
}

export function parse(text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'Filen er ikke gyldig JSON.' };
  }
  if (!isObject(data) || data.format !== FORMAT) return { ok: false, error: 'Filen er ikke en standskisse.' };
  const v = data.versjon;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) return { ok: false, error: 'Filen mangler gyldig versjon.' };
  if (v > VERSION) {
    return { ok: false, error: `Filen er laget i en nyere versjon (${v}) enn denne appen støtter (${VERSION}). Oppdater appen.` };
  }
  if (v < VERSION - 1) return { ok: false, error: `Filen er laget i en eldre versjon (${v}) som appen ikke lenger åpner.` };
  const project = data.prosjekt;
  const variants = data.varianter;
  const motifs = data.egneMotiver ?? [];
  if (!isObject(project) || !Array.isArray(project.fields)) return { ok: false, error: 'Prosjektinfo mangler i filen.' };
  if (!Array.isArray(variants) || variants.length === 0 || variants.length > 4 || !variants.every(isVariant)) {
    return { ok: false, error: 'Filen har ingen gyldige varianter.' };
  }
  if (!Array.isArray(motifs)) return { ok: false, error: 'Egne motiver er ugyldige.' };
  // Drawn takdrager and shelves are left out when there are none
  const vs = (variants as Variant[]).map((x) => ({
    ...(v < VERSION ? textileDoorsOf(x as unknown as V9) : x),
    innerBeams: Array.isArray(x.innerBeams) ? x.innerBeams : undefined,
    shelves: Array.isArray(x.shelves) ? x.shelves : undefined,
    discount: validDiscount(x.discount),
  }));
  return { ok: true, sketch: { project: project as unknown as Project, variants: vs, motifs: motifs as Motif[] } };
}

/** A textile door as version 9 stored it: on the end of the run that is one jamb, in line or turned off a corner. */
interface V9Door {
  end: 'from' | 'to';
  swing?: 1 | -1;
  hinge?: 1 | -1;
  turn?: 1 | -1;
}
type V9 = Omit<Variant, 'textiles' | 'textileDoors'> & { textiles: (Textile & { doors?: V9Door[] })[]; freeDoors?: TextileDoor[] };

/** A version 9 variant with its textile doors as sections of their own (Byggeregel X21, Bjørn 8.12.2026): from the run's
 *  end one door module out along the door's line, its side and hinge counted along that way, the run's faces on it. */
export function textileDoorsOf(x: V9): Variant {
  const doors: TextileDoor[] = [];
  // A room of textile walls is found by its door's id (X22): the old ids were the run and end, or the free door's
  const ids = new Map<string, string>();
  const textiles = x.textiles.map((t) => {
    const { doors: own, ...run } = t;
    for (const d of own ?? []) {
      const o = doorOut(t, d);
      const from: Point = t[d.end];
      // Stored on the run's start in line, its side was counted along the run, against the door's way
      const side = ((d.swing ?? 1) * (d.turn || d.end === 'to' ? 1 : -1)) as 1 | -1;
      ids.set(`${t.id}:${d.end}`, `td${doors.length + 1}`);
      doors.push({ id: `td${doors.length + 1}`, from, to: pointOut(from, o, doorModule()), swing: side, ...(d.hinge === -1 ? { hinge: -1 } : {}), ...facesFrom(t, d.end, o) });
    }
    return run;
  });
  for (const f of x.freeDoors ?? []) {
    ids.set(f.id, `td${doors.length + 1}`);
    doors.push({ ...f, id: `td${doors.length + 1}` });
  }
  const { freeDoors: _f, ...rest } = x;
  const rooms = x.textileRooms?.map((r) => ({ ...r, door: ids.get(r.door) ?? r.door }));
  return { ...rest, textiles, ...(doors.length ? { textileDoors: doors } : {}), ...(rooms ? { textileRooms: rooms } : {}) } as Variant;
}

/** A discount that can be read, or none (pricing/discount.ts). */
function validDiscount(d: unknown): Discount | undefined {
  if (!isObject(d) || (d.kind !== 'pct' && d.kind !== 'kr') || typeof d.value !== 'number' || !Number.isFinite(d.value) || d.value <= 0) return undefined;
  return { kind: d.kind, value: d.value };
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

function isVariant(x: unknown): boolean {
  if (!isObject(x) || !isObject(x.stand) || !isObject(x.floor)) return false;
  const { width, depth } = x.stand;
  const arrays = ['walls', 'rooms', 'doors', 'objects', 'textiles', 'foils', 'counted', 'loose'];
  return (
    typeof x.name === 'string' &&
    typeof width === 'number' &&
    typeof depth === 'number' &&
    width > 0 &&
    depth > 0 &&
    Array.isArray(x.floor.tiles) &&
    arrays.every((k) => Array.isArray(x[k]))
  );
}
