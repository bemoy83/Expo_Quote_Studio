// Flex doors and curtains are stored where they stand (Variant.doors, Bjørn 6.12.2026: a door is a thing of its own,
// not a module of a wall). Most of the app reads one as an Opening: the wall module it stands in. This file turns the
// one into the other.
import { moduleEnd, moduleEnds, moduleFrom, wallDirection, wallLength } from './grid';
import type { Door, Opening, Point, Variant, Wall } from './types';

const EPS = 1e-6;

/** How far along w the point p lies, or null when it is off the wall's line. */
function along(w: Wall, p: Point): number | null {
  const [dx, dy] = wallDirection(w);
  const px = p[0] - w.from[0];
  const py = p[1] - w.from[1];
  if (Math.abs(px * dy - py * dx) > EPS) return null;
  return px * dx + py * dy;
}

/** Where a–b lies on wall w: the lower offset and whether a → b runs with the wall. Null when it is not on it. */
export function spanOn(w: Wall, a: Point, b: Point): { t: number; with: boolean } | null {
  const ta = along(w, a);
  const tb = along(w, b);
  if (ta === null || tb === null) return null;
  const lo = Math.min(ta, tb);
  if (lo < -EPS || Math.max(ta, tb) > wallLength(w) + EPS) return null;
  return { t: Math.round(lo * 1000) / 1000, with: tb >= ta };
}

/** The door on wall w as an Opening, when it stands in one of its modules; its swing and hinge said along the wall. */
export function openingOn(w: Wall, d: Door): Opening | null {
  const on = spanOn(w, d.from, d.to);
  if (!on) return null;
  const module = moduleFrom(w, on.t);
  if (module === undefined || Math.abs(moduleEnd(w, module) - on.t - Math.hypot(d.to[0] - d.from[0], d.to[1] - d.from[1])) > 1e-3) return null;
  const { from: _f, to: _t, swing, hinge, ...rest } = d;
  const s = swing === undefined ? undefined : on.with ? swing : (-swing as 1 | -1);
  const h = on.with ? (hinge ?? 1) : -(hinge ?? 1);
  return { ...rest, wallId: w.id, module, ...(s === undefined ? {} : { swing: s }), ...(h === -1 ? { hinge: -1 as const } : {}) };
}

const memo = new WeakMap<readonly Door[], WeakMap<readonly Wall[], Opening[]>>();

/**
 * The doors and curtains as Openings: each on the first wall it stands in a module of, in the order they are stored.
 * One standing in no wall module is left out.
 */
export function openingsOf(v: Pick<Variant, 'walls' | 'doors'>): Opening[] {
  let byWalls = memo.get(v.doors);
  if (!byWalls) memo.set(v.doors, (byWalls = new WeakMap()));
  const have = byWalls.get(v.walls);
  if (have) return have;
  const out = v.doors.flatMap((d) => {
    for (const w of v.walls) {
      const o = openingOn(w, d);
      if (o) return [o];
    }
    return [];
  });
  byWalls.set(v.walls, out);
  return out;
}

/** An Opening stored where it stands: its module's ends, from → to along the wall, so swing and hinge read the same. */
export function doorOf(walls: readonly Wall[], o: Opening): Door | null {
  const w = walls.find((x) => x.id === o.wallId);
  if (!w || o.module < 0) return null;
  const [from, to] = moduleEnds(w, o.module);
  const { wallId: _w, module: _m, ...rest } = o;
  return { ...rest, from, to };
}

/** The variant with these openings as its doors, read on its own walls. One whose wall is gone is dropped. */
export function withOpenings<V extends Pick<Variant, 'walls' | 'doors'>>(v: V, openings: readonly Opening[]): V {
  return { ...v, doors: openings.flatMap((o) => doorOf(v.walls, o) ?? []) };
}

export const doorById = (v: Pick<Variant, 'doors'>, id: string | undefined): Door | undefined => (id ? v.doors.find((d) => d.id === id) : undefined);
