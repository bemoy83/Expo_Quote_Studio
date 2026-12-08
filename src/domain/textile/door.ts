// Byggeregel X21: a door in a free-standing textile wall (Bjørn 6.12.2026). The wall is split at the door into two runs:
// each is an ordinary textile wall whose end at the door is a jamb, and the door between them is a leaf and a header,
// all 43TX. The door is stored on the run whose end is one jamb (Textile.doors); the other jamb is read from where the
// next run in line begins, as every coupling is read from where the parts stand. A jamb can also be a textile wall
// meeting the door's line at a right angle, in a corner. The door module is always 1000 c/c between drawn points, as a
// Flex door between post centres (Bjørn 6.12.2026): each jamb's end upright stands centred on its drawn point, so the
// opening begins half a profile past it, in line or in a corner.
import { RECIPES } from '../../foga/recipes';
import { cornerJamb, doorModule, doorOut, endOut, openingWidth, postAt, postEnds } from './posts';
import { aimAt, poseOf, type DoorPose } from '../doorPose';
import { RUN_UNIT, TEXTILE_UNIT } from '../runDraw';
import { nextId } from '../ids';
import { samePoint, dirOf, distToSegment, dot, leftOf, lengthOf, pointOut, r3, onStand } from '../geom';
import { wallDirection, wallModules } from '../grid';
import type { FreeDoor, FreeTextile, Point, Textile, TextileDoor, Variant } from '../types';
import { wallHeight, type Rules } from '../../rules/rules';
import { tooShort, type TextileStep } from './limits';
import { contact, cornerEnds } from './corners';
import { freeTextiles, mountedOn, nodeEnds, putOnWall, standsFree, wallTextiles } from './mounts';

const EPS = 1e-6;
const near = (a: Point, b: Point) => samePoint(a, b, 1e-4);

export { cornerJamb, doorModule, openingWidth } from './posts';

/** One jamb of a door: the run whose end it is, which end, and whether it meets the door's line at a right angle
 *  (`corner`). Either way the run's end is half a profile from the opening. */
export interface Jamb {
  run: FreeTextile;
  end: 'from' | 'to';
  corner: boolean;
}

/** A textile door as it stands: the run it is stored on and which end, the opening from that end (`a`) to the other
 *  jamb (`b`), the way out of the opening (`dir`, a → b), and the run whose end is the other jamb. */
export interface DoorAt {
  id: string;
  /** The run it is stored on; none for a door standing on its own (`free`). */
  owner?: FreeTextile;
  /** A door no textile wall reaches yet (Bjørn 6.12.2026: draw in any order): its jambs are posts. */
  free?: FreeDoor;
  door: TextileDoor;
  a: Point;
  b: Point;
  dir: Point;
  /** The run whose end is the other jamb: in line from `b`, or at a right angle in a corner past `b`. */
  other?: FreeTextile;
  /** Or a Flex post is the other jamb, standing on this point half a profile past `b` (Bjørn 6.12.2026: any post, a
   *  wall's end, in a T or in line; all channels of Flex and Fabric are alike). Neither: the door has only one jamb and
   *  is not built. */
  post?: Point;
  /** Neither: a 194 of its own stands there as the other jamb, on a foot plate with its pin in the centre channel
   *  (Byggeregel X23, Bjørn 6.12.2026: the door's own hinge post where it cannot couple onto a wall). */
  own?: Point[];
  /** A free door with a jamb point on a system wall mid-felt: nothing to hang on there (not built yet). */
  open?: boolean;
  /** The runs that are its jambs: at `a` (the run it is stored on) and at `b` when `other` is there. */
  jambs: Jamb[];
}

/** Is the door built: both jambs there, a textile wall, a Flex post or a 194? */
export const doorBuilt = (d: Pick<DoorAt, 'other' | 'post' | 'own' | 'open'>) => !d.open && !!(d.other || d.post || d.own?.length);

/** What the doors are read from. */
export type DoorScene = Pick<Variant, 'textiles' | 'walls' | 'objects'> & Partial<Pick<Variant, 'freeDoors'>>;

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

/** A door's id in the selection and the calc: its run and end. */
export const doorId = (owner: string, end: TextileDoor['end']) => `${owner}:${end}`;

/** The hinge as stored: only −1 (the far jamb) is written. */
const hingeOf = (hinge: number | undefined): { hinge?: -1 } => (hinge === -1 ? { hinge: -1 } : {});
/** The other side, or the other jamb. */
const other = (x: 1 | -1 | undefined): 1 | -1 => (x === -1 ? 1 : -1);

/** Byggeregel X21: every textile door in the variant, on runs standing on foot plates, then those standing on their
 *  own. */
export function textileDoors(v: DoorScene): DoorAt[] {
  return [...runDoors(v), ...(v.freeDoors ?? []).map((f) => freeDoorAt(v, f))];
}

/** A door standing on its own: a Flex post or a 194 of its own at each drawn point (Byggeregel X23). */
function freeDoorAt(v: DoorScene, f: FreeDoor): DoorAt {
  const j = cornerJamb();
  const out = dirOf(f);
  const a: Point = pointOut(f.from, out, j);
  const b: Point = pointOut(f.to, out, -j);
  const own: Point[] = [];
  let open = false;
  for (const [p, toward] of [[f.from, [-out[0], -out[1]]], [f.to, out]] as [Point, Point][]) {
    if (postAt(v, p) || flexPostAt(v, p, toward)) continue;
    if (clearOfWalls(v, p)) own.push(p);
    else open = true;
  }
  const door: TextileDoor = { end: 'to', swing: f.swing ?? 1, ...hingeOf(f.hinge) };
  return { id: f.id, free: f, door, a, b, dir: out, own, ...(open ? { open } : {}), jambs: [] };
}

function runDoors(v: DoorScene): DoorAt[] {
  const runs = freeTextiles(v);
  const j = cornerJamb();
  return runs.flatMap((t) =>
    (t.doors ?? []).map((door) => {
      const end = t[door.end];
      // In a corner (`turn`) the door's line turns left or right at the run's end; the opening begins half a profile
      // out from the end, in line or turned
      const out = doorOut(t, door);
      const a: Point = pointOut(end, out, j);
      const w = openingWidth();
      const b: Point = pointOut(a, out, w);
      const first: Jamb = { run: t, end: door.end, corner: !!door.turn };
      // The other jamb: a run whose end is half a profile past b, in line leaving away from the opening, or at a right
      // angle in a corner
      const c: Point = pointOut(b, out, j);
      let second: Jamb | undefined;
      // A 194 there is the jamb itself, whatever runs end at it (Byggeregel X23)
      for (const o of postAt(v, c) ? [] : runs) {
        if (o.id === t.id) continue;
        const od = dirOf(o);
        const cross = Math.abs(od[0] * out[1] - od[1] * out[0]);
        if (cross < EPS) {
          if (near(o.from, c) && dot(od, out) > 0) second = { run: o, end: 'from', corner: false };
          else if (near(o.to, c) && dot(od, out) < 0) second = { run: o, end: 'to', corner: false };
        } else if (Math.abs(dot(od, out)) < EPS) {
          if (near(o.from, c)) second = { run: o, end: 'from', corner: true };
          else if (near(o.to, c)) second = { run: o, end: 'to', corner: true };
        }
        if (second) break;
      }
      // Else a Flex post there
      const post = !second && (postAt(v, c) || flexPostAt(v, c, out)) ? c : undefined;
      // Else its own 194 (Byggeregel X23)
      const own = !second && !post && clearOfWalls(v, c) ? [c] : undefined;
      return { id: doorId(t.id, door.end), owner: t, door, a, b, dir: out, ...(second ? { other: second.run } : {}), ...(post ? { post } : {}), ...(own ? { own } : {}), jambs: second ? [first, second] : [first] };
    }),
  );
}

/** Which face of the run the door is stored on its side `s` of a → b (1 left) shows: the run's face whose side it
 *  is; in a corner, where the run is at a right angle to the door, the face turned toward the opening on the side the
 *  run stands, the other one on the other side. */
export function doorFaceOn(x: Pick<DoorAt, 'owner' | 'door' | 'dir'>, s: 1 | -1): 'a' | 'b' {
  // On its own: face A on the left of its line
  if (!x.owner) return s === 1 ? 'a' : 'b';
  const d = dirOf(x.owner);
  const nA = leftOf(d);
  const n: Point = [leftOf(x.dir)[0] * s, leftOf(x.dir)[1] * s];
  if (!x.door.turn) return dot(nA, n) > 0 ? 'a' : 'b';
  const toward = dot(nA, x.dir) > 0 ? 'a' : 'b';
  const runSide = dot(n, endOut(x.owner, x.door.end)) < 0;
  return runSide ? toward : toward === 'a' ? 'b' : 'a';
}

/** The side a textile door swings to, as the shared door pose counts it (domain/doorPose.ts): 1 left of a → b. Stored
 *  1 is face A of the run it is on (its left); a door at the run's start opens against the run's way. */
export const doorSide = (x: Pick<DoorAt, 'door'>): 1 | -1 => ((x.door.swing ?? 1) * swingSign(x.door)) as 1 | -1;
/** Stored swing × this = the side of a → b: a door in a corner stores its side as it is. */
const swingSign = (d: Pick<TextileDoor, 'end' | 'turn'>): 1 | -1 => (d.turn || d.end === 'to' ? 1 : -1);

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
  textileDoors(v).flatMap((d) => (d.owner && d.other ? [[d.owner.id, d.other.id] as [string, string]] : []));

/** The step the door's left edge snaps to along the run, m: whole metres, 250 with Fin, 10 mm with Fri. */
const stepOf = (step: TextileStep) => (step === 'free' ? TEXTILE_UNIT : step === 'standard' ? RUN_UNIT : 1);

/**
 * Byggeregel X21: put a door in run `id` where q is (the opening centred on it, its start snapped along the run by
 * `step`). The run is split in two: the part before keeps its id and holds the door at its end, the part after is a
 * new run. Each side must be at least the shortest textile wall (X17), and the wall as tall as a standard frame, so the
 * header has room over the leaf. At an end of the run that is a 92LTX corner, a door pressed less than half a door from
 * the corner goes into the corner (Bjørn 6.12.2026): the wall at a right angle is its jamb there, and the run's piece
 * between goes; a run exactly one door module between two corners becomes the door, stored on the corner wall. `aim`:
 * the pointer dragged out from the press, as with a Flex door (D-regler, doorAim): the leaf swings to its side and
 * hangs on the jamb of its half of the opening; under DOOR_AIM_MIN from the line, or none, the defaults (face A, the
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
  const j = cornerJamb();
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
  // The opening, half a profile in from each end of the module
  const oa = at(start + j);
  const ob = at(start + M - j);
  const aimed = aim ? aimAt(oa, ob, { x: aim[0], y: aim[1] }) : null;
  /** Swing and hinge from the aim along the run: the swing is the run's face either way (a door in a corner counts its
   *  side along the run too); `flip`: the door's first jamb is the far one (a door at the run's start). */
  const turned = (flip = false): Pick<TextileDoor, 'swing' | 'hinge'> => {
    if (!aimed) return { swing: 1 };
    const hinge = flip ? -aimed.hinge : aimed.hinge;
    return { swing: aimed.side, ...hingeOf(hinge) };
  };
  const i = v.textiles.findIndex((x) => x.id === id);
  const keepFrom = (t.doors ?? []).filter((x) => x.end === 'from');
  const keepTo = (t.doors ?? []).filter((x) => x.end === 'to');
  const put = (runs: FreeTextile[]) => [...v.textiles.slice(0, i), ...runs, ...v.textiles.slice(i + 1)];
  if (atFrom && atTo) {
    // The whole run is the door: stored on the wall in the corner at its start, the door's line turning off its end
    const o = freeTextiles(v).find((x) => x.id !== t.id && (near(x.from, t.from) || near(x.to, t.from)));
    if (!o) return short;
    const oe: 'from' | 'to' = near(o.to, t.from) ? 'to' : 'from';
    const side: 1 | -1 = dot(leftOf(endOut(o, oe)), d) > 0 ? 1 : -1;
    const door: TextileDoor = { end: oe, turn: side, ...turned() };
    const runs = v.textiles.filter((x) => x.id !== t.id).map((x) => (x.id === o.id ? { ...x, doors: [...((x as FreeTextile).doors ?? []), door] } : x));
    return { v: { ...v, textiles: runs }, door: doorId(o.id, oe), a: oa, b: ob };
  }
  if (atFrom) {
    // In the corner at the run's start: the run keeps what is after the door and holds it at its start, a → b
    // running back toward the corner
    const run = withDoors({ ...t, from: at(start + M) }, [...keepTo, { end: 'from', ...turned(true) }]);
    return { v: { ...v, textiles: put([run]) }, door: doorId(id, 'from'), a: ob, b: oa };
  }
  const first = withDoors({ ...t, to: at(start) }, [...keepFrom, { end: 'to', ...turned() }]);
  if (atTo) return { v: { ...v, textiles: put([first]) }, door: doorId(id, 'to'), a: oa, b: ob };
  const nid = nextId(v.textiles.map((x) => x.id), 'ft');
  const second = withDoors({ ...t, id: nid, from: at(start + M) }, keepTo);
  return { v: { ...v, textiles: put([first, second]) }, door: doorId(id, 'to'), a: oa, b: ob };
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
  v: Pick<Variant, 'textiles' | 'walls' | 'objects' | 'stand'> & Partial<Pick<Variant, 'freeDoors'>>,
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
function freeDoorFits(v: Pick<Variant, 'textiles' | 'walls' | 'objects' | 'stand'> & Partial<Pick<Variant, 'freeDoors'>>, from: Point, to: Point): boolean {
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
  const j = cornerJamb();
  const u = dirOf({ from, to });
  const a: Point = pointOut(from, u, j);
  const b: Point = pointOut(to, u, -j);
  const aimed = aim ? aimAt(a, b, { x: aim[0], y: aim[1] }) : null;
  const door: FreeDoor = { id: nextId((v.freeDoors ?? []).map((f) => f.id), 'td'), from, to, swing: aimed?.side ?? 1, ...hingeOf(aimed?.hinge) };
  return { v: { ...v, freeDoors: [...(v.freeDoors ?? []), door] }, door: door.id, a, b };
}

/**
 * Byggeregel M6 for a door standing on its own (Bjørn 6.12.2026: a door turns as a wall does, the door section as one):
 * turned `quarters` quarter turns clockwise in the plan round its middle, its points on the 250 grid. Null when it
 * cannot stand there.
 */
export function turnFreeDoor(v: Variant, id: string, quarters: number): Variant | null {
  const f = v.freeDoors?.find((x) => x.id === id);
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
  const rest = withFree(v, v.freeDoors!.filter((x) => x.id !== id));
  if (!freeDoorFits(rest, from, to)) return null;
  return { ...v, freeDoors: v.freeDoors!.map((x) => (x.id === id ? { ...x, from, to } : x)) };
}

/** A door's drawn points, the centres of its jambs: half a profile out from each side of the opening. */
export const doorPoints = (d: Pick<DoorAt, 'a' | 'b' | 'dir'>): [Point, Point] => [pointOut(d.a, d.dir, -cornerJamb()), pointOut(d.b, d.dir, cornerJamb())];

/** The door as it would stand on its own, from its drawn points (the jambs' centres), when its wall is taken away. */
export function freeDoorOf(d: DoorAt, id: string): FreeDoor {
  const [from, to] = doorPoints(d);
  return { id, from, to, swing: doorSide(d), ...hingeOf(d.door.hinge) };
}

/**
 * Byggeregel X21 (Bjørn 6.12.2026: draw in any order): a door standing on its own goes onto a textile wall that comes to
 * end at one of its drawn points, in line leaving away from it or at a right angle, and is stored on that wall from then
 * on, as if put there; its side and hinge stay where they were. The other jamb is read from where things stand, as for
 * every door.
 */
export function adoptDoors(v: Variant): Variant {
  if (!v.freeDoors?.length) return v;
  let out = v;
  const keep: FreeDoor[] = [];
  for (const f of v.freeDoors) {
    const u = dirOf(f);
    let taken = false;
    for (const [p, into, sign] of [[f.from, u, 1], [f.to, [-u[0], -u[1]], -1]] as [Point, Point, 1 | -1][]) {
      for (const t of freeTextiles(out)) {
        for (const end of ['from', 'to'] as const) {
          if (taken || !near(t[end], p) || (t.doors ?? []).some((x) => x.end === end)) continue;
          const o = endOut(t, end);
          const turn: 0 | 1 | -1 | null = near(o, into) ? 0 : Math.abs(dot(o, into)) < EPS ? (near(leftOf(o), into) ? 1 : -1) : null;
          if (turn === null) continue;
          // Seen from this end the door runs from p: its side and hinge turn with it at the far point
          const base: TextileDoor = { end, ...(turn ? { turn } : {}) };
          const side = ((f.swing ?? 1) * sign) as 1 | -1;
          const hinge = (f.hinge ?? 1) * sign;
          const door: TextileDoor = { ...base, swing: (side * swingSign(base)) as 1 | -1, ...hingeOf(hinge) };
          out = withDoorAdded(out, t, door);
          taken = true;
        }
      }
      if (taken) break;
    }
    if (!taken) keep.push(f);
  }
  return withFree(out, keep);
}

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
        if ((t.doors ?? []).some((x) => x.end === end) || v.textiles.some((o) => o.id !== t.id && (near(o.from, p) || near(o.to, p)))) continue;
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
  const free = new Set(freeTextiles(v).map((x) => x.id));
  const textiles = next.textiles.map((x) => {
    if (x.id === t.id) return { ...x, from: g(x.from), to: g(x.to) };
    if (!free.has(x.id)) return x;
    const k = near(x.from, q) ? 'from' : near(x.to, q) ? 'to' : null;
    // A door at that corner would be torn from its jamb
    if (k && (x as FreeTextile).doors?.some((d) => d.end === k)) return null;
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
  const base: TextileDoor = { end, ...(turn ? { turn } : {}) };
  const x = withDoorOn(e.v, t, base);
  if (!x) return { error: 'Døren settes ved enden av en frittstående tekstilvegg' };
  return { v: withDoorAdded(e.v, t, aimedDoor(base, x.a, x.b, aim)), door: doorId(t.id, end), a: x.a, b: x.b };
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

/** The door `door` on run `t`, as it would stand. */
function withDoorOn(v: Variant, t: FreeTextile, door: TextileDoor): DoorAt | undefined {
  return textileDoors(withDoorAdded(v, t, door)).find((d) => d.id === doorId(t.id, door.end));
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
function doorGaps(v: Pick<Variant, 'textiles' | 'walls' | 'objects'>, rules: Pick<Rules, 'textile'>): Gap[] {
  const runs = freeTextiles(v);
  const M = doorModule();
  const min = rules.textile.minLength;
  const hasDoor = (t: FreeTextile, end: 'from' | 'to') => (t.doors ?? []).some((x) => x.end === end);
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
            if (!best || g < best.g) best = { g, far: { run: r, end: e, corner: !inLine } };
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
  v: Pick<Variant, 'textiles' | 'walls' | 'objects'>,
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
 *  and the corner. */
function fillDoorGap(v: Variant, rules: Rules, id: string, aim: Point | null | undefined): { v: Variant; door: string; a: Point; b: Point } | { error: string } {
  const [runId, end, turnText, side] = id.slice(GAP.length).split(':');
  const x = doorGaps(v, rules).find((g) => g.t.id === runId && g.end === end && String(g.turn) === turnText);
  if (!x) return { error: 'Døren settes i en åpning mellom to tekstilvegger' };
  const low = tooLowForDoor(x.t, rules);
  if (low) return low;
  const M = doorModule();
  const j = cornerJamb();
  const rest = x.g - M;
  const atP = (side !== 'q' && !('post' in x.far)) || rest < EPS;
  const s = atP ? 0 : rest;
  const a = gapAt(x, s + j);
  const b = gapAt(x, s + M - j);
  const doorOn = (base: TextileDoor): TextileDoor => aimedDoor(base, a, b, aim);
  const { doors: _d, id: _i, from: _f, to: _t, ...look } = x.t;
  const newRun = (from: Point, to: Point): FreeTextile => ({ ...look, id: nextId(v.textiles.map((o) => o.id), 'ft'), from, to });
  let textiles = v.textiles;
  let door: string;
  if (atP) {
    // The door at the gap's start, on run t; the rest from the door to the far end
    const base: TextileDoor = { end: x.end, ...(x.turn ? { turn: x.turn } : {}) };
    textiles = withDoorAdded(v, x.t, doorOn(base)).textiles;
    if (rest > EPS) {
      const to = gapAt(x, M);
      const far = x.far as Jamb;
      textiles = far.corner ? [...textiles, newRun(to, gapAt(x, x.g))] : textiles.map((o) => (o.id === far.run.id ? { ...o, [far.end]: to } : o));
    }
    door = doorId(x.t.id, x.end);
  } else {
    // The door at the far end, on the run reaching to it: run t in line, or a new run out of the corner
    const to = gapAt(x, rest);
    if (x.turn === 0) {
      const run = withDoors({ ...x.t, [x.end]: to }, [...(x.t.doors ?? []), doorOn({ end: x.end })]);
      textiles = textiles.map((o) => (o.id === x.t.id ? run : o));
      door = doorId(x.t.id, x.end);
    } else {
      const run = newRun(x.p, to);
      textiles = [...textiles, withDoors(run, [doorOn({ end: 'to' })])];
      door = doorId(run.id, 'to');
    }
  }
  return { v: { ...v, textiles }, door, a, b };
}

/** Byggeregel X21: take door `door` away. The opening fills with textile again: the two runs become one, as drawn; in a
 *  corner the run reaches the corner point again, and a door between two corners becomes a run of its own. */
export function removeTextileDoor(v: Variant, door: string): Variant {
  const d = textileDoors(v).find((x) => x.id === door);
  if (!d) return v;
  if (!d.owner) return withFree(v, (v.freeDoors ?? []).filter((f) => f.id !== door));
  const owner = d.owner;
  const rest = (owner.doors ?? []).filter((x) => x !== d.door);
  const [first, second] = d.jambs;
  const mine = (t: Textile) => (t.id === owner.id ? withDoors(t as FreeTextile, rest) : t);
  if (!second) return { ...v, textiles: v.textiles.map(mine) };
  const startAt: Point = first.corner ? first.run[first.end] : d.a;
  const endAt: Point = second.corner ? doorPoints(d)[1] : d.b;
  if (first.corner && second.corner) {
    // Between two corners: a run of its own, as drawn from corner to corner
    const { doors: _d, id: _i, ...base } = owner;
    const run: FreeTextile = { ...base, id: nextId(v.textiles.map((x) => x.id), 'ft'), from: startAt, to: endAt };
    return { ...v, textiles: [...v.textiles.map(mine), run] };
  }
  // The run in line at b reaches back to the corner
  if (first.corner) return { ...v, textiles: v.textiles.map((t) => (t.id === second.run.id ? { ...t, [second.end]: startAt } : mine(t))) };
  // The run reaches on to the corner
  if (second.corner) return { ...v, textiles: v.textiles.map((t) => (t.id === owner.id ? withDoors({ ...(t as FreeTextile), [d.door.end]: endAt }, rest) : t)) };
  const o = second.run;
  // The other run's far end becomes the joined run's end on that side, with its door if it has one
  const far: TextileDoor['end'] = second.end === 'from' ? 'to' : 'from';
  const farEnd = o[far];
  // A door stored on the far run turned the other way keeps its side: face A of a reversed run is face B
  const flipped = dot(dirOf(o), dirOf(owner)) < 0;
  const carried = (o.doors ?? [])
    .filter((x) => x.end === far)
    .map((x): TextileDoor => {
      const moved = { ...x, end: d.door.end };
      if (!flipped) return moved;
      return x.turn ? { ...moved, turn: other(x.turn) } : { ...moved, swing: other(x.swing) };
    });
  const joined = withDoors({ ...owner, [d.door.end]: farEnd }, [...rest, ...carried]);
  return { ...v, textiles: v.textiles.filter((t) => t.id !== o.id).map((t) => (t.id === owner.id ? joined : t)) };
}

/** Byggeregel X21: the leaf swings to the other side. */
export function flipTextileDoor(v: Variant, door: string): Variant {
  const d = textileDoors(v).find((x) => x.id === door);
  if (!d) return v;
  if (!d.owner) return withFree(v, (v.freeDoors ?? []).map((f) => (f.id === door ? { ...f, swing: other(f.swing) } : f)));
  const owner = d.owner;
  return { ...v, textiles: v.textiles.map((t) => (t.id === owner.id ? withDoors(t, (t.doors ?? []).map((x) => (x === d.door ? { ...x, swing: other(x.swing) } : x))) : t)) };
}

/** Byggeregel X21: the leaf hangs on the other jamb. */
export function flipTextileHinge(v: Variant, door: string): Variant {
  const d = textileDoors(v).find((x) => x.id === door);
  if (!d) return v;
  if (!d.owner) return withFree(v, (v.freeDoors ?? []).map((f) => (f.id === door ? withHinge(f, other(f.hinge)) : f)));
  const owner = d.owner;
  return { ...v, textiles: v.textiles.map((t) => (t.id === owner.id ? withDoors(t, (t.doors ?? []).map((x) => (x === d.door ? withHinge(x, other(x.hinge)) : x))) : t)) };
}

function withHinge<D extends { hinge?: 1 | -1 }>(d: D, hinge: 1 | -1): D {
  const { hinge: _h, ...rest } = d;
  return { ...rest, ...hingeOf(hinge) } as D;
}

/** v with `door` added to run t. */
function withDoorAdded<V extends Pick<Variant, 'textiles'>>(v: V, t: FreeTextile, door: TextileDoor): V {
  return { ...v, textiles: v.textiles.map((o) => (o.id === t.id ? { ...t, doors: [...(t.doors ?? []), door] } : o)) };
}

/** A door on a run's end, turned toward `aim` in its opening a–b (as a Flex door, D-regler): its side stored as the
 *  door counts it; no aim, or too close to the line, the defaults (face A, the first jamb). */
function aimedDoor(base: TextileDoor, a: Point, b: Point, aim: Point | null | undefined): TextileDoor {
  const aimed = aim ? aimAt(a, b, { x: aim[0], y: aim[1] }) : null;
  return { ...base, swing: aimed ? ((aimed.side * swingSign(base)) as 1 | -1) : 1, ...hingeOf(aimed?.hinge) };
}

/** v with these free doors (none: the field left out). */
function withFree<V extends Partial<Pick<Variant, 'freeDoors'>>>(v: V, doors: FreeDoor[]): V {
  const { freeDoors: _f, ...rest } = v;
  return (doors.length ? { ...rest, freeDoors: doors } : rest) as V;
}

function withDoors(t: FreeTextile, doors: TextileDoor[]): FreeTextile {
  const { doors: _d, ...rest } = t;
  return doors.length ? { ...rest, doors } : rest;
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
