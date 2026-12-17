// Checks on what is read from a file or this browser before the app uses it, written by hand against the types in
// domain/types.ts (no schema library: one source for the shape, no extra dependency). A sketch that fails is not
// opened, and the error says which variant and which element; a motif that fails is left out and the rest opens.
import type { Motif } from '../domain/types';
import { feil, type Feil } from '../domain/result';

export const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isPoint = (x: unknown) => Array.isArray(x) && x.length === 2 && isNum(x[0]) && isNum(x[1]);

/** The lists of a variant: what an element is called in an error, and what it must have beside an id. */
const LISTS: { key: string; name: string; points?: true; at?: true; required: boolean }[] = [
  { key: 'walls', name: 'vegg', points: true, required: true },
  { key: 'doors', name: 'dør', points: true, required: true },
  { key: 'textiles', name: 'tekstilvegg', points: true, required: true },
  { key: 'textileDoors', name: 'tekstildør', points: true, required: false },
  { key: 'innerBeams', name: 'takdrager', points: true, required: false },
  { key: 'rooms', name: 'rom', required: true },
  { key: 'objects', name: 'objekt', at: true, required: true },
  { key: 'foils', name: 'dekal', required: true },
  { key: 'shelves', name: 'hylle', required: false },
  { key: 'loose', name: 'fri linje', required: true },
];

/** Why variant `x` (as the current version stores it) cannot be used, or null. Named for the person opening the file:
 *  «Variant A: vegg 3 har ugyldig punkt». `current`: checked as the current version stores it, after the migration
 *  (each object's kind, file version 12). */
export function variantError(x: unknown, i: number, current = false): Feil | null {
  if (!isObject(x)) return feil('variant-ugyldig', { nr: i + 1 });
  const variant = typeof x.name === 'string' ? x.name : String(i + 1);
  if (typeof x.name !== 'string') return feil('variant-mangler-navn', { variant });
  if (!isObject(x.stand) || !isNum(x.stand.width) || !isNum(x.stand.depth) || x.stand.width <= 0 || x.stand.depth <= 0)
    return feil('variant-standstørrelse', { variant });
  if (!isObject(x.floor) || !Array.isArray(x.floor.tiles)) return feil('variant-gulv', { variant });
  for (const l of LISTS) {
    const list = x[l.key];
    if (list === undefined && !l.required) continue;
    if (!Array.isArray(list)) return feil('variant-mangler-liste', { variant, liste: l.key });
    for (let n = 0; n < list.length; n++) {
      const e: unknown = list[n];
      const ting = `${l.name} ${n + 1}`;
      if (!isObject(e)) return feil('variant-ting-ugyldig', { variant, ting });
      if (typeof e.id !== 'string' || !e.id) return feil('variant-ting-mangler-id', { variant, ting });
      if (l.points && !(isPoint(e.from) && isPoint(e.to))) return feil('variant-ting-punkt', { variant, ting });
      if (l.at && !(isNum(e.x) && isNum(e.y))) return feil('variant-ting-plassering', { variant, ting });
      if (current && l.key === 'objects') {
        if (e.kind !== 'furniture' && e.kind !== 'podium') return feil('variant-ting-ukjent-type', { variant, ting });
        if (e.kind === 'podium' ? !(Array.isArray(e.sections) && e.sections.length) : e.sections !== undefined)
          return feil('variant-ting-seksjoner', { variant, ting });
      }
    }
  }
  if (!Array.isArray(x.counted)) return feil('variant-mangler-liste', { variant, liste: 'counted' });
  for (let n = 0; n < x.counted.length; n++) {
    const c: unknown = x.counted[n];
    if (!isObject(c) || typeof c.product !== 'string' || !isNum(c.qty)) return feil('variant-telt-vare', { variant, nr: n + 1 });
  }
  return null;
}

/** An image the app may draw as a motif: a png or jpeg (an upload, readMotif in ui/motifs.ts), or the app's own svg
 *  samples, as a data URL with nothing that ends a CSS url("…") or an attribute. */
const SAFE_SRC = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/;
const SAMPLE_SRC = /^data:image\/svg\+xml;charset=utf-8,[^"'\\\s<>]*$/;
export const safeMotifSrc = (src: unknown): src is string => typeof src === 'string' && (SAFE_SRC.test(src) || SAMPLE_SRC.test(src));

/** A customer's own motif from a file: an id and name, a ratio over 0, and a png or jpeg image (never svg or a link). */
export function isOwnMotif(m: unknown): m is Motif {
  return (
    isObject(m) &&
    typeof m.id === 'string' &&
    !!m.id &&
    typeof m.name === 'string' &&
    isNum(m.ratio) &&
    m.ratio > 0 &&
    typeof m.src === 'string' &&
    SAFE_SRC.test(m.src)
  );
}

/** The own motifs of a file that can be used, and the names of the ones left out. */
export function ownMotifs(list: unknown[]): { motifs: Motif[]; dropped: string[] } {
  const motifs = list.filter(isOwnMotif);
  const dropped = list.filter((m) => !isOwnMotif(m)).map((m, i) => (isObject(m) && typeof m.name === 'string' && m.name ? m.name : `motiv ${i + 1}`));
  return { motifs, dropped };
}

/** A CSS background for a motif, or none when its src could break out of url("…"). */
export const motifBackground = (m: Motif) => (safeMotifSrc(m.src) ? `center / cover no-repeat url("${m.src}")` : undefined);
