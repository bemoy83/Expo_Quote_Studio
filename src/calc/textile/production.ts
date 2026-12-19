import { openingsOf } from '../../domain/doorList';
import type { FabricFill, Foil, Point, Textile, TextileFill, TextileWall, Variant, Wall } from '../../domain/types';
import { hasFabric, madeFabric } from '../../domain/textile/fill';
import { wallLabel } from '../../domain/walls';
import { wallDirection } from '../../domain/grid';
import { textileFrameOf, type FootPlate, type TextileFrameRecipe } from '../../foga/recipes';
import { upperFeltOf, wallSection } from '../../foga/section';
import { lowPost, raiseLen, standardPost, wallHeight, wallTop, type InFrameParams, type Rules } from '../../rules/rules';
import { placeFrames } from './placement';
import { endCuts, runEnds } from './ends';
import { RECIPES } from '../../foga/recipes';
import { postEnds, postRuns } from '../../domain/textile/posts';
import { asBuilt } from '../../domain/textile/asBuilt';
import { onWallMount, wallPiece, type FramePiece } from './inFrame';
import { fabricsOf } from './across';
import {
  alongRun,
  cornerPosts,
  textilePostsBuilt,
  type CornerPost,
  counterFrames,
  freeFrames,
  runFrame,
  supportPoints,
  textilePos,
  type FreeFrame,
} from './free';
import { dirOf, EPS_EXACT } from '../../domain/geom';
import { cornerEnds, runDirection } from '../../domain/textile/free';
import { forCustomer, fullHeight, partsLm, postPieces, printFileName } from './common';
import { mountedOn, onLine, outFace, wallTextiles, type MountedOn } from '../../domain/textile/mounts';
import { frameHold, type Fixing } from '../../domain/textile/fixings';
import { bestPosts } from '../wallSupports';
import { doorBuilds, type TextileDoorBuild } from './door';
import type { PerEnd } from '../../domain/ends';

export interface ProductionPiece extends FramePiece {
  pos: string;
  textileId: string;
  wall: string;
  /** Offset along the wall, mm. */
  at: number;
  /** Moved along the wall in an inner corner so it does not overlap another frame, mm, from → to positive
   *  (byggeregel X10). Only when moved. */
  shift?: number;
  /** Ends at a 92LTX corner post, the run's from end being the span's low end (X7). */
  corners: PerEnd<boolean>;
  /** Where the rails start, mm from the run's from end (past the corner post's leg). */
  railStart: number;
  /** Where the run's from end is, mm along the wall from its start: braces, rails and textile are measured from it. */
  runAt: number;
  /** The frame as built along its wall, mm from the wall's start, low end first: from the run's start (moved in an inner
   *  corner, X10; in at a 194, X23) its run length on, to the 92LTX's centre in a corner (X7). What the plan measures. */
  along: [number, number];
  /** Byggeregel X23: how far each end stands in from the drawn run, at a 194, mm. Only when it does. */
  trim?: PerEnd<number>;
  /** Byggeregel X23: its share of the 194 posts its ends stand at (one post shared by the frames ending there). */
  postShare?: number;
  fill: TextileFill;
  motif: string | null;
  /** Print file name, for a printed textile only. */
  fileName: string | null;
  /** Ceiling wires holding a frame that reaches over its wall's top (Byggeregel X14), by the foot plate rule. */
  wires?: number;
  /** Where the wires are, mm along the frame from its start (as the braces). */
  wireAt?: number[];
  /** The same, mm along its wall from the wall's start: for the plan and the elevation. */
  wireAlong?: number[];
  /** The frame's top from the floor, mm. */
  top: number;
  /** Byggeregel X19: foot plates under the part past the wall's end, mm along the frame from its run's start. */
  feetAt?: number[];
  foot?: FootPlate;
}

export interface Production {
  /** Frames on system walls. */
  pieces: ProductionPiece[];
  /** Frittstående tekstilvegger, each with textile on both faces, and frames on counters (K24, `mount` 'disk') with
   *  textile on the face that looks out: the runs that stand on no system wall. */
  free: FreeFrame[];
  /** Their length in all, m. */
  freeLm: number;
  /** Every ceiling wire holding a textile frame (Byggeregel X14, X18): on frames over their wall's top or, on foot
   *  plates, over the standard wall top, and one at each 92LTX corner between them. Where it is in the plan, how high
   *  it hangs from (mm) and the way the frame runs there, for the V across it. */
  textileWires: { at: Point; top: number; dir: Point; textileId: string }[];
  /** Byggeregel X21: the doors in textile walls, leaf and header, between the runs that are their jambs. */
  doors: TextileDoorBuild[];
  /** 92LTX corner posts, each shared by the two runs meeting there (on walls or foot plates), by length `H` (mm). */
  cornerPosts: { qty: number; H: number }[];
  /** Each 92LTX as built: where it stands, how tall (mm), its legs and its frame. What plan and 3D draw. */
  cornerAt: CornerPost[];
  /** Byggeregel X23: the 194 posts where textile walls meet without a 92LTX, each where it stands and how tall, mm;
   *  `floor` where only frames on walls end at it (they stand on the floor, not on foot
   *  plates), so it stands flush with them. */
  textilePosts: { p: Point; H: number; floor?: true }[];
  /** Textile to produce (printed and white, not the customer's own), including bleed, m². */
  area: number;
  /** Aluminium profile including braces and corner posts, all frames, m. */
  lm: number;
}

const mm = (m: number) => Math.round(m * 1000);

/** The point `along` mm from wall w's start on the centre line of a frame on face `side`. */
const wallPoint = (w: Wall, side: 1 | -1, along: number): Point => onLine(w, side, along / 1000);

/** How far along wall w point p lies, m from its start. */
function alongWall(w: Wall, p: readonly [number, number]): number {
  const [dx, dy] = wallDirection(w);
  return (p[0] - w.from[0]) * dx + (p[1] - w.from[1]) * dy;
}

/** Height in mm for the frame: the textile's own height when it has one other than full height (lower, or taller over
 *  the wall's top, Byggeregel X14), else undefined for full height. */
export function textileHeightMm(t: TextileWall, s: InFrameParams): number | undefined {
  if (t.height === undefined) return undefined;
  const h = mm(t.height);
  return h !== fullHeight(s) ? h : undefined;
}

/**
 * Byggeregel X19, X2, X8: how a frame on a wall is held, mm from its run's `from` (`frameHold`): the fewest of the
 * posts it can be fastened to that keep the foot plate rule (520, or the placeholder where a standing 43TX covers the
 * post; a 92LTX corner counting as one), the post holding a part past the wall's end always among them, and the foot
 * plates under that part. `fixings` lists both, as the supports of the frame.
 */
function wallFixings(
  v: Variant,
  rules: Rules,
  r: TextileFrameRecipe,
  run: Textile,
  m: MountedOn,
  ends: { from: unknown; to: unknown } | undefined,
): { fixings: Fixing[]; feetAt: number[]; foot: FootPlate } {
  const [dx, dy] = wallDirection(m.wall);
  const fwd = (run.to[0] - run.from[0]) * dx + (run.to[1] - run.from[1]) * dy >= 0;
  const held = fwd ? { from: !!ends?.from, to: !!ends?.to } : { from: !!ends?.to, to: !!ends?.from };
  const hold = frameHold(v, rules, m.wall, m.t0, m.t1, held);
  // On the wall the fewest posts that keep the rule; a post holding a part past the wall's end is always one of them
  const a = hold.forced.from ?? m.t0;
  const b = hold.forced.to ?? m.t1;
  const stops = { from: held.from || hold.forced.from !== undefined, to: held.to || hold.forced.to !== undefined };
  const between = hold.fixings
    .map((f) => f.at)
    .filter((x) => (hold.forced.from === undefined || x >= a - EPS_EXACT) && (hold.forced.to === undefined || x <= b + EPS_EXACT));
  const chosen = new Set([...bestPosts(a, b, between, stops, r.wall.fixing.support), ...Object.values(hold.forced)]);
  const start = alongWall(m.wall, run.from);
  const fromRun = (u: number) => mm(Math.abs(u - start));
  const feetAt = hold.feet.map(fromRun).sort((x, y) => x - y);
  return {
    fixings: [
      ...hold.fixings.filter((f) => chosen.has(f.at)).map((f) => ({ at: fromRun(f.at), code: f.code })),
      ...feetAt.map((at) => ({ at, code: hold.foot.code })),
    ],
    feetAt,
    foot: hold.foot,
  };
}

export function production(sketch: Variant, rules: Rules, customer: string): Production {
  // Byggeregel X2, X19: the frames where the project's rules put them
  const v = asBuilt(sketch, rules);
  const s = rules.textile.inFrame;
  const r = textileFrameOf(s);
  const pieces: ProductionPiece[] = [];
  const wiresAt: Production['textileWires'] = [];
  const placed = placeFrames(v, rules);
  const shiftOf = new Map(placed.map((f) => [f.t.id, f.shift]));
  const corners = cornerEnds(v);
  const runs = new Map(v.textiles.map((t) => [t.id, t]));
  // One frame calc for every run (X1): on a wall it has one face with textile and 520 to the posts
  for (const t of wallTextiles(v)) {
    const m = mountedOn(v, t.id);
    const drawn = runs.get(t.id);
    if (!m || !drawn) continue;
    // Byggeregel X23: an end at a 194 (a corner with another frame on a wall, X7) stops against its face
    const pe = postEnds(v, drawn);
    const cut = endCuts(v, rules, drawn);
    const run = cut.from || cut.to ? trimRun(drawn, cut) : drawn;
    const atPost = { from: pe.from > 0, to: pe.to > 0 };
    const pos = textilePos(v, t.id);
    const H = textileHeightMm(t, s) ?? fullHeight(s);
    const k = corners.get(t.id);
    const hold = wallFixings(v, rules, r, run, m, { from: !!k?.from || atPost.from, to: !!k?.to || atPost.to });
    const x = runFrame(run, { ...onWallMount(r, outFace(run, m.wall, m.side), pos, H), fixings: hold.fixings }, r, s, customer, k, undefined, atPost, atPost);
    const f = x.faces[0];
    // Byggeregel X23: an end at a 194 is bolted to it, two bolts each in a 505, and shares the post's cost
    const nPost = (atPost.from ? 1 : 0) + (atPost.to ? 1 : 0);
    const joint = RECIPES.textileDoor.joint;
    const parts = nPost
      ? { ...x.parts, loose: [...x.parts.loose, [joint.bolt, nPost * joint.perEnd], [joint.nut, nPost * joint.perEnd]] as [string, number][] }
      : x.parts;
    const postShare = (atPost.from ? 1 / pe.from : 0) + (atPost.to ? 1 / pe.to : 0);
    // Byggeregel X14: over the wall's top the posts do not hold it, a wire from the ceiling does, spread by the foot
    // plate rule along the frame (as S3, S9). Every coupling counts as a support, as a corner does (Bjørn 16.12.2026:
    // two frames coupled into a corner hold each other along their legs): a 92LTX, a 194
    const top = H;
    const over = top > wallTop(m.wall);
    const coupled = { from: x.corners.from || atPost.from, to: x.corners.to || atPost.to };
    const wireAt = over ? supportPoints(x.length, r.feet.support, coupled) : [];
    const wires = wireAt.length;
    // Along the wall: the run's start, the shift in an inner corner (X10), then along the run one way or the other
    const [wx, wy] = wallDirection(m.wall);
    const sign = (run.to[0] - run.from[0]) * wx + (run.to[1] - run.from[1]) * wy >= 0 ? 1 : -1;
    const start = mm(alongWall(m.wall, run.from)) + (shiftOf.get(t.id) ? mm(shiftOf.get(t.id)!) : 0);
    const wireAlong = wireAt.map((a) => start + sign * a);
    for (const a of wireAt) wiresAt.push({ at: wallPoint(m.wall, m.side, start + sign * a), top, dir: [wx * sign, wy * sign], textileId: t.id });
    pieces.push({
      ...wallPiece({ ...x, parts }, mm(t.width)),
      ...(postShare ? { postShare } : {}),
      pos,
      textileId: t.id,
      wall: wallLabel(m.wall),
      at: mm(t.from),
      ...(shiftOf.get(t.id) ? { shift: mm(shiftOf.get(t.id)!) } : {}),
      corners: x.corners,
      railStart: x.railStart,
      runAt: mm(alongWall(m.wall, run.from)),
      along: [Math.min(start, start + sign * x.length), Math.max(start, start + sign * x.length)],
      ...(cut.from || cut.to ? { trim: { from: mm(cut.from), to: mm(cut.to) } } : {}),
      fill: f.fill,
      motif: f.motif,
      fileName: f.fileName,
      top,
      ...(wires ? { wires, wireAt, wireAlong } : {}),
      ...(hold.feetAt.length ? { feetAt: hold.feetAt, foot: hold.foot } : {}),
    });
  }
  // Free-standing runs stop at a frame on the wall they end at (byggeregel X11)
  const free = freeFrames(v, r, s, customer, runEnds(v, rules, placed))
    .map((f) => {
      // Byggeregel X14, X18, S9: on foot plates over the standard wall top a wire takes each foot plate's place (Bjørn
      // 16.12.2026: the foot plate rule, as a Flex wall): every coupling (92LTX, 194, a door's jamb in a corner) counts as
      // a support, so a frame held at both ends has none
      if (f.top <= mm(wallHeight())) return f;
      const run = runs.get(f.textileId)!;
      const wireAt = f.supports;
      for (const a of wireAt) wiresAt.push({ at: alongRun(run, a, f), top: f.top, dir: runDirection(run), textileId: f.textileId });
      return { ...f, wires: wireAt.length, wireAt };
    })
    .concat(counterFrames(v, r, s, customer));
  // The 92LTX stands on an end cap and has one on top, so it is cut shorter than the frames it joins
  const heights = new Map<number, number>();
  const cornerAt = cornerPosts(v, fullHeight(s));
  for (const p of cornerAt) for (const H of postPieces(p.H)) heights.set(H, (heights.get(H) ?? 0) + 1);
  const posts = [...heights].map(([H, qty]) => ({ qty, H }));
  // Byggeregel X21, X14, S9 (Bjørn 16.12.2026): a door taller than the standard top has its header spanning free over
  // its jambs, hung in wire by the foot plate rule as a Flex door in a raised wall: a jamb coupled into a corner holds
  // it, its own 194s stand on foot plates and take a wire in their place
  const doors = doorBuilds(v, r, s, customer).map((d) => {
    if (d.top <= mm(wallHeight())) return d;
    const dir = dirOf({ from: d.a, to: d.b });
    const along = (p: Point) => mm((p[0] - d.a[0]) * dir[0] + (p[1] - d.a[1]) * dir[1]);
    const wireAt = d.own.length ? d.own.map((o) => along(o.p)) : supportPoints(d.header.W, r.feet.support, d.held);
    for (const a of wireAt) wiresAt.push({ at: [d.a[0] + (dir[0] * a) / 1000, d.a[1] + (dir[1] * a) / 1000], top: d.top, dir, textileId: d.id });
    return wireAt.length ? { ...d, wireAt } : d;
  });
  const mountedIds = new Set(pieces.map((p) => p.textileId));
  const wallsOnly = new Map(postRuns(v).map(({ p, ids }) => [`${p[0]},${p[1]}`, ids.every((id) => mountedIds.has(id))]));
  const onlyWalls = (p: Point) => !!wallsOnly.get(`${p[0]},${p[1]}`);
  const posts194 = textilePostsBuilt(v, fullHeight(s)).map((x) => (onlyWalls(x.p) ? { ...x, floor: true as const } : x));
  return {
    pieces,
    free,
    doors,
    freeLm: free.reduce((a, f) => a + f.length, 0) / 1000,
    textileWires: wiresAt,
    cornerPosts: posts,
    cornerAt,
    textilePosts: [...posts194, ...doors.flatMap((d) => d.own)],
    area:
      pieces.filter((p) => madeFabric(p.fill)).reduce((a, p) => a + p.area, 0) +
      free
        .flatMap(fabricsOf)
        .filter((x) => madeFabric(x.fill))
        .reduce((a, x) => a + x.printArea, 0) +
      doors
        .flatMap((d) => d.faces)
        .filter((x) => madeFabric(x.fill))
        .reduce((a, x) => a + (x.pw * x.ph) / 1e6, 0),
    lm:
      pieces.reduce((a, p) => a + p.lm, 0) +
      free.reduce((a, f) => a + partsLm(f.parts), 0) +
      doors.reduce((a, d) => a + partsLm(d.leaf.parts) + partsLm(d.header.parts), 0) +
      posts.reduce((a, p) => a + p.qty * p.H, 0) / 1000 +
      posts194.reduce((a, p) => a + p.H, 0) / 1000,
  };
}

/** Every textile to fit, InFrame frames and both faces of each free-standing wall: picking list and work order. */
export interface TextileRow {
  pos: string;
  /** Where it goes: the wall, or the free-standing wall and face. */
  where: string;
  W: number;
  H: number;
  pw: number;
  ph: number;
  /** File size at scale, mm, one decimal: textiles only. */
  fw?: number;
  fh?: number;
  fill: FabricFill;
  fileName: string | null;
  /** Foil over a whole wall plate: no frame, the print is the plate's size. */
  foil?: boolean;
}

/**
 * Prints over whole wall plates (foil), one file per plate. A motif stretched over several plates says which part of
 * it each plate is, left to right as seen from the face: «plate 3 av 6».
 */
export function foilRows(v: Variant, plate: { width: number; height: number }, customer: string): TextileRow[] {
  const walls = new Map(v.walls.map((w) => [w.id, w]));
  const full = v.foils.filter((f) => f.full && walls.has(f.wallId));
  const runs = new Map<string, Foil[]>();
  for (const f of full) if (f.run) runs.set(f.run, [...(runs.get(f.run) ?? []), f]);
  for (const r of runs.values()) r.sort((a, b) => (a.crop?.[0] ?? 0) - (b.crop?.[0] ?? 0));
  const doors = new Set(openingsOf(v).map((o) => `${o.wallId}|${o.module}`));
  return full.map((f, i) => {
    const pos = `F${i + 1}`;
    const run = f.run ? runs.get(f.run) : undefined;
    const part = run && run.length > 1 ? ` · ${run.indexOf(f) + 1} av ${run.length}` : '';
    const door = doors.has(`${f.wallId}|${f.module}`) ? (f.door === 'header' ? ', overstykke' : f.door === 'leaf' ? ', dørblad' : ', dør') : '';
    // On an upper felt (V20) its plate, as the section builds it
    const w = walls.get(f.wallId)!;
    const up = f.upper && raiseLen(w) ? upperFeltOf(standardPost(), raiseLen(w)).plate : 0;
    // On a lav vegg (V23) its light opening, as the standard plate's
    const low = lowPost(w);
    const lf = low !== undefined ? wallSection(low, standardPost()).felts[0] : undefined;
    const size = { W: plate.width, H: up || (lf ? lf.y1 - lf.y0 : plate.height) };
    return {
      pos,
      where: `${wallLabel(w)}, ${up ? 'øvre felt' : 'plate'} ${f.module + 1}${up ? '' : door}${part}`,
      ...size,
      pw: size.W,
      ph: size.H,
      fill: 'print' as const,
      fileName: printFileName(customer, pos, size),
      foil: true,
    };
  });
}

/** The rows with a print file the customer delivers (printed textiles), for the quote. */
export const printFiles = (P: Production, customer: string): TextileRow[] => textileRows(P, customer).filter((r) => r.fileName);

export const FILL_NAME: Record<FabricFill, string> = { print: 'Trykt tekstil', white: 'Hvit tekstil', reuse: 'Kundens tekstil' };

/** In position order, T1, T2 …, on a wall and on foot plates alike (X16). A face without textile (X20) has nothing to
 *  fit and no row. Print files are named for `customer` (the calculation makes them without one). */
export function textileRows(P: Production, customer = ''): TextileRow[] {
  const n = (pos: string) => parseInt(pos.slice(1), 10);
  const rows: (Omit<TextileRow, 'fill'> & { fill: TextileFill })[] = [
    ...P.pieces.map((p) => ({ pos: p.pos, where: p.wall, W: p.W, H: p.H, pw: p.pw, ph: p.ph, fw: p.fw, fh: p.fh, fill: p.fill, fileName: p.fileName })),
    ...P.free.flatMap((f) =>
      fabricsOf(f).map((x) => ({
        pos: x.pos,
        where:
          f.mount === 'disk'
            ? `${f.pos} på disk`
            : `${f.pos} frittstående, side ${x.face.toUpperCase()}${x.whole ? `, hel over stolpe 194 med ${x.whole.with.join(', ')}` : ''}`,
        W: x.W,
        H: x.H,
        pw: x.pw,
        ph: x.ph,
        fw: x.fw,
        fh: x.fh,
        fill: x.fill,
        fileName: x.fileName,
      })),
    ),
    ...P.doors.flatMap((d) =>
      d.faces.map((x) => ({
        pos: x.pos,
        where: `${d.pos} ${x.part === 'leaf' ? 'dørblad' : 'overstykke'}, side ${x.face.toUpperCase()}`,
        W: x.W,
        H: x.H,
        pw: x.pw,
        ph: x.ph,
        fw: x.fw,
        fh: x.fh,
        fill: x.fill,
        fileName: x.fileName,
      })),
    ),
  ];
  return rows
    .flatMap((r) => (hasFabric(r.fill) ? [{ ...r, fill: r.fill, fileName: r.fileName && forCustomer(r.fileName, customer) }] : []))
    .sort((a, b) => n(a.pos) - n(b.pos));
}

/** Run t with its ends moved in along it by `cut` (m), as the frame stands. */
function trimRun(t: Textile, cut: PerEnd<number>): Textile {
  const [dx, dy] = runDirection(t);
  return { ...t, from: [t.from[0] + dx * cut.from, t.from[1] + dy * cut.from], to: [t.to[0] - dx * cut.to, t.to[1] - dy * cut.to] };
}

/** Byggeregel X18: what the calc built for textile wall `id`, read the same way whatever it stands on: its position,
 *  height, rails and the visible faces (one on a wall, two on foot plates). */
export interface BuiltFrame {
  pos: string;
  textileId: string;
  mount: 'vegg' | 'fotplater' | 'disk';
  H: number;
  /** The frame's top from the floor, mm. */
  top: number;
  nCorners: number;
  railCuts: number[];
  /** Run length, mm (the rails of a frame without corners). */
  length: number;
  /** Where the frame starts, mm from the drawn run's from end, when it stands in from there (X8, X11). */
  start?: number;
  /** Ends that stop against a system wall or a frame on it (X11). */
  stopped?: PerEnd<boolean>;
  faces: { pos: string; W: number }[];
  wires: number;
}

/** Byggeregel X18: textile wall `id`'s frame as built, end to end (to a 92LTX's centre in a corner), mm: what the plan's
 *  chain and the drawer's «Lengde» show (Bjørn 16.12.2026: the frame's size governs all decor). */
export function frameSize(P: Production, id: string): number | undefined {
  const p = P.pieces.find((x) => x.textileId === id);
  if (p) return p.along[1] - p.along[0];
  return P.free.find((x) => x.textileId === id)?.length;
}

export function builtFrame(P: Production, id: string): BuiltFrame | undefined {
  const p = P.pieces.find((x) => x.textileId === id);
  if (p) {
    const n = (p.corners.from ? 1 : 0) + (p.corners.to ? 1 : 0);
    return {
      pos: p.pos,
      textileId: id,
      mount: 'vegg',
      H: p.H,
      top: p.top,
      nCorners: n,
      railCuts: p.railCuts,
      length: p.railCuts.reduce((a, x) => a + x, 0),
      faces: [{ pos: p.pos, W: p.W }],
      wires: p.wires ?? 0,
    };
  }
  const f = P.free.find((x) => x.textileId === id);
  if (!f) return undefined;
  return {
    pos: f.pos,
    textileId: id,
    mount: f.mount,
    H: f.H,
    top: f.top,
    nCorners: f.nCorners,
    railCuts: f.railCuts,
    length: f.length,
    ...(f.start ? { start: f.start } : {}),
    ...(f.stopped ? { stopped: f.stopped } : {}),
    faces: f.faces.map((x) => ({ pos: x.pos, W: x.W })),
    wires: f.wires ?? 0,
  };
}
