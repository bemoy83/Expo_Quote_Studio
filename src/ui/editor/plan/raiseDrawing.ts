// A raised wall seen straight on (Byggeregler V18, V21, S9): each raised felt and part over its module, the 94 joined
// onto its posts (a post between two heights with the higher) and the ceiling wires on the posts that have one; and the
// foot plates under a wall that stands free (S2). Shared by the wall drawer and the work order, so
// both draw the same, read from what the calc built (docs/beslutninger/kalkylen-bygger-en-gang.md), never worked out again.
import type { ModuleSection } from '../../../calc/built';
import type { CalcResult } from '../../../calc/calc';
import type { SectionFelt, SectionRail } from '../../../foga/section';
import { moduleCc, moduleStart, pointAlong, pointKey } from '../../../domain/grid';
import type { Wall } from '../../../domain/types';
import { postOffsets, splitParts, type BuiltModule, type WallPart } from '../../../domain/walls';
import { plateColor } from '../../grunnlag';

/** One raised felt over its module: where it starts along the wall and its c/c, m; how far it goes over the wall's top,
 *  m; its colour; and from the module's section as the calc built it, the upper felt and the rails over the joint, mm
 *  from the post's foot, and the light opening across (`ModuleSection.light`). */
export interface RaisedFelt {
  at: number;
  cc: number;
  len: number;
  fill: string;
  upper: SectionFelt;
  rails: SectionRail[];
  light: ModuleSection['light'];
}

export interface RaiseDrawing {
  felts: RaisedFelt[];
  posts: { x: number; len: number }[];
  wires: { x: number; len: number }[];
  /** How far the raise goes over the wall's top, m (0 when not raised). */
  above: number;
  /** Room the drawing needs over the wall's top, m: the raise and the wire marks over it. */
  headroom: number;
}

/** The posts of a sketch that hang from a ceiling wire (S9), by point. */
export const wiredPosts = (res: Pick<CalcResult, 'wires'>): Set<string> => new Set((res.wires ?? []).map((f) => pointKey(f.at)));

/** The posts of a sketch standing on a foot plate (S2), by point. */
export const platedPosts = (res: Pick<CalcResult, 'wallSupports'>): Set<string> => new Set(res.wallSupports.map((f) => pointKey(f.at)));

/** How many of wall `w`'s posts stand on a foot plate (S2) and hang from a ceiling wire (S9), as the calc built them. */
export function wallHeld(w: Wall, parts: readonly WallPart[], res: Pick<CalcResult, 'wires' | 'wallSupports'>): { feet: number; wires: number } {
  const posts = postOffsets(w, parts).map((t) => pointKey(pointAlong(w, t)));
  const [plated, wired] = [platedPosts(res), wiredPosts(res)];
  return { feet: posts.filter((k) => plated.has(k)).length, wires: posts.filter((k) => wired.has(k)).length };
}

/** Where along the drawing wall `w`'s posts on a foot plate stand, x as drawn (`u`). */
export const footPlatesAt = (w: Wall, parts: readonly WallPart[], u: (t: number) => number, plated: ReadonlySet<string>): number[] =>
  plated.size
    ? postOffsets(w, parts)
        .filter((t) => plated.has(pointKey(pointAlong(w, t))))
        .map(u)
    : [];

/** Room for the wire mark over the top, m (elevation.tsx draws its circle there). */
export const WIRE_ROOM = 0.22;

export function raiseDrawing(
  w: Wall,
  mods: readonly (BuiltModule | undefined)[],
  parts: readonly WallPart[],
  u: (t: number) => number,
  wired: ReadonlySet<string>,
  sections: ReadonlyMap<string, ModuleSection>,
): RaiseDrawing {
  const raised = mods.flatMap((m, i) => {
    const split = !m ? splitParts(parts, i) : [];
    return split.length
      ? split.filter((q) => q.mod.raise).map((q) => ({ at: q.at, cc: q.cc, m: q.mod }))
      : m?.raise
        ? [{ at: moduleStart(w, i), cc: moduleCc(w, i), m }]
        : [];
  });
  const felts = raised.flatMap((f): RaisedFelt[] => {
    const sec = sections.get(f.m.key);
    const s = sec?.wall;
    const upper = s?.felts.find((x) => x.upper);
    if (!sec || !s || !upper) return [];
    const post = s.posts[0];
    return [
      { at: f.at, cc: f.cc, len: f.m.raise!.len / 1000, fill: plateColor(f.m.raise!.ral), upper, rails: s.rails.filter((x) => x.y0 >= post), light: sec.light },
    ];
  });
  const key = (x: number) => Math.round(x * 1000) / 1000;
  const tops = new Map<number, number>();
  for (const f of felts) for (const t of [f.at, f.at + f.cc]) tops.set(key(u(t)), Math.max(tops.get(key(u(t))) ?? 0, f.len));
  const wires = wired.size
    ? postOffsets(w, parts)
        .filter((t) => wired.has(pointKey(pointAlong(w, t))))
        .map((t) => ({ x: u(t), len: tops.get(key(u(t))) ?? 0 }))
        .filter((m) => m.len > 0)
    : [];
  const above = Math.max(0, ...felts.map((f) => f.len));
  return { felts, posts: [...tops].map(([x, len]) => ({ x, len })), wires, above, headroom: above + (wires.length ? WIRE_ROOM : 0) };
}
