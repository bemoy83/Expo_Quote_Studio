// The plan's layers as parts (docs/forhandsvisning.md): each layer gives what it draws as keyed parts in groups, so the
// preview can show the next variant thing by thing. A part drawn the same in the sketch and the next variant is drawn
// once, as it is; only a part that changes is drawn dimmed, as it will be (docs/forhandsvisning.md, Prinsippet: what the pen draws is
// dimmed, never an area round it). A part that only follows from the edit (nextFollow.ts) is drawn as it will be at full
// strength. The plan draws them with Twin.tsx.
import { isValidElement, type ReactNode } from 'react';
import type { PlanState } from '../nextArea';
import type { PlanScale } from '../planScale';
import type { ErasingCtx } from './erasing';
import { EPS_EXACT } from '../../../../domain/geom';

/** One thing a layer draws. `owner`: the textile wall it belongs to, for what follows from an edit (nextFollow.ts). */
export interface Part {
  key: string;
  el: ReactNode;
  owner?: string;
}

/** Parts drawn together under one opacity, in order. */
export interface PartGroup {
  key: string;
  opacity?: number;
  /** Furniture keeps the pointer for its cursor; everything else lets it through. */
  events?: boolean;
  parts: Part[];
}

/** What a layer needs from the plan to draw its parts: the scale, Tøm's marks and an id for its patterns. */
export interface LayerCtx extends ErasingCtx {
  sc: PlanScale;
  uid: string;
}

export type DrawParts = (s: PlanState, ctx: LayerCtx) => PartGroup[];

/** The next variant as the preview draws it: how strong, and the textile walls that only follow from the edit. */
export interface TwinNext {
  s: PlanState;
  strength: number;
  follow: ReadonlySet<string>;
}

/** Drawn the same: the same component or tag with the same key and props, all the way down. Handlers do not count. */
export function sameDrawing(x: unknown, y: unknown): boolean {
  if (x === y) return true;
  if (typeof x === 'function' && typeof y === 'function') return true;
  if (typeof x === 'number' && typeof y === 'number') return Math.abs(x - y) < EPS_EXACT;
  if (!x || !y || typeof x !== 'object' || typeof y !== 'object') return false;
  if (isValidElement(x) || isValidElement(y)) {
    if (!isValidElement(x) || !isValidElement(y)) return false;
    return x.type === y.type && x.key === y.key && sameDrawing(x.props, y.props);
  }
  if (Array.isArray(x) !== Array.isArray(y)) return false;
  const kx = Object.keys(x);
  const ky = Object.keys(y);
  if (kx.length !== ky.length) return false;
  return kx.every((k) => sameDrawing((x as Record<string, unknown>)[k], (y as Record<string, unknown>)[k]));
}

export const partId = (g: PartGroup, p: Part) => `${g.key}/${p.key}`;

/** The parts drawn differently in `b` than in `a`, or only in one of them, by group and key (`group/part`). */
export function changedParts(a: readonly PartGroup[], b: readonly PartGroup[]): Set<string> {
  const of = (gs: readonly PartGroup[]) => new Map(gs.flatMap((g) => g.parts.map((p) => [partId(g, p), p] as const)));
  const pa = of(a);
  const pb = of(b);
  const out = new Set<string>();
  for (const [k, p] of pa) if (!sameDrawing(p.el, pb.get(k)?.el)) out.add(k);
  for (const k of pb.keys()) if (!pa.has(k)) out.add(k);
  return out;
}
