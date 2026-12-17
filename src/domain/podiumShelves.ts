// Shelves in a counter of Disker og podier (Byggeregel K19, trinn 2): a shelf belongs to a section and stands at CC 250,
// 500 or 750, below the section's height, on four rails round it that split the section's sides into light openings
// (K16). What each light opening is, its colour (K6) and its print (K20) stay with it: a new shelf splits one in two, both keeping its
// choice; a shelf taken away joins the two round it into the lower one, which keeps its choice (bestilling, «Modell»).
// Pure, mm.
import { withSide } from './podiumFaces';
import { withSections } from './podiumSections';
import type { CounterLight, CounterSection, PodiumPrint, SectionSide, SectionSideKey, Variant } from './types';

/** The heights a shelf stands at (K19): CC 250, 500 and 750; at 1000 stands the top. */
export const SHELF_HEIGHTS = [250, 500, 750] as const;

/** What each light opening of a side has, from the floor: what it is (K16), its colour of its own (K6), its print (K20). */
const PER_LIGHT = ['lights', 'ral', 'print'] as const;

/** A side's light openings with `fn` done to what each has (what it is and its colour), so the two stay with the
 *  light opening they belong to; a list left with only nulls goes. */
function withLights(s: CounterSection, fn: (per: (CounterLight | string | PodiumPrint | null)[]) => void): CounterSection {
  if (!s.sides) return s;
  let out = s;
  for (const [key, side] of Object.entries(s.sides) as [SectionSideKey, SectionSide][]) {
    let next: SectionSide = side;
    for (const k of PER_LIGHT) {
      if (!side[k]) continue;
      const per = [...side[k]];
      fn(per);
      while (per.length && per[per.length - 1] === null) per.pop();
      const { [k]: _, ...rest } = next;
      next = per.length ? { ...rest, [k]: per } : rest;
    }
    if (next !== side) out = withSide(out, key, Object.keys(next).length ? next : undefined);
  }
  return out;
}

const withShelves = (s: CounterSection, shelves: number[]): CounterSection => {
  const { shelves: _, ...rest } = s;
  return shelves.length ? { ...rest, shelves } : rest;
};

/** The section with a shelf at `y`, when it takes one there: the light opening it splits gives both halves its choice. */
export function withShelf(s: CounterSection, y: number): CounterSection {
  const shelves = s.shelves ?? [];
  if (!(SHELF_HEIGHTS as readonly number[]).includes(y) || y >= s.h || shelves.includes(y)) return s;
  const k = shelves.filter((x) => x < y).length;
  const t = withLights(s, (l) => {
    if (k < l.length) l.splice(k, 0, l[k]);
  });
  return withShelves(
    t,
    [...shelves, y].sort((a, b) => a - b),
  );
}

/** The section without its shelf at `y`: the two light openings round it become the lower one. */
export function withoutShelf(s: CounterSection, y: number): CounterSection {
  const shelves = s.shelves ?? [];
  const k = shelves.indexOf(y);
  if (k < 0) return s;
  const t = withLights(s, (l) => {
    if (k + 1 < l.length) l.splice(k + 1, 1);
  });
  return withShelves(
    t,
    shelves.filter((x) => x !== y),
  );
}

/** The section at height `h` without the shelves in or above it (K18), and how many went. */
export function lowered(s: CounterSection, h: number): { section: CounterSection; gone: number } {
  const over = (s.shelves ?? []).filter((y) => y >= h).sort((a, b) => b - a);
  return { section: { ...over.reduce(withoutShelf, s), h }, gone: over.length };
}

/** Where a shelf at `from` can be moved toward `to` (K19): to the nearest height on the way, stopping short of a shelf
 *  beside it and of the top. */
export function shelfStop(s: Pick<CounterSection, 'h' | 'shelves'>, from: number, to: number): number {
  const others = (s.shelves ?? []).filter((y) => y !== from);
  const lo = Math.max(0, ...others.filter((y) => y < from));
  const hi = Math.min(s.h, ...others.filter((y) => y > from));
  const ok = SHELF_HEIGHTS.filter((y) => y > lo && y < hi);
  return ok.reduce((a, b) => (Math.abs(b - to) < Math.abs(a - to) ? b : a), from);
}

/** The section with its shelf at `from` moved to `to`; the light openings keep their choices. */
export function movedShelf(s: CounterSection, from: number, to: number): CounterSection {
  const shelves = s.shelves ?? [];
  if (!shelves.includes(from) || shelfStop(s, from, to) !== to || to === from) return s;
  return { ...s, shelves: shelves.map((y) => (y === from ? to : y)) };
}

/** The sketch with a shelf at `y` put in (`on`) or taken out of the sections `which` (by index) of counter `id`; only
 *  where the section is higher than `y`. */
export function setPodiumShelf(v: Variant, id: string, which: readonly number[], y: number, on: boolean): Variant {
  const pick = new Set(which);
  return withSections(v, id, (ss) => ss.map((s, i) => (pick.has(i) ? (on ? withShelf(s, y) : withoutShelf(s, y)) : s)));
}

/** The sketch with the shelf at `from` in section `section` of counter `id` moved to `to`. */
export function movePodiumShelf(v: Variant, id: string, section: number, from: number, to: number): Variant {
  return withSections(v, id, (ss) => ss.map((s, i) => (i === section ? movedShelf(s, from, to) : s)));
}
