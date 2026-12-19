// What the preview compares (docs/forhandsvisning.md): one side of the comparison as the plan draws it, and the floor
// by cell. Every other layer is compared thing by thing as it is drawn (layers/parts.tsx); the floor's cells are what it
// draws, so it is hidden and drawn dimmed by them: `mask` hides the sketch's cells that change, `clip` is where the next
// variant is drawn.
import type { CalcResult } from '../../../calc/calc';
import { CELL } from '../../../domain/grid';
import type { Variant } from '../../../domain/types';
import type { BuiltModule } from '../../../domain/walls';

/** A box in the plan, metres. */
export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** One side of the comparison: the variant and what the plan derives from it. */
export interface PlanState {
  v: Variant;
  res: CalcResult;
  mods: BuiltModule[];
  /** Furniture in conflict. */
  bad: Set<string>;
}

/** The floor's cells that change: `mask` hides the sketch there, `clip` is where the next variant is drawn. */
export interface FloorArea {
  mask: Box[];
  clip: Box[];
}

/**
 * The floor by cell: a cell changes when its product, lane direction or fill does. A tile cut around a new one keeps its
 * cells, so only the new tile shows; boxes are merged along each row.
 */
export function floorDiff(a: Variant, b: Variant): FloorArea {
  const cells = (v: Variant) => {
    const m = new Map<string, string>();
    for (const t of v.floor.tiles)
      for (let i = t.i; i < t.i + t.w; i++) for (let j = t.j; j < t.j + t.h; j++) m.set(`${i},${j}`, `${t.product}|${t.roll ?? ''}|${t.fill ?? ''}`);
    return m;
  };
  const ca = cells(a);
  const cb = cells(b);
  const changed = new Map<number, number[]>();
  for (const k of new Set([...ca.keys(), ...cb.keys()])) {
    if (ca.get(k) === cb.get(k)) continue;
    const [i, j] = k.split(',').map(Number);
    changed.set(j, [...(changed.get(j) ?? []), i]);
  }
  const boxes: Box[] = [];
  for (const [j, is] of changed) {
    is.sort((x, y) => x - y);
    let i0 = is[0];
    for (let n = 1; n <= is.length; n++) {
      if (n < is.length && is[n] === is[n - 1] + 1) continue;
      boxes.push({ x0: i0 * CELL - 0.02, y0: j * CELL - 0.02, x1: (is[n - 1] + 1) * CELL + 0.02, y1: (j + 1) * CELL + 0.02 });
      if (n < is.length) i0 = is[n];
    }
  }
  return { mask: boxes, clip: boxes };
}
