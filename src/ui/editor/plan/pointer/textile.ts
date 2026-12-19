// What the textile pen stores; it draws with the same tool as Vegg (run.ts). A run stands free on foot plates, or on a
// system wall's line is mounted on it; a click next to a system wall fills that face's free part. The motif on the pen
// (Farge, docs/pille-og-skuff.md, Fabric) goes on the textile drawn, and a click on a textile wall prints it; the pen's height (X14, X18:
// a quick height on the pill, remembered) is the height it is drawn in.
import { drawTextile, fillFace } from '../../../../domain/textile/brush';
import { runLength } from '../../../../domain/textile/free';
import type { Module } from '../../../../domain/grid';
import type { Point, Variant } from '../../../../domain/types';
import { fmt } from '../../../format';
import { current } from '../../../grunnlag';
import { printTextile, textileUnder } from './decor';
import type { PlanHits } from './hits';
import type { P } from './types';
import type { TextileResult } from '../../../../domain/textile/brush';
import { onCounterOf, wallTextiles } from '../../../../domain/textile/mounts';
import { seenFaces, setTextileSize } from '../../../../domain/textile/edit';
import { sideFrames } from '../../../../domain/textile/onCounter';
import type { TextileStep } from '../../../../domain/textile/limits';

/** What the textile pen puts on what it draws: its motif and its height, m (none: the full frame 2540). */
export type TextilePen = { motif?: string; height?: number };

/** The textile laid, with the pen's motif on it (both faces of a free-standing one), in the pen's height. */
export function withPen(r: TextileResult, pen: TextilePen): TextileResult {
  if ('error' in r) return r;
  const id = 'mounted' in r ? r.mounted.id : r.free.id;
  const tall = pen.height === undefined ? r.v : setTextileSize(r.v, current().rules, id, { height: pen.height });
  // On a counter (K24) every frame on the side without a motif takes it
  const ids = onCounterOf(r.v, id)
    ? sideFrames(r.v, id).filter((i) => i === id || !seenFaces(r.v, i).some((f) => r.v.textiles.find((t) => t.id === i)?.[f]?.motif))
    : [id];
  return { ...r, v: pen.motif ? ids.reduce((x, i) => printTextile(x, { id: i }, pen.motif!), tall) : tall };
}

/** What a click with the textile pen at q stores (one drawing tool, V1): a textile wall under it gets the
 *  pen's motif; next to a system wall the free part of that face fills; on free floor the module the pen shows (`m`,
 *  runDraw.shownModule) stands free on foot plates, as a click with Vegg lays one module. */
export type TextileClick = { print: (v: Variant) => Variant } | TextileResult;
export function textileClick(v: Variant, hits: PlanHits, q: P, pen: TextilePen, m: Module, step: TextileStep = 'free'): TextileClick {
  const { motif } = pen;
  const u = motif ? textileUnder(v, hits, q) : null;
  if (u && motif) return { print: (x) => printTextile(x, u, motif) };
  const h = hits.faceHit(q);
  if (h) return withPen(fillFace(v, current().rules, h.w.id, h.s, h.t), pen);
  return withPen(drawTextile(v, current().rules, m.a, m.b, q, step), pen);
}

/** A run drawn with the textile pen from a to b: on a system wall's line mounted on the face `at` is on, else free.
 *  `step`: whole metres, Fin's standard lengths or Fri's free length (X9, domain/textile/limits.ts). */
export const textileRun = (v: Variant, a: Point, b: Point, at: P, pen: TextilePen, step: TextileStep = 'free'): TextileResult =>
  withPen(drawTextile(v, current().rules, a, b, at, step), pen);

/** What the plan says once a textile wall is laid. */
export function textileToast(r: Exclude<TextileResult, { error: unknown }>): string {
  if ('mounted' in r) {
    const t = wallTextiles(r.v).find((x) => x.id === r.mounted.id)!;
    return `Tekstilvegg ${fmt(t.width, 2)} m på systemveggen · Velg den for å justere`;
  }
  const t = r.v.textiles.find((x) => x.id === r.free.id)!;
  if (onCounterOf(r.v, t.id)) return `Tekstilvegg på disken, ${fmt(runLength(t), 2)} m · Velg den for trykk og tekstil`;
  return `Tekstilvegg ${fmt(runLength(t), 2)} m frittstående på fotplater · Velg den for trykk og tekstil`;
}
