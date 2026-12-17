// Sketch file: JSON `{ format: 'standskisse', versjon, prosjekt, varianter, egneMotiver }`.
// The current version opens, and every version from MIN_VERSION up is read through the migration chain
// (persistence/migrations/: one step per version). Older ones are refused with an explanation (version 8: Flex doors
// stored where they stand, Variant.doors, Bjørn 6.12.2026: no code for older sketches).
import type { Discount, Motif, Project, Variant } from '../domain/types';
import { createProject, createVariant } from '../domain/variant';
import { migrate, MIN_VERSION } from './migrations';
import { isObject, ownMotifs, variantError } from './guards';
import { feil, type Feil } from '../domain/result';

export const FORMAT = 'standskisse';
export const VERSION = 12;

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

/** A sketch read, with the names of own motifs that were left out because their image could not be used. */
export type ParseResult = { ok: true; sketch: Sketch; dropped?: string[] } | { ok: false; error: Feil };

export function serialize(s: Sketch): string {
  const file: SketchFile = { format: FORMAT, versjon: VERSION, prosjekt: s.project, varianter: s.variants, egneMotiver: s.motifs };
  return JSON.stringify(file, null, 2);
}

export function parse(text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: feil('fil-ikke-json') };
  }
  if (!isObject(data) || data.format !== FORMAT) return { ok: false, error: feil('fil-ikke-standskisse') };
  const v = data.versjon;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) return { ok: false, error: feil('fil-mangler-versjon') };
  if (v > VERSION) {
    return { ok: false, error: feil('fil-nyere', { versjon: v, støttet: VERSION }) };
  }
  if (v < MIN_VERSION) return { ok: false, error: feil('fil-for-gammel', { versjon: v }) };
  const project = data.prosjekt;
  const variants = data.varianter;
  const motifs = data.egneMotiver ?? [];
  if (!isObject(project) || !Array.isArray(project.fields)) return { ok: false, error: feil('fil-mangler-prosjekt') };
  if (!Array.isArray(variants) || variants.length === 0 || variants.length > 4 || !variants.every(isObject)) {
    return { ok: false, error: feil('fil-ingen-varianter') };
  }
  if (!Array.isArray(motifs)) return { ok: false, error: feil('fil-motiver-ugyldige') };
  // Checked before the migration reads it, and again as the app will use it: a file that fails is not opened
  const before = variants.map((x, i) => variantError(x, i)).find((e) => e !== null);
  if (before) return { ok: false, error: before };
  let vs: Variant[];
  try {
    // Drawn takdrager and shelves are left out when there are none
    vs = (variants as unknown as Variant[]).map((x) => ({
      ...migrate(x, v, VERSION),
      innerBeams: Array.isArray(x.innerBeams) ? x.innerBeams : undefined,
      shelves: Array.isArray(x.shelves) ? x.shelves : undefined,
      discount: validDiscount(x.discount),
    }));
  } catch (e) {
    return { ok: false, error: feil('fil-migrering', { versjon: v, melding: (e as Error).message }) };
  }
  const error = vs.map((x, i) => variantError(x, i, true)).find((e) => e !== null);
  if (error) return { ok: false, error };
  const own = ownMotifs(motifs);
  // The grunnlag's code is only said back to the user: one that is not a text is left out, as if not saved
  const { grunnlag, ...rest } = project;
  const sketch = { project: (typeof grunnlag === 'string' ? project : rest) as unknown as Project, variants: vs, motifs: own.motifs };
  return own.dropped.length ? { ok: true, sketch, dropped: own.dropped } : { ok: true, sketch };
}

/** A discount that can be read, or none (pricing/discount.ts). */
function validDiscount(d: unknown): Discount | undefined {
  if (!isObject(d) || (d.kind !== 'pct' && d.kind !== 'kr') || typeof d.value !== 'number' || !Number.isFinite(d.value) || d.value <= 0) return undefined;
  return { kind: d.kind, value: d.value };
}
