// The plate range (sortiment, Bjørn 8.12.2026): every plate a product builds by its steps, read from the products, not
// a list kept by hand. A plate side is the light opening + 16 (V24): across a wall every span step from the shortest to
// the longest module (cc 250–1000: 226, 476, 726, 976), up it every felt the wall's sections build (whole, low, raised,
// the header over a door and a curtain); a fence its spans up to cc 2000 across its felts; a counter (Disker og podier) adds what it builds at each height with each set
// of shelves, its sliding doors' leaves included (K17: outside the building steps, but fixed sizes, never cut each time).
// A plate has no way up, so a size is its two sides, the short first. Anything else is outside the range.
import { RECIPES } from '../foga/recipes';
import { openingSection, plateWidth, upperFeltOf, wallSection } from '../foga/section';
import { lowPosts, RULES, standardPost } from '../rules/rules';
import { counterBuildOf } from './counterShape';
import { HEIGHTS } from './podiums';
import { SHELF_HEIGHTS } from './podiumShelves';
import type { CounterSection, SectionSide } from './types';
import { fencePosts, spanSteps } from './wallProducts';

export type PlateSize = readonly [short: number, long: number];
const sized = (w: number, h: number): PlateSize => [Math.min(w, h), Math.max(w, h)];
const key = ([a, b]: PlateSize) => `${a}x${b}`;

function wallSizes(): PlateSize[] {
  const { max, min, step } = RULES.wall.span;
  const widths = Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => plateWidth(Math.round((min + i * step) * 1000)));
  const post = standardPost(RULES);
  const heights = [
    ...wallSection(post, post).felts.map((f) => f.plate),
    ...lowPosts(RULES).flatMap((len) => wallSection(len, post).felts.map((f) => f.plate)),
    ...RULES.wall.raise.lengths.map((len) => upperFeltOf(post, len).plate),
    ...[false, true].flatMap((curtain) => openingSection(post, curtain).felts.map((f) => f.plate)),
  ];
  return widths.flatMap((w) => heights.map((h) => sized(w, h)));
}

/** A fence (gjerde): every span step up to 2000 across each felt its posts build. */
function fenceSizes(): PlateSize[] {
  const post = standardPost(RULES);
  const heights = fencePosts(RULES).flatMap((len) => wallSection(len, post).felts.map((f) => f.plate));
  return spanSteps(RULES.fence.span).flatMap((cc) => heights.map((h) => sized(plateWidth(cc), h)));
}

/** Every set of shelves a counter of height `h` can have (K19). */
const shelfSets = (h: number): number[][] =>
  SHELF_HEIGHTS.filter((y) => y < h).reduce<number[][]>((sets, y) => [...sets, ...sets.map((s) => [...s, y])], [[]]);

function counterSizes(): PlateSize[] {
  const R = RECIPES.counter;
  const out: PlateSize[] = [];
  for (const h of HEIGHTS)
    for (const shelves of shelfSets(h))
      for (const len of [R.module.half, R.module.whole]) {
        // A section with a sliding door in every light opening of its front, the rest closed: each plate and leaf it has
        const front: SectionSide = { lights: Array(shelves.length + 1).fill('door') };
        const s: CounterSection = { x: [0, len], z: [0, R.module.half], h, ...(shelves.length && { shelves }), sides: { 'z+': front } };
        out.push(...counterBuildOf({ sections: [s] }).plates.map((p) => sized(p.w, p.h)));
      }
  return out;
}

/** The plate range: every size, once, small to large. */
export const PLATE_RANGE: readonly PlateSize[] = [...new Map([...wallSizes(), ...fenceSizes(), ...counterSizes()].map((s) => [key(s), s])).values()].sort(
  (a, b) => a[0] * a[1] - b[0] * b[1] || a[0] - b[0],
);
const IN_RANGE = new Set(PLATE_RANGE.map(key));

/** Whether a plate of `w` × `h` mm is a size of the range, either way round. */
export const inRange = (w: number, h: number) => IN_RANGE.has(key(sized(w, h)));
