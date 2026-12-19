// What is built, placed where it stands: made once by the calc, read by everything that draws the stand (3D first).
// docs/beslutninger/kalkylen-bygger-en-gang.md: the stand is built once and 3D only shows what was built, never works a rule out again.
import { rooms } from '../domain/areas';
import { onSpan, pointKey } from '../domain/grid';
import { placedBrackets, type PlacedBracket } from '../domain/shelves/brackets';
import { wallPoints, wallPosts, type BuiltModule, type WallPost } from '../domain/walls';
import type { Point, Shelf, Textile, Variant } from '../domain/types';
import { openingSection, plateWidth, wallSection, wallSpan, type SectionFelt, type WallSection } from '../foga/section';
import { standardPost, wallHeight, type Rules } from '../rules/rules';
import type { BeamLift } from './beams/beamLift';
import type { BeamLayout, BeamSegment } from './beams/beamSegments';
import type { Production } from './textile/production';
import { EPS } from '../domain/geom';

export interface Built {
  /** Every wall module on the sketch, the organiser's stand walls too. */
  mods: BuiltModule[];
  /** The post at every wall point, by point key (domain/walls.ts wallPosts): a lav vegg's shorter one (V23), and the
   *  94 joined on a raised wall's (V18), the higher at a step (V21). */
  wallPosts: ReadonlyMap<string, WallPost>;
  /** Top of each wall from the floor, m: its highest module, raised or not. */
  wallTop: ReadonlyMap<string, number>;
  /** Top of each textile frame from the floor, m, by textile id: on a wall (X14 can be over the wall's top) or free. */
  textileTop: ReadonlyMap<string, number>;
  /** Top of the room's walls, m, by room id: the highest of its sides (V18). */
  roomTop: ReadonlyMap<string, number>;
  /** Top of the highest thing built, m: walls, raised walls, textile frames and lifted takdrager. */
  top: number;
  /** Takdrager as the pieces they are built of: each 292 between two centres (posts or a joint), cut 40 shorter. */
  beams: BuiltBeam[];
  /** The standing 92 a half metre is joined onto its whole length with (Byggeregel T18), no post there. */
  beamJoints: BuiltJoint[];
  /** The 94 pieces that lift takdrager (T13, T15, T19): on posts, on a wall between its posts, and at hook points. */
  liftPieces: { at: Point; bottom: number; length: number; onWall: boolean }[];
  /** The shelves that are built (on a module their wall has), and the brackets in their posts, placed (H2, H3). */
  shelves: Shelf[];
  brackets: PlacedBracket[];
  /** Each module's section as it is built, by module key (`BuiltModule.key`): plan, wall drawer and 3D draw the rails
   *  and plates from it and never work it out again (docs/beslutninger/kalkylen-bygger-en-gang.md). */
  sections: ReadonlyMap<string, ModuleSection>;
  /** The standard module's section, on the standard post (V5). */
  standard: WallSection;
  /** The textile walls as built: a frame on a wall ends where the project's rules put it (X2, X19, `asBuilt`). The plan
   *  draws them from here. */
  textiles: Textile[];
}

/** How a module is built across: the wall from the post's foot (lav vegg, standard or raised, V18, V23, V25), and over a
 *  door or curtain the header (overstykke, D2). */
export interface ModuleSection {
  wall: WallSection;
  header?: WallSection;
  /** The opening is a curtain: its header has the 92 for the glider. A product the catalog does not know is a door, as
   *  the quote and the picking list count it. */
  curtain?: boolean;
  /** The light opening across the module between its two posts' faces (V2), mm from the first post's centre: where every
   *  felt of the wall and the header lies across. */
  light: readonly [number, number];
  /** How wide its plates are cut, mm: the light opening and what they go into the posts' channels (V24). */
  plateWidth: number;
}

/** The section of module `m` as it is built (foga/section.ts). `curtain`: whether an opening's product is a curtain. */
export function moduleSection(m: BuiltModule, curtain: (product: string) => boolean): ModuleSection {
  const post = standardPost();
  const wall = wallSection(m.low ?? post + (m.raise?.len ?? 0), post);
  const cc = Math.round(m.cc * 1000);
  const side = (cc - wallSpan(cc)) / 2;
  const across = { light: [side, cc - side] as const, plateWidth: plateWidth(cc) };
  if (!m.opening) return { wall, ...across };
  const c = curtain(m.opening.product);
  return { wall, header: openingSection(post, c), ...(c && { curtain: true }), ...across };
}

/** A felt as it lies seen straight on: its light opening across the module (`light`), the module starting `at` m along
 *  the wall, and its height from the floor, the post's foot `feet` m over it. Lengths in m. */
export function feltRect(light: ModuleSection['light'], f: Pick<SectionFelt, 'y0' | 'y1'>, at: number, feet: number) {
  const a = at + light[0] / 1000;
  const b = at + light[1] / 1000;
  const y0 = feet + f.y0 / 1000;
  const y1 = feet + f.y1 / 1000;
  return { a, b, w: b - a, y0, y1, h: y1 - y0 };
}

/** One 292 of a takdrager: centre to centre `from` → `to`, plan m; `cut` the piece's length, m; `top` its top, m. */
export interface BuiltBeam {
  from: Point;
  to: Point;
  cut: number;
  top: number;
  /** The drawn takdrager it is part of (Byggeregel T8): picked as that beam. */
  drawn?: string;
}

/** A standing 92 at `at` between two lengths running along `dir`, its top at `top`, m. */
export interface BuiltJoint {
  at: Point;
  dir: Point;
  top: number;
  drawn?: string;
}

/** What is built, from `v` the stand as built (calc/context.ts: `asBuilt`), its modules, production and beams. */
export function builtOf(
  v: Variant,
  rules: Rules,
  mods: BuiltModule[],
  prod: Production,
  lift: BeamLift,
  laid: Pick<BeamLayout, 'segments' | 'posts'>,
  curtain: (product: string) => boolean,
): Built {
  const { segments } = laid;
  const H = wallHeight();
  const wallTop = new Map<string, number>();
  // A lav vegg's module is as high as its post on its foot (V23)
  const topOf = (m: BuiltModule) => (m.low !== undefined ? rules.wall.feet + m.low / 1000 : H + (m.raise?.len ?? 0) / 1000);
  for (const m of mods) wallTop.set(m.wallId, Math.max(wallTop.get(m.wallId) ?? 0, topOf(m)));
  const textileTop = new Map<string, number>();
  for (const p of prod.pieces) textileTop.set(p.textileId, p.top / 1000);
  for (const f of prod.free) textileTop.set(f.textileId, f.H / 1000);
  // A room's top: the highest system wall or textile wall round it (V18)
  const roomTop = new Map<string, number>();
  for (const r of rooms(v)) {
    const tops = [...r.area.walls.flatMap((w) => (w.wallId ? [wallTop.get(w.wallId) ?? H] : [])), ...r.area.runs.map((t) => textileTop.get(t.id) ?? H)];
    roomTop.set(r.room.id, Math.max(H, ...tops));
  }
  const lifted = lift.segments.size ? H + lift.length / 1000 : H;
  const top = Math.max(H, lifted, ...wallTop.values(), ...textileTop.values());
  const pieces = beamPieces(v, rules, segments, lift);
  return {
    mods,
    wallPosts: wallPosts(mods, laid.posts.values()),
    wallTop,
    textileTop,
    roomTop,
    top,
    ...pieces,
    liftPieces: liftPieces(rules, mods, segments, lift),
    ...placedBrackets(v, rules),
    sections: new Map(mods.map((m) => [m.key, moduleSection(m, curtain)])),
    standard: wallSection(standardPost(), standardPost()),
    textiles: v.textiles,
  };
}

/** Half a metre of takdrager, centres, m (Byggeregel T18). */
const HALF = 0.5;

/** Each length as its 292 pieces: a length in whole and half metres is the whole length and a half metre joined onto
 *  it with a standing 92 (T18), at the whole-metre line, the half last on the run. */
function beamPieces(v: Variant, rules: Rules, segments: readonly BeamSegment[], lift: BeamLift): Pick<Built, 'beams' | 'beamJoints'> {
  const H = wallHeight();
  const post = rules.wall.post;
  const beams: BuiltBeam[] = [];
  const beamJoints: BuiltJoint[] = [];
  for (const s of segments) {
    const top = H + (s.lifted ? lift.length / 1000 : 0);
    const drawn = s.inner ? v.innerBeams?.find((x) => onSpan(x.from, x.to, s.from) && onSpan(x.from, x.to, s.to))?.id : undefined;
    const tag = drawn ? { drawn } : {};
    const piece = (from: Point, to: Point) => beams.push({ from, to, cut: Math.max(0.001, Math.hypot(to[0] - from[0], to[1] - from[1]) - post), top, ...tag });
    const whole = Math.round(s.length * 1000) % 1000 === HALF * 1000 ? s.length - HALF : 0;
    if (whole < EPS) {
      piece(s.from, s.to);
      continue;
    }
    const L = Math.hypot(s.to[0] - s.from[0], s.to[1] - s.from[1]);
    const dir: Point = [(s.to[0] - s.from[0]) / L, (s.to[1] - s.from[1]) / L];
    // The joint is on a whole-metre line: the half metre at whichever end leaves it there, the to end when both do
    const at = (d: number): Point => [s.from[0] + dir[0] * d, s.from[1] + dir[1] * d];
    const onMetre = (p: Point) =>
      Math.abs(p[0] * Math.abs(dir[0]) + p[1] * Math.abs(dir[1]) - Math.round(p[0] * Math.abs(dir[0]) + p[1] * Math.abs(dir[1]))) < EPS;
    const j = onMetre(at(whole)) || !onMetre(at(HALF)) ? at(whole) : at(HALF);
    piece(s.from, j);
    piece(j, s.to);
    beamJoints.push({ at: j, dir, top, ...tag });
  }
  return { beams, beamJoints };
}

/** The 94 pieces lifting takdrager: on each post under a lifted beam, on a wall a lifted beam ends on between its posts,
 *  and at a hook point between a lifted beam and one that is not, at the level of the beam hanging there. */
function liftPieces(rules: Rules, mods: BuiltModule[], segments: readonly BeamSegment[], lift: BeamLift): Built['liftPieces'] {
  if (!lift.segments.size) return [];
  const H = wallHeight();
  const length = lift.length / 1000;
  const walls = wallPoints(mods);
  return [
    ...lift.posts.map((at) => ({ at, bottom: H, length, onWall: walls.has(pointKey(at)) })),
    ...lift.walls.map((at) => ({ at, bottom: H, length, onWall: false })),
    ...lift.hooks.map((at) => {
      const k = pointKey(at);
      const hanging = segments.filter((s) => pointKey(s.from) === k || pointKey(s.to) === k);
      return { at, bottom: hanging.some((s) => s.lifted) ? H : H - rules.beam.height, length, onWall: false };
    }),
  ];
}
