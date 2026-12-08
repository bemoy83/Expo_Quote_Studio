// Stand sketch → Foga structure. Built from the same derivations as calc (built modules, beam layout, InFrame
// sizes); calc passes its own so the quote, the picking list and the parts list count from one structure.
// Byggeregel P3 (docs/byggeregler.md).
import { liftBeams, liftCount, withJoins } from '../calc/beams/beamLift';
import { beamHooks, hookCount } from '../calc/beams/beamHooks';
import { variantBeams } from '../calc/beams/beams';
import type { BeamLayout } from '../calc/beams/beamSegments';
import { production, type Production } from '../calc/textile/production';
import { builtCounterParts } from '../domain/counters';
import { shelfBrackets } from '../domain/shelves/brackets';
import { pointKey } from '../domain/grid';
import type { Point, Variant } from '../domain/types';
import { beamWalls, builtModules, lowPostsIn, raisedPostsIn, wallPoints, wallPosts, type BuiltModule } from '../domain/walls';
import type { Rules } from '../rules/rules';
import type { CounterParts } from './counter';
import type { BomSizes } from './engine';
import type { BeamSpec, FogaStructure, ModuleSpec, ShelfSpec } from './structure';

export interface Derived {
  mods: BuiltModule[];
  /** Wall posts and posts that only carry takdrager. */
  posts: number;
  beams: BeamLayout;
  /** Hooks a takdrager hangs on another beam or a wall's top rail with, by kind (calc/beams/beamHooks.ts). */
  hooks?: { oneWay: number; twoWay: number };
  /** Takdrager lifted over a textile wall: posts extended, mixed-level hook points and ends on a wall (T15). */
  lift?: { posts: number; hooks: number; walls?: number; length?: number };
  production: Production;
  /** Plates swapped into stand walls the organiser builds. */
  swaps?: string[];
  /** Støtteplater under free-standing system walls, and how many of them stand under a post in `posts`. */
  wallFeet?: number;
  /** The wall points with a støtteplate under their post, and how many other posts (a takdrager's) stand on one. */
  bareAt?: readonly Point[];
  barePosts?: number;
  /** Whether an opening's product is a curtain (catalog); without it every opening counts as a door. */
  curtain?: (product: string) => boolean;
  /** Shelves and their brackets (domain/shelves/brackets.ts). */
  shelves?: ShelfSpec;
  /** Counters drawn and built on site (domain/counters.ts). */
  counters?: CounterParts;
  /** Inserts 700 under counters over a foot plate (domain/counters.ts counterInserts, K23). */
  counterInserts?: number;
  /** Ceiling wires on raised walls (Byggeregel S10): an eyebolt with its 503 in the top rail for each. */
  wires?: number;
  /** Every built module, the organiser's too: a raise is always the exhibitor's (Byggeregel V18). Defaults to `mods`. */
  all?: BuiltModule[];
  /** Raised modules with a second upper plate back to back toward a neighbour, and its RAL (Byggeregel V20). */
  back?: ReadonlyMap<BuiltModule, string>;
}

/** The raised modules and the 94 joined onto their posts (Byggeregel V18). */
export function raisesOf(mods: readonly BuiltModule[], back: ReadonlyMap<BuiltModule, string> = new Map()): FogaStructure['raises'] | undefined {
  const raised = mods.filter((m) => m.raise);
  if (!raised.length) return undefined;
  const byLen = new Map<number, number>();
  for (const { raise: len } of raisedPostsIn(wallPosts(raised))) byLen.set(len, (byLen.get(len) ?? 0) + 1);
  return {
    modules: raised.map((m) => ({ plate: m.raise!.ral, len: m.raise!.len, ...(Math.abs(m.cc - 1) > 1e-6 && { cc: Math.round(m.cc * 1000) }), ...(back.has(m) && { back: back.get(m) }) })),
    posts: [...byLen].sort(([a], [b]) => b - a).map(([len, qty]) => ({ len, qty })),
  };
}

/** Takdrager lengths, post centre to post centre, mm. A length in whole and half metres is never cut to it (Byggeregel
 *  T18, Bjørn 15.11.2026): the whole length and a 500 (cut 460) joined onto its end with a standing 92, no post there. */
export const beamSpecs = (b: BeamLayout): BeamSpec[] =>
  b.segments.flatMap((s): BeamSpec[] => {
    const mm = Math.round(s.length * 1000);
    const whole = mm - HALF_MM;
    if (mm % 1000 !== HALF_MM) return [{ lengthMm: mm }];
    return whole ? [{ lengthMm: whole }, { lengthMm: HALF_MM, joined: true }] : [{ lengthMm: HALF_MM }];
  });

/** The half metre of a takdrager, centres, mm (Byggeregel T18). */
const HALF_MM = 500;

/** Byggeregel X14: the wires holding frames over their wall's top. */
export const textileWires = (p: Production) => p.textileWires.length;

/** A built module as the Foga engine counts it: its plate colour, an opening, its length when not the whole 1000 (a
 *  shorter one, V1, or a fence's longer, V26), a lav vegg's or fence's post. */
export const moduleSpecOf = (m: BuiltModule, curtain: boolean): ModuleSpec => ({
  plate: m.plate,
  opening: !!m.opening,
  ...(curtain && { curtain: true }),
  ...(Math.abs(m.cc - 1) > 1e-6 && { cc: Math.round(m.cc * 1000) }),
  ...(m.low !== undefined && { low: m.low }),
  ...(m.product === 'fence' && { fence: true as const }),
});

export function structureOf(d: Derived): FogaStructure {
  const raises = raisesOf(d.all ?? d.mods, d.back);
  const low = lowPostsIn(wallPosts(d.mods, d.beams.posts.values()));
  // A post on a støtteplate is picked without its foot, a lav vegg's or a fence's shorter one too
  const lowAt = new Map(low.map((p) => [pointKey(p.at), p.post]));
  const bareLow = (d.bareAt ?? []).flatMap((p) => lowAt.get(pointKey(p)) ?? []);
  const bare = (d.barePosts ?? 0) + (d.bareAt?.length ?? 0) - bareLow.length;
  const lowPosts = byLength(low.map((p) => ({ H: p.post })))
    .map(({ H, qty }) => ({ len: H, qty, ...(bareLow.some((x) => x === H) && { bare: bareLow.filter((x) => x === H).length }) }))
    .sort((a, b) => b.len - a.len);
  return {
    posts: d.posts - low.length,
    ...(lowPosts.length ? { lowPosts } : {}),
    modules: d.mods.map((m) => moduleSpecOf(m, !!m.opening && !!d.curtain?.(m.opening.product))),
    beams: beamSpecs(d.beams),
    frames: [...d.production.pieces, ...d.production.free, ...d.production.doors.flatMap((x) => [x.leaf, x.header])].map((f) => ({ pos: f.pos, parts: f.parts })),
    ...(d.production.cornerPosts.length ? { cornerPosts: d.production.cornerPosts } : {}),
    ...(d.production.textilePosts.length ? { textilePosts: byLength(d.production.textilePosts) } : {}),
    ...(d.hooks && d.hooks.oneWay + d.hooks.twoWay ? { beamHooks: d.hooks } : {}),
    ...(d.lift && d.lift.posts + d.lift.hooks + (d.lift.walls ?? 0) ? { beamLift: { posts: d.lift.posts, hooks: d.lift.hooks, ...(d.lift.walls ? { walls: d.lift.walls } : {}), ...(d.lift.length ? { length: d.lift.length } : {}) } } : {}),
    ...(d.swaps?.length ? { swaps: d.swaps } : {}),
    ...(d.wallFeet ? { wallFeet: d.wallFeet } : {}),
    ...(bare ? { barePosts: bare } : {}),
    ...(d.shelves?.boards ? { shelves: d.shelves } : {}),
    ...(d.counters ? { counters: d.counters } : {}),
    ...(d.counterInserts ? { counterInserts: d.counterInserts } : {}),
    ...(raises ? { raises } : {}),
    ...(d.wires ? { wires: d.wires } : {}),
    ...(textileWires(d.production) ? { textileWires: textileWires(d.production) } : {}),
  };
}

/** Everything drawn, as if the exhibitor builds it all (no stand walls left to the organiser). */
export function fromVariant(v: Variant, rules: Rules): FogaStructure {
  const mods = builtModules(v);
  const points = wallPoints(mods);
  const tall = beamWalls(mods);
  const { all: laid } = variantBeams(v, tall.mods, tall.points, rules.beam.max);
  const lift = liftBeams(v, rules, laid, tall.points, tall.mods);
  const beams = withJoins(laid, lift);
  const posts = new Set([...points.keys(), ...beams.posts.keys()]).size;
  const hooks = hookCount(beamHooks(beams, tall.points, lift));
  return structureOf({ mods, posts, beams, hooks, lift: liftCount(lift), production: production(v, rules, ''), shelves: shelfBrackets(v, rules), counters: builtCounterParts(v) });
}

/** Sizes from the rules, mm: post = system wall height without feet (2490), cc 1000. */
export const bomSizes = (rules: Rules): BomSizes => ({ postLength: Math.round(rules.wall.height * 1000), cc: Math.round(rules.wall.span.max * 1000) });

/** Byggeregel X23: posts counted by length. */
function byLength(posts: readonly { H: number }[]): { qty: number; H: number }[] {
  const m = new Map<number, number>();
  for (const p of posts) m.set(p.H, (m.get(p.H) ?? 0) + 1);
  return [...m].map(([H, qty]) => ({ qty, H }));
}
