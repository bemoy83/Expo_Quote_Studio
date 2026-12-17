// A counter's shape: the sections of Disker og podier (`PlacedObject.sections`, K10–K12, mm, front toward +y unturned)
// as parts and open stretches, the build of every piece of it, its footprint, and the way between its own coordinates
// and the plan's. Its pen is in podiums.ts. A counter without sections is the counter in stock, 6560 (K1, K22).
import { COUNTER_FACE, layoutBuild, type CounterBuild, type CounterLayout } from '../foga/counter';
import { RECIPES } from '../foga/recipes';
import type { Footprint } from '../catalog/types';
import { podiumLights } from './podiumFaces';
import { stockSections } from './podiumStock';
import type { CounterSection, PlacedObject, Point } from './types';

const R = RECIPES.counter;

/** A counter's sections: its own, or those of the counter in stock (K22). */
const sectionsOf = (o: Pick<PlacedObject, 'sections'>): readonly CounterSection[] => o.sections ?? STOCK;
const STOCK = stockSections();

/** Sections of Disker og podier as parts (K10, K11): each its own cell with its height, open or with a sliding door
 *  where a side is (K16, K17). */
function sectionsLayout(sections: readonly CounterSection[], bare: Bare = []): CounterLayout {
  return {
    cells: sections.map((c) => ({ x: c.x, z: c.z, h: c.h, ...(c.shelves?.length && { shelves: c.shelves }) })),
    ...podiumLights(sections),
    ...(bare.length && { bare }),
  };
}

/** Stretches of a counter's outside, node to node in its own coordinates (mm), with their plates left off for a textile
 *  frame's coupling (K24, `framedStretches`). */
export type Bare = readonly (readonly [Point, Point])[];

/** The parts and open stretches of a counter (K10, K16). */
export const counterLayoutOf = (o: Pick<PlacedObject, 'sections'>): CounterLayout => sectionsLayout(sectionsOf(o));

/** Builds kept per sections list (a counter's own, or the stock's), then per bare stretches. Held weakly: a counter that
 *  is changed gets a new list, and the builds of the old one go with it, so the cache never outgrows the counters there are. */
const built = new WeakMap<readonly CounterSection[], Map<string, CounterBuild>>();
/** The last shapes built by content, for lists made anew each time (a pen's preview while it is drawn): at most
 *  `RECENT_MAX`, the oldest dropped first. */
const recent = new Map<string, CounterBuild>();
export const RECENT_MAX = 64;

function buildByContent(sections: readonly CounterSection[], bare: Bare): CounterBuild {
  const key = JSON.stringify([sections, bare]);
  let b = recent.get(key);
  if (b) recent.delete(key);
  else b = layoutBuild(R, sectionsLayout(sections, bare));
  recent.set(key, b);
  if (recent.size > RECENT_MAX) recent.delete(recent.keys().next().value!);
  return b;
}

/** How many shapes are kept by content (for the test: never more than RECENT_MAX). */
export const recentBuilds = () => recent.size;
/** Every piece of a counter (K1–K5, K10–K12, K16), built once per shape; without plates on the `bare` stretches (K24:
 *  read through `counterBuildIn` wherever the plates count). */
export function counterBuildOf(o: Pick<PlacedObject, 'sections'>, bare: Bare = []): CounterBuild {
  const sections = sectionsOf(o);
  let byBare = built.get(sections);
  if (!byBare) {
    byBare = new Map();
    built.set(sections, byBare);
  }
  const key = bare.length ? JSON.stringify(bare) : '';
  let b = byBare.get(key);
  if (!b) {
    b = buildByContent(sections, bare);
    byBare.set(key, b);
  }
  return b;
}

/** What a counter of Disker og podier covers, one rectangle per section in its own coordinates, mm: node to node and out
 *  to the outer faces (K10). Sections that meet overlap by twice the face, which is the same counter. */
export function sectionRects(o: Pick<PlacedObject, 'sections'>): { x0: number; y0: number; x1: number; y1: number }[] {
  return (o.sections ?? []).map((c) => ({ x0: c.x[0] - COUNTER_FACE, x1: c.x[1] + COUNTER_FACE, y0: c.z[0] - COUNTER_FACE, y1: c.z[1] + COUNTER_FACE }));
}

/** A counter's footprint: the box round its sections, m; the catalog's for the counter in stock. */
export function counterFootprint(o: Pick<PlacedObject, 'sections'>, f: Footprint): Footprint {
  if (!o.sections) return f;
  const b = counterBuildOf(o);
  return { ...f, w: b.length / 1000, d: b.depth / 1000 };
}

// Between a counter's own coordinates (mm, front toward +y unturned) and the plan's (m), in quarter turns

/** Plan direction of a local one, for a counter turned `rot` degrees (SVG rotate: clockwise with y down). */
export function turn(p: Point, rot: number): Point {
  const t = (rot * Math.PI) / 180;
  const c = Math.round(Math.cos(t));
  const s = Math.round(Math.sin(t));
  return [p[0] * c - p[1] * s + 0, p[0] * s + p[1] * c + 0];
}
export const unturn = (p: Point, rot: number) => turn(p, -rot);

/** A local point (mm) in the plan (m). */
export const toPlan = (o: Pick<PlacedObject, 'x' | 'y' | 'rot'>, p: Point): Point => {
  const q = turn(p, o.rot);
  return [o.x + q[0] / 1000, o.y + q[1] / 1000];
};
/** A plan point (m) in a counter's own coordinates (mm). */
export const toLocal = (o: Pick<PlacedObject, 'x' | 'y' | 'rot'>, p: Point): Point => unturn([(p[0] - o.x) * 1000, (p[1] - o.y) * 1000], o.rot);

/** To whole mm in m, or whole µm in mm. */
export const snap = (n: number) => Math.round(n * 1000) / 1000;
