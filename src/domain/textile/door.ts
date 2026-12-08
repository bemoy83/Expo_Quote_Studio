// Byggeregel X21: a textile door (Bjørn 6.12.2026), a section of its own between two drawn points (Bjørn 8.12.2026:
// own decor on leaf and header, plan «Tekstilmotoren fra grunnen», step 5). Its points are one door module apart (1000
// c/c, as a Flex door between post centres), and each is the centre of a jamb, read from what stands there as every
// coupling is: a textile wall ending at it in line or in a corner (its end upright is the jamb), a 194, a Flex post, or
// a 194 of its own on a foot plate on open floor. Between the jambs the leaf and the header, all 43TX. Putting a door in
// a textile wall splits the wall in two at its points; taking it away joins them again.
import { RECIPES } from '../../foga/recipes';
import { cornerJamb, doorModule, doorOut, endOut, openingWidth, postAt, postEnds } from './posts';
import { aimAt, poseOf, type DoorPose } from '../doorPose';
import { RUN_UNIT, TEXTILE_UNIT } from '../runDraw';
import { nextId } from '../ids';
import { samePoint, dirOf, distToSegment, dot, leftOf, lengthOf, pointOut, r3, onStand } from '../geom';
import { wallDirection, wallModules } from '../grid';
import type { FreeTextile, Point, Textile, TextileDoor, TextileFace, Variant } from '../types';
import { wallHeight, type Rules } from '../../rules/rules';
import { tooShort, type TextileStep } from './limits';
import { contact, cornerEnds } from './corners';
import { freeTextiles, mountedOn, nodeEnds, putOnWall, standsFree, wallTextiles } from './mounts';

const EPS = 1e-6;
const near = (a: Point, b: Point) => samePoint(a, b, 1e-4);

export { cornerJamb, doorModule, openingWidth } from './posts';

/** One jamb of a door that is a textile wall: the run whose end it is, which end, whether it meets the door's line at a
 *  right angle (`corner`), and which of the door's points it is at. Either way the run's end is half a profile from the
 *  opening. */
export interface Jamb {
  run: FreeTextile;
  end: 'from' | 'to';
  corner: boolean;
  at: 'from' | 'to';
}

/** A textile door as it stands: the door, its opening from `a` (by its `from` point) to `b`, the way along it (`dir`,
 *  a → b), and what its jambs are. */
export interface DoorAt {
  id: string;
  door: TextileDoor;
  a: Point;
  b: Point;
  dir: Point;
  /** The textile walls that are its jambs, at most one at each point. */
  jambs: Jamb[];
  /** The 194s and Flex posts it hangs on (Byggeregel X23; Bjørn 6.12.2026: any Flex post, a wall's end, in a T or in
   *  line, all channels of Flex and Fabric are alike). */
  posts: Point[];
  /** Its own 194s, on a foot plate with the pin in the centre channel, where nothing else is there to hang on (X23). */
  own: Point[];
  /** A point on a system wall mid-felt or in a frame on a wall: nothing to hang on there (not built yet). */
  open?: boolean;
}

/** Is the door built: a jamb at each of its points? */
export const doorBuilt = (d: Pick<DoorAt, 'open'>) => !d.open;

/** What the doors are read from. */
export type DoorScene = Pick<Variant, 'textiles' | 'walls' | 'objects'> & Partial<Pick<Variant, 'textileDoors'>>;

/** Is there a Flex post at p a door coming along `out` can end on: an end of a wall module there (every module ends
 *  on a post), and no wall going from it back into the opening. */
export function flexPostAt(v: Pick<Variant, 'walls'>, p: Point, out: Point): boolean {
  let post = false;
  for (const w of v.walls) {
    for (const m of wallModules(w)) {
      for (const [a, b] of [[m.a, m.b], [m.b, m.a]] as const) {
        if (!near(a, p)) continue;
        post = true;
        const u: Point = [b[0] - a[0], b[1] - a[1]];
        if (Math.abs(u[0] * out[1] - u[1] * out[0]) < EPS && dot(u, out) < 0) return false;
      }
    }
  }
  return post;
}

/** The hinge as stored: only −1 (at `to`) is written. */
const hingeOf = (hinge: number | undefined): { hinge?: -1 } => (hinge === -1 ? { hinge: -1 } : {});
/** The other side, or the other jamb. */
const other = (x: 1 | -1 | undefined): 1 | -1 => (x === -1 ? 1 : -1);

/** Does a door have a point at p? */
export const doorAtPoint = (v: Partial<Pick<Variant, 'textileDoors'>>, p: Point) => (v.textileDoors ?? []).some((d) => near(d.from, p) || near(d.to, p));

/** Byggeregel X21: every textile door in the variant, as it stands. */
export function textileDoors(v: DoorScene): DoorAt[] {
  if (!v.textileDoors?.length) return [];
  const runs = freeTextiles(v);
  return v.textileDoors.map((d) => doorAt(v, runs, d));
}

/** What stands at each of door d's points, and its opening: half a profile in from each point. */
function doorAt(v: DoorScene, runs: readonly FreeTextile[], d: TextileDoor): DoorAt {
  const j = cornerJamb();
  const dir = dirOf(d);
  const jambs: Jamb[] = [];
  const posts: Point[] = [];
  const own: Point[] = [];
  let open = false;
  for (const [at, p, o] of [['from', d.from, [-dir[0], -dir[1]]], ['to', d.to, dir]] as ['from' | 'to', Point, Point][]) {
    const jamb = runJamb(runs, p, o, at);
    // A 194 there is the jamb itself, whatever runs end at it (X23); they are still joined through the door (M1)
    if (jamb) jambs.push(jamb);
    if (postAt(v, p)) posts.push(p);
    else if (jamb) continue;
    else if (flexPostAt(v, p, o)) posts.push(p);
    else if (clearOfWalls(v, p)) own.push(p);
    else open = true;
  }
  return { id: d.id, door: d, a: pointOut(d.from, dir, j), b: pointOut(d.to, dir, -j), dir, jambs, posts, own, ...(open ? { open } : {}) };
}

/** The run ending at p that is a jamb of a door going away from p along −o (o: out of the door): in line, leaving away
 *  from the opening, else at a right angle, in a corner. */
function runJamb(runs: readonly FreeTextile[], p: Point, o: Point, at: 'from' | 'to'): Jamb | undefined {
  let corner: Jamb | undefined;
  for (const run of runs) {
    for (const end of ['from', 'to'] as const) {
      if (!near(run[end], p)) continue;
      const e = endOut(run, end);
      if (near(e, [-o[0], -o[1]])) return { run, end, corner: false, at };
      if (!corner && Math.abs(dot(e, o)) < EPS) corner = { run, end, corner: true, at };
    }
  }
  return corner;
}

/** The faces of a door going out from run t's end `end` along `o`, as the run's: on the side of the run's face that
 *  side shows, in line; in a corner, the face turned toward the opening on the side the run stands, the other one on
 *  the other side. */
export function facesFrom(t: Pick<Textile, 'from' | 'to' | 'a' | 'b'>, end: 'from' | 'to', o: Point): Pick<TextileDoor, 'a' | 'b'> {
  const d = dirOf(t);
  const nA = leftOf(d);
  const face = (s: 1 | -1): 'a' | 'b' => {
    const n: Point = [leftOf(o)[0] * s, leftOf(o)[1] * s];
    if (Math.abs(dot(d, o)) > 1 - EPS) return dot(nA, n) > 0 ? 'a' : 'b';
    const toward = dot(nA, o) > 0 ? 'a' : 'b';
    const runSide = dot(n, endOut(t, end)) < 0;
    return runSide ? toward : toward === 'a' ? 'b' : 'a';
  };
  return facesAs(t[face(1)], t[face(-1)]);
}

const facesAs = (a: TextileFace | undefined, b: TextileFace | undefined): Pick<TextileDoor, 'a' | 'b'> => ({ ...(a ? { a } : {}), ...(b ? { b } : {}) });

/** The side a textile door swings to, as the shared door pose counts it (domain/doorPose.ts): 1 left of a → b. */
export const doorSide = (x: Pick<DoorAt, 'door'>): 1 | -1 => x.door.swing ?? 1;

/** How the door lies in the plan: the shared door pose (domain/doorPose.ts), as a Flex door's. */
export const textileDoorPose = (x: Pick<DoorAt, 'a' | 'b' | 'door'>, leaf = RECIPES.textileDoor.leaf.w / 1000): DoorPose => poseOf(x.a, x.b, x.door.hinge ?? 1, doorSide(x), leaf);

/** A run's ends that are a door's jamb; `corner`: in a corner, held there by the door's header as by a 92LTX
 *  (Bjørn 6.12.2026: it counts as a corner for the foot plate rule; a jamb in line follows the rule as a free end). */
export interface DoorEnds {
  from: boolean;
  to: boolean;
  trim: { from: number; to: number };
  corner: { from: boolean; to: boolean };
}

/** The run ends that are a jamb of a built door, by run. The wall there is the jamb itself, its end upright, hinge
 *  side or not (Bjørn 6.12.2026: a door gets a post of its own only where it cannot couple straight onto the textile
 *  wall facing it); the upright is centred on the drawn point, so the frame reaches half a profile past it (`trim`
 *  negative), in line as in a corner, and its end is flush with the leaf and header. */
export function doorEnds(v: DoorScene): Map<string, DoorEnds> {
  const out = new Map<string, DoorEnds>();
  const mark = (x: Jamb) => {
    const e = out.get(x.run.id) ?? { from: false, to: false, trim: { from: 0, to: 0 }, corner: { from: false, to: false } };
    e[x.end] = true;
    e.trim[x.end] = -cornerJamb();
    if (x.corner) e.corner[x.end] = true;
    out.set(x.run.id, e);
  };
  for (const d of textileDoors(v)) {
    if (!doorBuilt(d)) continue;
    // At a 194 the post is the jamb, the runs end against it (Byggeregel X23)
    for (const x of d.jambs) if (!postAt(v, x.run[x.end])) mark(x);
  }
  return out;
}

/** The two runs a built door joins, as pairs of ids (Byggeregel M1: they move as one). */
export const doorLinks = (v: DoorScene): [string, string][] =>
  textileDoors(v).flatMap((d) => (d.jambs.length === 2 ? [[d.jambs[0].run.id, d.jambs[1].run.id] as [string, string]] : []));

/** The textile walls that are a door's jambs: none for a door on posts only. */
export const doorRuns = (d: Pick<DoorAt, 'jambs'>): FreeTextile[] => d.jambs.map((x) => x.run);

/**
 * Byggeregel X21: the doors in `after` follow a textile wall whose end was a jamb in `before` and moved, when nothing
 * ends at the door's point any more (a wall moved, turned or stretched): the door goes along as one. A door the edit
 * itself changed, or a point a wall still ends at (a wall split for a door), stays.
 */
export function carryDoors(before: DoorScene, after: Variant): Variant {
  if (!after.textileDoors?.length || before.textiles === after.textiles) return after;
  const was = new Map((before.textileDoors ?? []).map((d) => [d.id, d]));
  const now = new Map(after.textiles.map((t) => [t.id, t]));
  const ends = after.textiles.flatMap((t) => [t.from, t.to]);
  let changed = false;
  const doors = after.textileDoors.map((d) => {
    const w = was.get(d.id);
    if (!w || !near(w.from, d.from) || !near(w.to, d.to)) return d;
    for (const p of [d.from, d.to]) {
      if (ends.some((e) => near(e, p))) continue;
      for (const t of before.textiles) {
        for (const e of ['from', 'to'] as const) {
          const n = now.get(t.id);
          if (!near(t[e], p) || !n || near(n[e], p)) continue;
          const [dx, dy] = [n[e][0] - p[0], n[e][1] - p[1]];
          changed = true;
          return { ...d, from: [r3(d.from[0] + dx), r3(d.from[1] + dy)] as Point, to: [r3(d.to[0] + dx), r3(d.to[1] + dy)] as Point };
        }
      }
    }
    return d;
  });
  return changed ? { ...after, textileDoors: doors } : after;
}

/** The step the door's left edge snaps to along the run, m: whole metres, 250 with Fin, 10 mm with Fri. */
const stepOf = (step: TextileStep) => (step === 'free' ? TEXTILE_UNIT : step === 'standard' ? RUN_UNIT : 1);

/**
 * Byggeregel X21: put a door in run `id` where q is (the door module centred on it, its start snapped along the run by
 * `step`). The run is split in two at the door's points: the part before keeps its id, the part after is a new run, and
 * the door between them takes the run's faces. Each side must be at least the shortest textile wall (X17), and the wall
 * as tall as a standard frame, so the header has room over the leaf. At an end of the run that is a corner, a door
 * pressed less than half a door from it goes into the corner (Bjørn 6.12.2026): the wall at a right angle is its jamb
 * there, and the run's piece between goes; a run exactly one door module between two corners becomes the door. `aim`:
 * the pointer dragged out from the press, as with a Flex door (D-regler, doorAim): the leaf swings to its side and
 * hangs on the jamb of its half of the opening; under DOOR_AIM_MIN from the line, or none, the defaults (side A, the
 * first jamb). `a`, `b`: the opening, for the pen.
 */
export function placeTextileDoor(
  v: Variant,
  rules: Rules,
  id: string,
  q: Point,
  step: TextileStep = 'metre',
  aim?: Point | null,
): { v: Variant; door: string; a: Point; b: Point } | { error: string } {
  const r = putTextileDoor(v, rules, id, q, step, aim);
  if ('error' in r) return r;
  // Never a door without a jamb at each side (Bjørn 8.12.2026: a door into the corner of a frame on a system wall
  // put its own 194 on that frame)
  const d = textileDoors(r.v).find((x) => x.id === r.door);
  if (!d || !doorBuilt(d)) return { error: NO_JAMB };
  return r;
}

/** Why a door cannot go where its jamb would be a frame on a system wall (not built yet, docs/ikke-bygget.md). */
const ON_FRAME = 'Dør med karm i en tekstilramme på systemvegg er ikke bygget ennå';
const NO_JAMB = 'Døren har ingen karm å henge i her';

/** The textile walls that do not stand free: frames on system walls (X13) and on counters (K24). The door pens do not
 *  hang doors on them yet, but nothing of a door may stand in them. */
const fixedRuns = (v: Pick<Variant, 'textiles' | 'walls' | 'objects'>): Textile[] => v.textiles.filter((t) => !standsFree(v, t.id));

/** Does a frame on a system wall or a counter end at p, or run through it? */
export const ownPosts = (v: DoorScene): Point[] => textileDoors(v).flatMap((d) => d.own ?? []);

const onFixed = (v: Pick<Variant, 'textiles' | 'walls' | 'objects'>, p: Point, reach = 0.03) =>
  fixedRuns(v).some((t) => distToSegment({ x: p[0], y: p[1] }, t.from, t.to) < reach - EPS);

/** v with door from → to added, turned toward `aim` as a Flex door is (D-regler): its id and opening. */
function withNewDoor(v: Variant, from: Point, to: Point, faces: Pick<TextileDoor, 'a' | 'b'>, aim: Point | null | undefined): { v: Variant; door: string; a: Point; b: Point } {
  const u = dirOf({ from, to });
  const j = cornerJamb();
  const a = pointOut(from, u, j);
  const b = pointOut(to, u, -j);
  const aimed = aim ? aimAt(a, b, { x: aim[0], y: aim[1] }) : null;
  const door: TextileDoor = { id: nextId((v.textileDoors ?? []).map((f) => f.id), 'td'), from, to, swing: aimed?.side ?? 1, ...hingeOf(aimed?.hinge), ...faces };
  return { v: { ...v, textileDoors: [...(v.textileDoors ?? []), door] }, door: door.id, a, b };
}

/** Run t with 194s only at the ends given: a run cut short keeps none at its new end. */
function postsOnly(t: FreeTextile, keep: 'from' | 'to'): FreeTextile {
  const posts = (t.posts ?? []).filter((e) => e === keep);
  const { posts: _p, ...rest } = t;
  return posts.length ? { ...rest, posts } : rest;
}

function putTextileDoor(
  v: Variant,
  rules: Rules,
  id: string,
  q: Point,
  step: TextileStep = 'metre',
  aim?: Point | null,
): { v: Variant; door: string; a: Point; b: Point } | { error: string } {
  if (id.startsWith(GAP)) return fillDoorGap(v, rules, id, aim);
  if (id.startsWith(END)) return doorAtEnd(v, rules, id, aim);
  if (id.startsWith(FLOOR)) return doorOnFloor(v, id, aim);
  const t = freeTextiles(v).find((x) => x.id === id);
  if (!t) return { error: 'Døren settes i en frittstående tekstilvegg' };
  const low = tooLowForDoor(t, rules);
  if (low) return low;
  const L = lengthOf(t);
  const M = doorModule();
  const min = rules.textile.minLength;
  const posts = postEnds(v, t);
  const k = cornerEnds(v).get(t.id) ?? {};
  // A corner with a 92LTX or a 194 (Byggeregel X23)
  const corner = { from: !!k.from || posts.from > 0, to: !!k.to || posts.to > 0 };
  const d = dirOf(t);
  const along = (q[0] - t.from[0]) * d[0] + (q[1] - t.from[1]) * d[1];
  const at = (x: number): Point => pointOut(t.from, d, x);
  // The door module's start along the run: the module centred on q
  const raw = along - M / 2;
  // Less than half a door from a corner: into the corner
  const atFrom = !!corner.from && raw < M / 2;
  const atTo = !!corner.to && raw > L - M - M / 2;
  const short = { error: `Tekstilveggen er for kort til en dør · ${tooShort(rules).toLowerCase()} på hver side` };
  // A corner with a frame on a system wall: that frame cannot be the jamb yet (ikke-bygget)
  // Read at the end's node, so a run drawn to the wall's line where the frame ends counts too (X23)
  const node = nodeEnds(v).get(t.id) ?? t;
  if ((atFrom && onFixed(v, node.from)) || (atTo && onFixed(v, node.to))) return { error: ON_FRAME };
  let start: number;
  if (atFrom && atTo) {
    if (Math.abs(L - M) > EPS) return short;
    start = 0;
  } else if (atFrom) start = 0;
  else if (atTo) start = L - M;
  else {
    if (L < M + 2 * min - EPS) return short;
    const s = stepOf(step);
    start = Math.max(min, Math.min(L - M - min, Math.round(raw / s) * s));
  }
  const before = start;
  const after = L - start - M;
  // A wall shorter than the door module (into a corner) would be turned back on itself
  if (before < -EPS || after < -EPS || (before > EPS && before < min - EPS) || (after > EPS && after < min - EPS)) return short;
  const from = at(start);
  const to = at(start + M);
  const i = v.textiles.findIndex((x) => x.id === id);
  const runs: FreeTextile[] = [];
  if (before > EPS) runs.push(postsOnly({ ...t, to: from }, 'from'));
  if (after > EPS) runs.push(postsOnly({ ...t, id: before > EPS ? nextId(v.textiles.map((x) => x.id), 'ft') : t.id, from: to }, 'to'));
  const textiles = [...v.textiles.slice(0, i), ...runs, ...v.textiles.slice(i + 1)];
  // The door takes the run's faces: it runs the run's way
  return withNewDoor({ ...v, textiles }, from, to, facesAs(t.a, t.b), aim);
}

/** Byggeregel X21: the wall must be as tall as a standard door's top, so the header has room over the leaf. */
function tooLowForDoor(t: Pick<FreeTextile, 'height'>, rules: Rules): { error: string } | null {
  const top = RECIPES.textileDoor.standardTop / 1000;
  if ((t.height ?? wallHeight(rules)) >= top - EPS) return null;
  return { error: `En tekstildør trenger en vegg på minst ${String(top).replace('.', ',')} m` };
}

const GAP = 'gap:';
const END = 'end:';
const FLOOR = 'floor:';

/**
 * Byggeregel X21/X23 (Bjørn 6.12.2026: draw in any order): a door on open floor near q, before any textile wall reaches
 * it, as a Flex door on an empty stand edge. Its line is the grid line nearest q, across or along, and the module is
 * centred on q, its drawn points on `step` (whole metres, 250 with Fin, 10 mm with Fri). Its jambs are posts: a Flex post
 * or a 194 of its own at each point. Nothing may stand in it, and it must stand on the stand. The pen's target, as
 * `floor:<x>:<y>:<h|v>`, and the opening.
 */
export function textileDoorFloor(
  v: DoorScene & Pick<Variant, 'stand'>,
  q: { x: number; y: number },
  step: TextileStep = 'metre',
): { id: string; a: Point; b: Point } | undefined {
  const s = stepOf(step);
  const M = doorModule();
  const snap = (x: number) => r3(Math.round(x / s) * s);
  const h = Math.abs(q.y - snap(q.y)) <= Math.abs(q.x - snap(q.x));
  const start = h ? snap(q.x - M / 2) : snap(q.y - M / 2);
  const from: Point = h ? [start, snap(q.y)] : [snap(q.x), start];
  const to: Point = h ? [r3(start + M), from[1]] : [from[0], r3(start + M)];
  if (!freeDoorFits(v, from, to)) return undefined;
  const j = cornerJamb();
  const u: Point = h ? [1, 0] : [0, 1];
  return { id: `${FLOOR}${from[0]}:${from[1]}:${h ? 'h' : 'v'}`, a: pointOut(from, u, j), b: pointOut(to, u, -j) };
}

/** Can a door stand alone from → to: on the stand, nothing in its module but what ends on its points, no other door's
 *  module over it, and a post to hang on at each point (a Flex post, or open floor for a 194). */
function freeDoorFits(v: DoorScene & Pick<Variant, 'stand'>, from: Point, to: Point): boolean {
  if (!onStand(v.stand, from, to)) return false;
  const seg = { from, to };
  const endsOnly = (r: Pick<FreeTextile, 'from' | 'to'>) => {
    const k = contact(r, seg);
    if (k.kind === 'none') return true;
    if (k.kind === 'line') return k.touchOnly;
    return (near(k.p, from) || near(k.p, to)) && (near(r.from, k.p) || near(r.to, k.p));
  };
  if (!freeTextiles(v).every(endsOnly)) return false;
  // Nothing of it in a frame on a system wall or a counter, not even its ends
  if (!fixedRuns(v).every((r) => contact(r, seg).kind === 'none')) return false;
  if (!v.walls.every((w) => wallModules(w).every((m) => endsOnly({ from: m.a, to: m.b })))) return false;
  if (textileDoors(v).some((d) => { const k = contact({ from: d.a, to: d.b }, seg); return k.kind !== 'none' && !(k.kind === 'line' && k.touchOnly); })) return false;
  const u = dirOf(seg);
  return ([[from, [-u[0], -u[1]]], [to, u]] as [Point, Point][]).every(([p, o]) => flexPostAt(v, p, o) || clearOfWalls(v, p));
}

/** Byggeregel X21: the door put on open floor at `id` (textileDoorFloor), turned toward `aim`. */
function doorOnFloor(v: Variant, id: string, aim: Point | null | undefined): { v: Variant; door: string; a: Point; b: Point } | { error: string } {
  const [x, y, axis] = id.slice(FLOOR.length).split(':');
  const from: Point = [Number(x), Number(y)];
  const to: Point = axis === 'h' ? [r3(from[0] + doorModule()), from[1]] : [from[0], r3(from[1] + doorModule())];
  if (!freeDoorFits(v, from, to)) return { error: 'Døren får ikke plass her' };
  return withNewDoor(v, from, to, {}, aim);
}

/**
 * Byggeregel M6 for a door no textile wall holds (Bjørn 6.12.2026: a door turns as a wall does, the door section as one):
 * turned `quarters` quarter turns clockwise in the plan round its middle, its points on the 250 grid. Null when it
 * cannot stand there.
 */
export function turnFreeDoor(v: Variant, id: string, quarters: number): Variant | null {
  const f = v.textileDoors?.find((x) => x.id === id);
  const q = ((quarters % 4) + 4) % 4;
  if (!f) return null;
  if (!q) return v;
  const cx = (f.from[0] + f.to[0]) / 2;
  const cy = (f.from[1] + f.to[1]) / 2;
  const snap = (x: number) => r3(Math.round(x / RUN_UNIT) * RUN_UNIT);
  const turn = (p: Point): Point => {
    let r: Point = p;
    for (let i = 0; i < q; i++) r = [cx - (r[1] - cy), cy + (r[0] - cx)];
    return r;
  };
  // Snapped as a whole, so it stays one module long
  const from0 = turn(f.from);
  const to0 = turn(f.to);
  const dx = snap(from0[0]) - from0[0];
  const dy = snap(from0[1]) - from0[1];
  const from: Point = [r3(from0[0] + dx), r3(from0[1] + dy)];
  const to: Point = [r3(to0[0] + dx), r3(to0[1] + dy)];
  const rest = withDoorList(v, v.textileDoors!.filter((x) => x.id !== id));
  if (!freeDoorFits(rest, from, to)) return null;
  return withDoorList(v, v.textileDoors!.map((x) => (x.id === id ? { ...x, from, to } : x)));
}

/** A door's drawn points, the centres of its jambs. */
export const doorPoints = (d: Pick<DoorAt, 'door'>): [Point, Point] => [d.door.from, d.door.to];

/**
 * Byggeregel X23 (Bjørn 6.12.2026): a door out from a free end of a textile wall into open floor, on its own 194 as the
 * other jamb, on a foot plate. In line with the run, or turned off its end; nothing may stand in the door module or on
 * the post's point. The pen's target near q, as `end:<run>:<end>:<turn>`, and the opening.
 */
export function textileDoorEnd(v: Variant, q: { x: number; y: number }, within = 0.4): { id: string; a: Point; b: Point } | undefined {
  const M = doorModule();
  for (const turn of [0, 1, -1] as const) {
    for (const t of freeTextiles(v)) {
      for (const end of ['from', 'to'] as const) {
        const p = t[end];
        // A free end only: no other run ends there, a frame on a system wall in a corner included
        if (doorAtPoint(v, p) || v.textiles.some((o) => o.id !== t.id && (near(o.from, p) || near(o.to, p)))) continue;
        const o = doorOut(t, { end, turn });
        const rx = q.x - p[0];
        const ry = q.y - p[1];
        const along = rx * o[0] + ry * o[1];
        if (along < 0 || along > M || Math.abs(rx * -o[1] + ry * o[0]) > within) continue;
        const x = endDoor(v, t, end, turn);
        if (x) return { id: `${END}${t.id}:${end}:${turn}`, a: x.a, b: x.b };
      }
    }
  }
  return undefined;
}

/** Byggeregel X23 (Bjørn 8.12.2026, «194 mot veggen»): the most a free end gives way, m, so a door out from it has its
 *  own 194 standing with its face against a system wall it runs into (a 1 m lager in a corner becomes 1040 deep). */
const WALL_GIVE = 0.05;

/** How far the end p gives way, back along `out`, so the door's own 194 one module out stands against the system wall
 *  the door runs into: 0 with no wall in reach, −1 when the wall is nearer than it can give. */
function wallGive(v: Pick<Variant, 'walls'>, p: Point, out: Point): number {
  // From the wall line to the 194's centre: half a post and half a 194
  const face = 2 * cornerJamb();
  const need = doorModule() + face;
  let give = 0;
  for (const w of v.walls) {
    for (const m of wallModules(w)) {
      const u = dirOf({ from: m.a, to: m.b });
      if (Math.abs(dot(u, out)) > EPS) continue;
      // Where the door's line crosses the wall: within the module, ahead of p
      const d = (m.a[0] - p[0]) * out[0] + (m.a[1] - p[1]) * out[1];
      const x = pointOut(p, out, d);
      if (d <= EPS || d >= need - EPS || distToSegment({ x: x[0], y: x[1] }, m.a, m.b) > 0.02) continue;
      const g = need - d;
      if (g > WALL_GIVE + EPS) return -1;
      give = Math.max(give, r3(g));
    }
  }
  return give;
}

/** The variant with run t's free end `end` given way by `s` back from the door going out along `turn`: in line the run is
 *  shorter; turned, the run steps back across and the ends of walls in a corner at its other end, frames on system walls
 *  too, follow it. Null where it cannot. */
function giveWay(v: Variant, t: FreeTextile, end: 'from' | 'to', turn: 0 | 1 | -1, s: number): Variant | null {
  const o = doorOut(t, { end, turn });
  if (!turn) return { ...v, textiles: v.textiles.map((x) => (x.id === t.id ? { ...t, [end]: pointOut(t[end], o, -s) } : x)) };
  const g = (p: Point): Point => pointOut(p, o, -s);
  const q = t[end === 'from' ? 'to' : 'from'];
  let next: Variant = v;
  // A frame on a system wall in the corner: its span along the wall grows or shrinks with it
  // Joined where their nodes meet (X23): the run drawn to the wall's line where the frame's span ends
  const nodes = nodeEnds(v);
  const qn = nodes.get(t.id)?.[end === 'from' ? 'to' : 'from'] ?? q;
  for (const tw of wallTextiles(v)) {
    const run = nodes.get(tw.id);
    const w = v.walls.find((x) => x.id === tw.wallId);
    if (!run || !w || !(near(run.from, qn) || near(run.to, qn))) continue;
    const dw = dot(g(q), wallDirection(w)) - dot(q, wallDirection(w));
    const lowEnd = dot(qn, wallDirection(w)) - dot(w.from, wallDirection(w)) <= tw.from + tw.width / 2;
    const span = lowEnd ? { ...tw, from: tw.from + dw, width: tw.width - dw } : { ...tw, width: tw.width + dw };
    next = putOnWall(next, span);
    const moved = nodeEnds(next).get(tw.id);
    if (!moved || !(near(moved.from, pointOut(qn, o, -s)) || near(moved.to, pointOut(qn, o, -s)))) return null;
  }
  // A door at that corner would be torn from its jamb
  if (doorAtPoint(v, q)) return null;
  const free = new Set(freeTextiles(v).map((x) => x.id));
  const textiles = next.textiles.map((x) => {
    if (x.id === t.id) return { ...x, from: g(x.from), to: g(x.to) };
    if (!free.has(x.id)) return x;
    const k = near(x.from, q) ? 'from' : near(x.to, q) ? 'to' : null;
    return k ? { ...x, [k]: g(x[k]) } : x;
  });
  return textiles.every(Boolean) ? { ...next, textiles: textiles as Textile[] } : null;
}

/** The door out from run t's free end `end`, turned `turn`, as it would stand: the variant with the end given way to a
 *  wall it runs into (wallGive), and the opening. Nothing may stand in the door module but what ends at its first point. */
function endDoor(v: Variant, t: FreeTextile, end: 'from' | 'to', turn: 0 | 1 | -1): { v: Variant; t: FreeTextile; a: Point; b: Point } | undefined {
  const s = wallGive(v, t[end], doorOut(t, { end, turn }));
  if (s < 0) return undefined;
  const vv = s > 0 ? giveWay(v, t, end, turn, s) : v;
  const tt = vv && freeTextiles(vv).find((x) => x.id === t.id);
  if (!vv || !tt) return undefined;
  const runs = freeTextiles(vv);
  const p = tt[end];
  const o = doorOut(tt, { end, turn });
  const c: Point = pointOut(p, o, doorModule());
  const seg = { from: p, to: c };
  const touches = (r: Pick<FreeTextile, 'from' | 'to'>) => {
    const k = contact(r, seg);
    if (k.kind === 'none') return true;
    if (k.kind === 'line') return k.touchOnly && !near(r.from, c) && !near(r.to, c);
    return near(k.p, p);
  };
  if (!runs.every(touches) || !fixedRuns(vv).every((r) => contact(r, seg).kind === 'none') || !vv.walls.every((w) => wallModules(w).every((m) => contact({ from: m.a, to: m.b }, seg).kind === 'none'))) return undefined;
  const a: Point = pointOut(p, o, cornerJamb());
  return { v: vv, t: tt, a, b: pointOut(a, o, openingWidth()) };
}

/** Byggeregel X23: the door put at the free end `id` (textileDoorEnd), turned toward `aim`. */
function doorAtEnd(v: Variant, rules: Rules, id: string, aim: Point | null | undefined): { v: Variant; door: string; a: Point; b: Point } | { error: string } {
  const [runId, end, turnText] = id.slice(END.length).split(':');
  const t0 = freeTextiles(v).find((x) => x.id === runId);
  if (!t0 || (end !== 'from' && end !== 'to')) return { error: 'Døren settes ved enden av en frittstående tekstilvegg' };
  const low = tooLowForDoor(t0, rules);
  if (low) return low;
  const turn = turnText === '1' ? 1 : turnText === '-1' ? -1 : 0;
  const e = endDoor(v, t0, end, turn);
  if (!e) return { error: 'Døren får ikke plass her' };
  const t = e.t;
  if (lengthOf(t) < rules.textile.minLength - EPS) return { error: `Tekstilveggen blir for kort · ${tooShort(rules).toLowerCase()}` };
  const o = doorOut(t, { end, turn });
  const p = t[end];
  return withNewDoor(e.v, p, pointOut(p, o, doorModule()), facesFrom(t, end, o), aim);
}

/** No system wall module through `p`: a door against a wall mid-felt has no post of its own yet (ikke-bygget). */
function clearOfWalls(v: Pick<Variant, 'walls'> & Partial<Pick<Variant, 'textiles' | 'objects'>>, p: Point): boolean {
  // Nor in a frame on a system wall or a counter. Only the end of a frame on the wall it stands against may reach into
  // it: the frame is then as long as its free span up to the 194's face (Bjørn 8.12.2026, inFrame.ts spansOn)
  if (v.textiles && v.objects) {
    const scene = { textiles: v.textiles, walls: v.walls, objects: v.objects };
    const h = cornerJamb();
    const inIt = fixedRuns(scene).some((t) => {
      if (distToSegment({ x: p[0], y: p[1] }, t.from, t.to) >= 0.03 - EPS) return false;
      if (!mountedOn(scene, t.id)) return true;
      const u = dirOf(t);
      const along = (p[0] - t.from[0]) * u[0] + (p[1] - t.from[1]) * u[1];
      return along > h + EPS && along < lengthOf(t) - h - EPS;
    });
    if (inIt) return false;
  }
  return v.walls.every((w) => wallModules(w).every((m) => distToSegment({ x: p[0], y: p[1] }, m.a, m.b) > 0.03));
}

/** An open gap the pen can put a door in: from run `t`'s end `end` (its drawn point `p`), out along `out` (in line, or
 *  turned `turn` off a corner), `g` m to the end of run `far` (in line or at a right angle). */
interface Gap {
  t: FreeTextile;
  end: 'from' | 'to';
  turn: 0 | 1 | -1;
  p: Point;
  out: Point;
  g: number;
  /** The far jamb: a run's end, or a Flex post. */
  far: Jamb | { post: Point };
}

/** Every open gap at least one door module long between two free textile wall ends, with nothing standing in it, and
 *  what is left over at least the shortest textile wall (X17). Run ends that already hold a door are left out. */
function doorGaps(v: DoorScene, rules: Pick<Rules, 'textile'>): Gap[] {
  const runs = freeTextiles(v);
  const M = doorModule();
  const min = rules.textile.minLength;
  const hasDoor = (t: FreeTextile, end: 'from' | 'to') => doorAtPoint(v, t[end]);
  const out: Gap[] = [];
  for (const turn of [0, 1, -1] as const) {
    for (const t of runs) {
      for (const end of ['from', 'to'] as const) {
        if (hasDoor(t, end)) continue;
        const o = doorOut(t, { end, turn });
        const p = t[end];
        let best: { g: number; far: Gap['far'] } | undefined;
        /** The distance out along the gap to point e, when e is on its line at least a module out. */
        const outTo = (e: Point) => {
          const rx = e[0] - p[0];
          const ry = e[1] - p[1];
          const g = rx * o[0] + ry * o[1];
          return Math.abs(rx * -o[1] + ry * o[0]) > 1e-4 || g < M - EPS ? null : r3(g);
        };
        for (const r of runs) {
          if (r.id === t.id) continue;
          const rd = dirOf(r);
          const inLine = Math.abs(rd[0] * o[1] - rd[1] * o[0]) < EPS;
          if (!inLine && Math.abs(dot(rd, o)) > EPS) continue;
          for (const e of ['from', 'to'] as const) {
            if (hasDoor(r, e)) continue;
            const g = outTo(r[e]);
            if (g === null) continue;
            // In line it must leave away from the gap: its end looks back along it
            if (inLine && dot(endOut(r, e), o) > 0) continue;
            if (!best || g < best.g) best = { g, far: { run: r, end: e, corner: !inLine, at: 'to' } };
          }
        }
        // A Flex post on the line (Bjørn 6.12.2026)
        for (const w of v.walls) {
          for (const m of wallModules(w)) {
            for (const e of [m.a, m.b]) {
              const g = outTo(e);
              if (g === null || (best && best.g <= g) || !flexPostAt(v, e, o)) continue;
              best = { g, far: { post: e } };
            }
          }
        }
        if (!best) continue;
        const rest = best.g - M;
        if (rest > EPS && rest < min - EPS) continue;
        const q: Point = pointOut(p, o, best.g);
        // Nothing stands in it: only its ends touch it
        const seg = { from: p, to: q };
        const touches = (r: Pick<FreeTextile, 'from' | 'to'>) => {
          const c = contact(r, seg);
          if (c.kind === 'none') return true;
          if (c.kind === 'line') return c.touchOnly;
          return near(c.p, p) || near(c.p, q);
        };
        const clear = runs.every(touches) && v.walls.every((w) => wallModules(w).every((m) => touches({ from: m.a, to: m.b })));
        if (clear) out.push({ t, end, turn, p, out: o, g: best.g, far: best.far });
      }
    }
  }
  return out;
}

/** The point `x` m out from the gap's start. */
const gapAt = (x: Gap, d: number): Point => pointOut(x.p, x.out, d);

/**
 * Byggeregel X21 (Bjørn 6.12.2026): an open gap between two textile wall ends near q (within `within` of its line,
 * as a Flex door finds its module), in line or in a corner, so a door closes three walls drawn round a 1 × 1. The door
 * module is 1000 c/c between the drawn points; a gap longer than one module takes the door at the end nearest q and
 * fills the rest with textile wall. The pen's target, as `gap:<run>:<end>:<turn>:<side>`, and the opening; a run in
 * line holds the door before a wall in a corner does.
 */
export function textileDoorGap(
  v: DoorScene,
  rules: Pick<Rules, 'textile'>,
  q: { x: number; y: number },
  within = 0.4,
): { id: string; a: Point; b: Point } | undefined {
  const M = doorModule();
  const j = cornerJamb();
  for (const x of doorGaps(v, rules)) {
    const rx = q.x - x.p[0];
    const ry = q.y - x.p[1];
    const along = rx * x.out[0] + ry * x.out[1];
    if (along < 0 || along > x.g || Math.abs(rx * -x.out[1] + ry * x.out[0]) > within) continue;
    // The door goes to the end of the gap nearest q; at a Flex post always there, the rest filled from the textile wall
    const side = x.g - M > EPS && (along > x.g / 2 || 'post' in x.far) ? 'q' : 'p';
    const s = side === 'p' ? 0 : x.g - M;
    return { id: `${GAP}${x.t.id}:${x.end}:${x.turn}:${side}`, a: gapAt(x, s + j), b: gapAt(x, s + M - j) };
  }
  return undefined;
}

/** Byggeregel X21: the door put in gap `id` (textileDoorGap), turned toward `aim` as a door put in a wall; the rest of
 *  the gap filled with textile wall: the run in line there reaches on to the door, or a new run stands between the door
 *  and the corner. The door takes the faces of the run it goes out from. */
function fillDoorGap(v: Variant, rules: Rules, id: string, aim: Point | null | undefined): { v: Variant; door: string; a: Point; b: Point } | { error: string } {
  const [runId, end, turnText, side] = id.slice(GAP.length).split(':');
  const x = doorGaps(v, rules).find((g) => g.t.id === runId && g.end === end && String(g.turn) === turnText);
  if (!x) return { error: 'Døren settes i en åpning mellom to tekstilvegger' };
  const low = tooLowForDoor(x.t, rules);
  if (low) return low;
  const M = doorModule();
  const rest = x.g - M;
  const atP = (side !== 'q' && !('post' in x.far)) || rest < EPS;
  const s = atP ? 0 : rest;
  const { id: _i, from: _f, to: _t, ...look } = x.t;
  const newRun = (from: Point, to: Point): FreeTextile => ({ ...look, id: nextId(v.textiles.map((o) => o.id), 'ft'), from, to });
  let textiles = v.textiles;
  if (atP) {
    // The door at the gap's start; the rest from the door to the far end
    if (rest > EPS) {
      const to = gapAt(x, M);
      const far = x.far as Jamb;
      textiles = far.corner ? [...textiles, newRun(to, gapAt(x, x.g))] : textiles.map((o) => (o.id === far.run.id ? { ...o, [far.end]: to } : o));
    }
  } else if (x.turn === 0) {
    // The door at the far end: run t in line reaches on to it
    textiles = textiles.map((o) => (o.id === x.t.id ? { ...o, [x.end]: gapAt(x, rest) } : o));
  } else {
    // Or a new run out of the corner
    textiles = [...textiles, newRun(x.p, gapAt(x, rest))];
  }
  return withNewDoor({ ...v, textiles }, gapAt(x, s), gapAt(x, s + M), facesFrom(x.t, x.end, x.out), aim);
}

/** Byggeregel X21: take door `door` away. Between two textile walls the opening fills with textile again: two runs in
 *  line become one, a run in line reaches on to a corner, and a door between two corners becomes a run of its own, with
 *  the door's faces. On posts it only goes. */
export function removeTextileDoor(v: Variant, door: string): Variant {
  const d = textileDoors(v).find((x) => x.id === door);
  if (!d) return v;
  const rest = withDoorList(v, (v.textileDoors ?? []).filter((x) => x.id !== door));
  const first = d.jambs.find((x) => x.at === 'from');
  const second = d.jambs.find((x) => x.at === 'to');
  if (!first || !second || first.run.id === second.run.id) return rest;
  const { from, to } = d.door;
  if (first.corner && second.corner) {
    // Between two corners: a run of its own, from corner to corner
    const { id: _i, a: _a, b: _b, posts: _p, ...look } = first.run;
    const run: FreeTextile = { ...look, id: nextId(v.textiles.map((x) => x.id), 'ft'), from, to, ...facesAs(d.door.a, d.door.b) };
    return { ...rest, textiles: [...rest.textiles, run] };
  }
  const reach = (j: Jamb, p: Point) => ({ ...rest, textiles: rest.textiles.map((t) => (t.id === j.run.id ? { ...t, [j.end]: p } : t)) });
  // The run in line reaches on to the corner
  if (first.corner) return reach(second, from);
  if (second.corner) return reach(first, to);
  // Two runs in line are one again: the first keeps its id and faces, and the far end of the second, with its 194
  const o = second.run;
  const far: 'from' | 'to' = second.end === 'from' ? 'to' : 'from';
  const keep = [...(first.run.posts ?? []).filter((e) => e !== first.end), ...((o.posts ?? []).includes(far) ? [first.end] : [])];
  const { posts: _p, ...base } = first.run;
  const joined: FreeTextile = { ...base, [first.end]: o[far], ...(keep.length ? { posts: keep } : {}) };
  return { ...rest, textiles: rest.textiles.filter((t) => t.id !== o.id).map((t) => (t.id === joined.id ? joined : t)) };
}

/** Byggeregel X21: the leaf swings to the other side. */
export function flipTextileDoor(v: Variant, door: string): Variant {
  return withDoorList(v, (v.textileDoors ?? []).map((f) => (f.id === door ? { ...f, swing: other(f.swing) } : f)));
}

/** Byggeregel X21: the leaf hangs on the other jamb. */
export function flipTextileHinge(v: Variant, door: string): Variant {
  return withDoorList(v, (v.textileDoors ?? []).map((f) => (f.id === door ? withHinge(f, other(f.hinge)) : f)));
}

function withHinge<D extends { hinge?: 1 | -1 }>(d: D, hinge: 1 | -1): D {
  const { hinge: _h, ...rest } = d;
  return { ...rest, ...hingeOf(hinge) } as D;
}

/** v with these textile doors (none: the field left out). */
function withDoorList<V extends Partial<Pick<Variant, 'textileDoors'>>>(v: V, doors: TextileDoor[]): V {
  const { textileDoors: _f, ...rest } = v;
  return (doors.length ? { ...rest, textileDoors: doors } : rest) as V;
}

/** Is q in the opening of a door, within `within` m of its line? For the pen and the eraser. */
export function textileDoorAt(v: DoorScene, q: { x: number; y: number }, within = 0.2): DoorAt | undefined {
  return textileDoors(v).find((d) => {
    const rx = q.x - d.a[0];
    const ry = q.y - d.a[1];
    const along = rx * d.dir[0] + ry * d.dir[1];
    const across = Math.abs(rx * -d.dir[1] + ry * d.dir[0]);
    return along > 0 && along < openingWidth() && across <= within;
  });
}
