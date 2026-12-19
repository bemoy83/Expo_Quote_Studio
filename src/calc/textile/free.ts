// Frittstående tekstilvegg: what each run is built of and the textile on its faces, in mm. Rules from Bjørn 31.10.2026
// (docs/foga-system.md):
//   Frame height  = system wall height incl. feet (2540), so it lines up with the walls
//   Top and bottom rail run the whole frame, spliced in equal pieces when longer than maxRail (5000): with 609 threaded
//   on, or with 604 in the channel where the frame is held at both ends and there is no room to thread (Bjørn 7.11.2026)
//   Upright 43TX at a free end (617 top and bottom); at a corner a 92LTX post shared with the other run instead, the
//   rails joined to it with 617
//   Feet at supportPoints, under the bottom rail; a corner post counts as a support. Upright braces (90, 600 each end)
//   stand apart from the feet: one spliceBrace (150) from each side of a splice, and more so no two uprights are more
//   than maxBrace (2000) apart (Bjørn 7.11.2026: a foot plate has no brace)
//   Textile on both faces. At a corner the outer face runs half a frame depth further and the inner face half a
//   frame depth shorter (they meet the corner post on its outside and inside)
//   Print = face + 2 × bleed, mounted along its whole perimeter (silicone edge pressed into the channel)
//   A run that ends at a wall with a frame on that face stops at the frame's face (`trims`, calc/textile/placement.ts)
// Byggeregler X6–X8, X11 (docs/byggeregler.md).
import { cornerEnds, runDirection, runLength, runNormal, type CornerEnds, type FaceKey } from '../../domain/textile/free';
import { faceToward } from '../../domain/flexFaces';
import type { FreeTextile, Point, TextileFill, Variant } from '../../domain/types';
import { profileSize } from '../../foga/profiles';
import { RECIPES, minLength, type FootPlate, type SupportRule, type TextileFrameRecipe } from '../../foga/recipes';
import type { InFrameParams } from '../../rules/rules';
import { minSupports, spreadSupports, type Ends } from '../../foga/supports';
import { bracePoints, buttEnds, cornerLeg, frameParts, fullHeight, printFileName, shortestSplice, splitRail, type FrameParts, type PrintSize } from './common';
import { builtEnds, counterTextiles, freeTextiles, onCounterOf } from '../../domain/textile/mounts';
import type { RunEnds } from './ends';
import { postRuns } from '../../domain/textile/posts';
import { wholeAcrossTees } from './across';
import type { PerEnd } from '../../domain/ends';
import type { TextileId } from '../../domain/ids';
import { EPS } from '../../domain/geom';

export { bracePoints, splitRail };

/** W × H is the visible textile. */
export interface FreeFace extends PrintSize {
  face: FaceKey;
  /** T1A, T1B … */
  pos: string;
  /** Where the face starts, mm along the run from its `from` end: past a corner on the outside, short of it inside. */
  start: number;
  /** Visible textile, m². */
  area: number;
  /** Print area including bleed, m². */
  printArea: number;
  /** Perimeter the silicone edge is pressed in along, m. */
  perimeter: number;
  fill: TextileFill;
  motif: string | null;
  /** Print file name, for a printed face only. */
  fileName: string | null;
  /** Byggeregel X23: the one fabric this face carries across a T's 194 and the frames in line beyond it, by its size
   *  (across.ts). The face's own measures above stay the frame's. */
  whole?: WholeFabric;
  /** Byggeregel X23: sewn into the fabric another face carries across a T (that face's position): no fabric of its own. */
  joined?: string;
}

/** A fabric carried whole across a T (X23): its size, where it starts from the carrying frame's start, its print file,
 *  and the faces sewn into it. */
export interface WholeFabric extends Pick<FreeFace, 'W' | 'start' | 'pw' | 'ph' | 'fw' | 'fh' | 'area' | 'printArea' | 'perimeter' | 'fileName'> {
  with: string[];
}

export interface FreeFrame {
  /** T1, T2 …: one number series for all textile walls, whatever they stand on (X16). */
  pos: string;
  textileId: string;
  /** Frame length, end to end (to the corner point at a 92LTX), mm: the drawn run less half the side deduction and air
   *  at each free end (X8), or less what it stops short of a frame on a wall (X11). */
  length: number;
  /** Where the frame starts, mm from the run's `from` end as built, when it stands in from there. Positions below are
   *  from the frame's start. */
  start?: number;
  /** The run's `from` end as built, where it is not where it was drawn (a door drawn to a system wall moves it back,
   *  Byggeregel X23), m. */
  origin?: Point;
  /** Ends that stop against a system wall or a frame on it (X11, F1): they only stand there. */
  stopped?: PerEnd<boolean>;
  H: number;
  /** Ends at a 92LTX corner post. */
  corners: PerEnd<boolean>;
  /** How many ends are at a corner post (0–2). */
  nCorners: number;
  /** Top rail and bottom rail, each in these cut lengths (spliced when more than one). */
  railCuts: number[];
  /** Where the rails start, mm from the `from` end (past the corner post's leg). */
  railStart: number;
  /** Foot plate: the small one on a short frame. On a counter (`mount` 'disk') it has none. */
  foot: FootPlate;
  /** 43TX uprights at the free ends, each H long. */
  uprights: number;
  /** Byggeregel X23: its share of the 194 posts its ends stand against (a post shared by the runs ending at it). */
  postShare?: number;
  /** Where the feet stand, mm from the `from` end. Corner posts are supports too, but not in this
   *  list. None on a counter. */
  supports: number[];
  /** On a counter (Byggeregel K24): where it is fastened to the counter, mm from the `from` end (placeholder couplings). */
  couplings?: number[];
  /** On a counter: the counter's id. */
  counter?: string;
  /** Where the upright braces stand, mm from the `from` end: by every splice, and between so none are more than
   *  `maxBrace` apart. Not tied to the feet. */
  braces: number[];
  braceLength: number;
  /** The connector in every rail splice: 609 threaded on, or 604 in the channel when both ends are held. */
  spliceCode: string;
  /** Both faces on foot plates; on a counter the one that looks out. */
  faces: FreeFace[];
  mount: 'fotplater' | 'disk';
  /** The frame's top from the floor, mm: on foot plates it stands on the floor; on a counter as high as the counter. */
  top: number;
  /** Ceiling wires holding a frame over the standard wall top (Byggeregel X14, X18), one in each foot plate's place (S9:
   *  every coupling counts as a support), and where, mm along the frame from its start. */
  wires?: number;
  wireAt?: number[];
  /** What it is built of: 43TX rails and uprights, 617 top and bottom at every free end and into every corner post,
   *  the splice connector (`spliceCode`) top and bottom in every rail splice, a foot plate at every support, braces.
   *  The corner posts are shared and counted in calc/textile/production.ts. */
  parts: FrameParts;
}

const mm = (m: number) => Math.round(m * 1000);

/** Byggeregel X16: a textile wall's position, T1, T2 … in drawing order, one series whatever it is mounted on. */
export const textilePos = (v: Pick<Variant, 'textiles'>, id: TextileId) => `T${v.textiles.findIndex((t) => t.id === id) + 1}`;

/**
 * Where the feet stand along a run of `len` mm, measured from its `from` end. A corner post at an
 * end is a support there already. The fewest feet that keep at least `min` supports in all from `minFrom` and up (else
 * one in the middle), no two supports more than `maxGap` apart. A free end gets a foot right at the end; it is pulled
 * in, at most `maxEnd`, only where the gaps would otherwise be more than `maxGap`. The rest are spread evenly between
 * (Bjørn 1.11.2026). `inset`: a foot at a free end stands at least this far in, so the plate does not stick out past
 * the frame (half the plate).
 */
export function supportPoints(len: number, s: SupportRule, corners: Ends = { from: false, to: false }, inset = 0): number[] {
  const pull = (need: number, free: number) => Array.from({ length: free }, () => Math.max(inset, need / free));
  return spreadSupports(len, minSupports(len, s, corners), s, corners, pull).map(Math.round);
}

/** The parts at the supports: one `supportCode` each, or what each fastening is and how many (X19 on a wall, K24 on a
 *  counter). */
function supportParts(mount: RunMount, n: number): [string, number][] {
  if (!mount.fixings) return [[mount.supportCode, n]];
  const by = new Map<string, number>([[mount.supportCode, 0]]);
  for (const f of mount.fixings) by.set(f.code, (by.get(f.code) ?? 0) + (f.n ?? 1));
  return [...by];
}

/** What one run's frame is, mounted on a wall or on foot plates: the parts common to both (Bjørn 7.11.2026: one product). */
export interface RunFrame {
  textileId: string;
  /** Run length, centre of the frame end or corner to the other, mm. */
  length: number;
  H: number;
  corners: PerEnd<boolean>;
  nCorners: number;
  railCuts: number[];
  /** Where the rails start, mm from the `from` end (past the corner post's leg). */
  railStart: number;
  /** Where the supports stand, mm from the `from` end: feet on foot plates, 520 on a wall. */
  supports: number[];
  braces: number[];
  braceLength: number;
  spliceCode: string;
  faces: FreeFace[];
  parts: FrameParts;
}

/** How a run's frame stands: on foot plates (both faces textile), or on a wall face (one face, 520 to the posts). */
export interface RunMount {
  kind: 'fotplater' | 'vegg' | 'disk';
  /** The faces with textile, and their position names. */
  faces: { key: FaceKey; pos: string }[];
  /** How many supports, and the part at each. */
  support: SupportRule;
  supportCode: string;
  /** A free end keeps its support this far in, mm (half the foot plate). */
  inset: number;
  H: number;
  /** Byggeregel X19: on a wall, where it is fastened (mm from the run's `from`) and with what, read from the wall's
   *  posts; then these are the supports instead of the foot plate rule's spread. */
  fixings?: { at: number; code: string; n?: number }[];
}

/**
 * Byggeregler X2, X7, X8: the frame of run t, the same whatever it stands on. Top and bottom rail spliced in equal pieces
 * past maxRail, 43TX uprights at the free ends, a 92LTX corner post shared with the other run at a corner (the rails
 * stop at its leg, the face inside the corner half a frame depth shorter, the one outside as much longer), braces by
 * the splices and between, and supports by the foot plate rule, a corner post counting as one.
 */
export function runFrame(
  t: FreeTextile,
  mount: RunMount,
  r: TextileFrameRecipe,
  s: InFrameParams,
  customer: string,
  ends: CornerEnds = {},
  trim?: PerEnd<number>,
  held?: PerEnd<boolean>,
  /** Ends held otherwise, counted as a corner by the support rule: a door's jamb in a corner (X21). */
  braced?: PerEnd<boolean>,
): RunFrame {
  const depth = profileSize(r.profile).w;
  const leg = cornerLeg(r);
  const H = mount.H;
  const k = s.scale / 100;
  const r1 = (x: number) => Math.round(x * k * 10) / 10;
  const length = mm(runLength(t) - (trim ? trim.from + trim.to : 0));
  const nCorners = (ends.from ? 1 : 0) + (ends.to ? 1 : 0);
  // Rails stop where the corner post's leg ends
  const rail = length - nCorners * leg;
  const railCuts = splitRail(rail, r.maxRail, r.standard, shortestSplice(r));
  const corner = { from: !!ends.from, to: !!ends.to };
  const railStart = ends.from ? leg : 0;
  const splices = railCuts.slice(0, -1).map((_, j) => railStart + railCuts.slice(0, j + 1).reduce((a, x) => a + x, 0));
  const supported = { from: corner.from || !!braced?.from, to: corner.to || !!braced?.to };
  const supports = mount.fixings ? mount.fixings.map((f) => f.at).sort((a, b) => a - b) : supportPoints(length, mount.support, supported, mount.inset);
  const face = (side: FaceKey, fpos: string): FreeFace => {
    const n = runNormal(t, side);
    // The other run leaves the corner toward the inner face: that face is shorter, the outer one longer
    const at = (away: Point | undefined) => (away ? (away[0] * n[0] + away[1] * n[1] > 0 ? -depth / 2 : depth / 2) : 0);
    const W = length + at(ends.from) + at(ends.to);
    const pw = W + 2 * s.bleed;
    const ph = H + 2 * s.bleed;
    const tf = t[side];
    const fill = tf?.fill ?? 'print';
    return {
      face: side,
      pos: fpos,
      W,
      H,
      start: -at(ends.from) || 0,
      pw,
      ph,
      fw: r1(pw),
      fh: r1(ph),
      area: (W * H) / 1e6,
      printArea: (pw * ph) / 1e6,
      perimeter: (2 * (W + H)) / 1000,
      fill,
      motif: fill === 'print' ? (tf?.motif ?? null) : null,
      fileName: fill === 'print' ? printFileName(customer, fpos, { W, H }) : null,
    };
  };
  const freeEnds = 2 - nCorners;
  const braces = bracePoints(length, splices, s.stag, r.spliceBrace);
  // Held at both ends (corner posts, walls) there is no room to thread a splice: 604 in the channel
  // or a splice piece too short for 609 (Byggeregel X9)
  const bothHeld = (corner.from || !!held?.from) && (corner.to || !!held?.to);
  const slide = bothHeld || (railCuts.length > 1 && Math.min(...railCuts.filter((_, i) => i % 2)) < r.splice.threadMin);
  const spliceCode = slide ? r.splice.slide.code : r.splice.thread;
  const perSplice = 2 * (slide ? r.splice.slide.perRail : 1);
  const braceLength = Math.max(0, H - 2 * s.prof);
  // Byggeregel X14: an upright taller than the longest piece is spliced like a rail, with 609 threaded inside
  // (Bjørn 28.11.2026: nothing more; the brace at a rail splice is for the rails)
  const uprightCuts = splitRail(H, r.maxRail, r.standard, shortestSplice(r));
  const uprightSplices = freeEnds * (uprightCuts.length - 1);
  const loose: [string, number][] = [
    [r.corner, 2 * (freeEnds + nCorners)],
    [spliceCode, perSplice * splices.length],
  ];
  if (uprightSplices) {
    const at = loose.find(([c]) => c === r.splice.thread);
    if (at) at[1] += uprightSplices;
    else loose.push([r.splice.thread, uprightSplices]);
  }
  const parts = frameParts(
    r,
    railCuts,
    { qty: freeEnds, cuts: uprightCuts },
    { qty: braces.length, length: braces.length ? braceLength : 0 },
    [...loose, ...supportParts(mount, supports.length)],
    buttEnds(railCuts, corner),
  );
  return {
    textileId: t.id,
    length,
    H,
    corners: corner,
    nCorners,
    railCuts,
    railStart,
    supports,
    braces,
    braceLength,
    spliceCode,
    faces: mount.faces.map((f) => face(f.key, f.pos)),
    parts,
  };
}

export function freeFrames(...a: Parameters<typeof laidFrames>): FreeFrame[] {
  return wholeAcrossTees(a[0], laidFrames(...a), a[2], a[3]);
}

function laidFrames(
  v: Variant,
  r: TextileFrameRecipe,
  s: InFrameParams,
  customer: string,
  /** How each end is built (ends.ts); by default with the app's rules. The calc passes the project's. */
  built: ReadonlyMap<string, RunEnds>,
): FreeFrame[] {
  const f = r.feet;
  const full = fullHeight(s);
  const line = builtEnds(v);
  return freeTextiles(v).map((drawn) => {
    // Built where it is drawn, or moved back from a system wall by a door drawn to the wall's line (X23)
    const t = { ...drawn, ...line.get(drawn.id) };
    // Byggeregel X18: the frame's own height, as on a wall (one product); on foot plates it stands on the floor
    const H = t.height !== undefined ? mm(t.height) : full;
    const pos = textilePos(v, t.id);
    const e = built.get(t.id);
    const trim = e && { from: e.from.trim, to: e.to.trim };
    const length = mm(runLength(t) - (trim ? trim.from + trim.to : 0));
    const foot = length < minLength(f.support) - EPS ? f.smallFoot : f.foot;
    const faces = (['a', 'b'] as const).map((key) => ({ key, pos: `${pos}${key.toUpperCase()}` }));
    // A foot at a free end stands flush with the frame end, not past it (Bjørn 1.11.2026)
    const mount: RunMount = { kind: 'fotplater', faces, support: f.support, supportCode: foot.code, inset: foot.along / 2, H };
    const corners = { from: e?.from.away, to: e?.to.away };
    const held = { from: !!e?.from.held, to: !!e?.to.held };
    const braced = { from: !!e?.from.braced, to: !!e?.to.braced };
    const x = runFrame(t, mount, r, s, customer, corners, trim, held, braced);
    // Byggeregel X23: an end at a 194 is bolted to it, two bolts each in a 505
    const posts = (['from', 'to'] as const).filter((k) => e?.[k].kind === 'post');
    const joint = RECIPES.textileDoor.joint;
    const n = posts.length;
    const parts = n ? { ...x.parts, loose: [...x.parts.loose, [joint.bolt, n * joint.perEnd], [joint.nut, n * joint.perEnd]] as [string, number][] } : x.parts;
    const share = posts.reduce((a, k) => a + 1 / (e?.[k].shared ?? 1), 0);
    const stopped = { from: e?.from.kind === 'stop', to: e?.to.kind === 'stop' };
    return {
      ...x,
      parts,
      ...(share ? { postShare: share } : {}),
      pos,
      ...(trim?.from ? { start: mm(trim.from) } : {}),
      ...(t.from !== drawn.from ? { origin: t.from } : {}),
      ...(stopped.from || stopped.to ? { stopped } : {}),
      foot,
      uprights: 2 - x.nCorners,
      faces: x.faces,
      mount: 'fotplater',
      top: H,
    };
  });
}

/**
 * Byggeregel K24: the frames on counters of Disker og podier, built as every textile wall (X1, `runFrame`): textile on
 * the face that looks out from the counter, as high as the counter, no feet, no 92LTX, fastened to the counter by the
 * foot plate rule with a bridge at the bottom and one at the top at each point (Bjørn 6.12.2026). Its top is as built:
 * the calc lifts it with a counter on inserts (K23).
 */
export function counterFrames(v: Variant, r: TextileFrameRecipe, s: InFrameParams, customer: string): FreeFrame[] {
  return counterTextiles(v).flatMap((t) => {
    const on = onCounterOf(v, t.id);
    if (!on) return [];
    const H = t.height !== undefined ? mm(t.height) : fullHeight(s);
    const pos = textilePos(v, t.id);
    const key: FaceKey = faceToward(t, on.face.normal);
    const length = mm(runLength(t));
    const fix = r.counter.fixing;
    const fixings = supportPoints(length, fix.support).map((at) => ({ at, code: fix.code, n: fix.perPoint }));
    const mount: RunMount = { kind: 'disk', faces: [{ key, pos }], support: fix.support, supportCode: fix.code, inset: 0, H, fixings };
    const x = runFrame(t, mount, r, s, customer);
    return [{ ...x, pos, foot: r.feet.foot, supports: [], couplings: x.supports, counter: on.counter.id, uprights: 2, mount: 'disk', top: H }];
  });
}

/** Byggeregel X7: the 92LTX corner posts, one per corner, shared by the two runs meeting there (on walls or foot
 *  plates), with the height of the frames they join, mm. `full`: a frame's full height by the project's rules
 *  (`fullHeight`), never the default rules: a post the default height beside frames built lower would be wrong. */
/** A 92LTX as built (Byggeregel X7): where it stands, how tall the frames it joins are (mm), the two ways its legs run in
 *  the plan (turned so they follow the two runs, never mirrored), and the frame it is counted with (the first run that
 *  ends at it): plan and 3D draw it from this, never from the runs. */
export interface CornerPost {
  p: Point;
  H: number;
  legs: [Point, Point];
  textileId: string;
}

/** Byggeregel X7: the 92LTX posts, one per corner, where the runs end as built (a door built back from a wall moves a
 *  run and its corner, X23). */
export function cornerPosts(v: Pick<Variant, 'textiles' | 'walls' | 'objects'>, full: number): CornerPost[] {
  const out = new Map<string, CornerPost>();
  const corners = cornerEnds(v);
  const line = builtEnds(v);
  for (const drawn of v.textiles) {
    const t = { ...drawn, ...line.get(drawn.id) };
    const e = corners.get(t.id);
    if (!e) continue;
    // A frame on a wall may be taller than the wall (Byggeregel X14): the post goes its height
    const H = t.height !== undefined ? mm(t.height) : full;
    const [dx, dy] = runDirection(t);
    const ends: [Point, Point, Point | undefined][] = [
      [t.from, [dx, dy], e.from],
      [t.to, [-dx, -dy], e.to],
    ];
    for (const [p, a, b] of ends) {
      const key = `${p[0]},${p[1]}`;
      if (!b || out.has(key)) continue;
      // The outline's legs run along +x and −y; the pair is ordered so it is turned, never mirrored
      const legs: [Point, Point] = a[0] * b[1] - a[1] * b[0] < 0 ? [a, b] : [b, a];
      out.set(key, { p, H, legs, textileId: t.id });
    }
  }
  return [...out.values()];
}

/** Byggeregel X23: the 194 posts, one per point, as tall as the lowest frame ending at it (no foot, Bjørn 6.12.2026;
 *  it only links the frames where they meet, Bjørn 8.12.2026), mm. */
export function textilePostsBuilt(v: Pick<Variant, 'textiles' | 'walls' | 'objects'>, full: number): { p: Point; H: number }[] {
  return postRuns(v).map(({ p, ids }) => ({
    p,
    H: Math.min(...v.textiles.filter((t) => ids.includes(t.id)).map((t) => (t.height !== undefined ? mm(t.height) : full))),
  }));
}

/** The foot plates under free-standing textile walls on the plan, m (X8): 740, or 730 on a short frame, at each support,
 *  `along` the run and `across` it. */
export function textileFootRects(v: Variant, frames: readonly FreeFrame[]): { x0: number; y0: number; x1: number; y1: number; id: string }[] {
  return frames.flatMap((f) => {
    const t = freeTextiles(v).find((x) => x.id === f.textileId);
    if (!t) return [];
    const [dx, dy] = runDirection(t);
    const hx = (Math.abs(dx) * f.foot.along + Math.abs(dy) * f.foot.across) / 2000;
    const hy = (Math.abs(dy) * f.foot.along + Math.abs(dx) * f.foot.across) / 2000;
    return f.supports.map((at) => {
      const [x, y] = alongRun(t, at, f);
      return { x0: x - hx, y0: y - hy, x1: x + hx, y1: y + hy, id: t.id };
    });
  });
}

/** Plan position of a point `at` mm along the run from its `from` end; with `f`, from the frame's own start. */
export function alongRun(t: FreeTextile, at: number, f?: Pick<FreeFrame, 'start' | 'origin'>): Point {
  at += f?.start ?? 0;
  const [dx, dy] = runDirection(t);
  const o = f?.origin ?? t.from;
  return [o[0] + (dx * at) / 1000, o[1] + (dy * at) / 1000];
}
