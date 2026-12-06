// Byggeregel X21: a door in a free-standing textile wall (Bjørn 6.12.2026). The wall is split at the door into two runs:
// each is an ordinary textile wall whose end at the door is a jamb, and the door between them is a leaf and a header,
// all 43TX. The door is stored on the run whose end is one jamb (Textile.doors); the other jamb is read from where the
// next run in line begins, as every coupling is read from where the parts stand. A jamb can also be a textile wall
// meeting the door's line at a right angle, in a corner. The door module is always 1000 c/c between drawn points, as a
// Flex door between post centres (Bjørn 6.12.2026): each jamb's end upright stands centred on its drawn point, so the
// opening begins half a profile past it, in line or in a corner.
import { RECIPES } from '../../foga/recipes';
import { cornerJamb, doorModule, openingWidth, postAt, postEnds } from './posts';
import { aimAt } from '../doorPose';
import { nextId } from '../ids';
import { wallModules } from '../grid';
import type { FreeDoor, FreeTextile, Point, Textile, TextileDoor, Variant } from '../types';
import type { Rules } from '../../rules/rules';
import { fullTextileHeight } from './inFrame';
import { tooShort, type TextileStep } from './limits';
import { contact, cornerEnds } from './corners';
import { freeTextiles } from './mounts';

const EPS = 1e-6;
const r3 = (x: number) => Math.round(x * 1000) / 1000;
const length = (t: Pick<FreeTextile, 'from' | 'to'>) => Math.hypot(t.to[0] - t.from[0], t.to[1] - t.from[1]);
const dirOf = (t: Pick<FreeTextile, 'from' | 'to'>): Point => {
  const L = length(t) || 1;
  return [(t.to[0] - t.from[0]) / L, (t.to[1] - t.from[1]) / L];
};
const near = (a: Point, b: Point) => Math.abs(a[0] - b[0]) < 1e-4 && Math.abs(a[1] - b[1]) < 1e-4;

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

const left = (u: Point): Point => [-u[1], u[0]];
const dot = (p: Point, q: Point) => p[0] * q[0] + p[1] * q[1];
const outOf = (t: FreeTextile, end: 'from' | 'to'): Point => {
  const d = dirOf(t);
  return end === 'to' ? d : [-d[0], -d[1]];
};

/** Byggeregel X21: every textile door in the variant, on runs standing on foot plates, then those standing on their
 *  own. */
export function textileDoors(v: DoorScene): DoorAt[] {
  return [...runDoors(v), ...(v.freeDoors ?? []).map((f) => freeDoorAt(v, f))];
}

/** A door standing on its own: a Flex post or a 194 of its own at each drawn point (Byggeregel X23). */
function freeDoorAt(v: DoorScene, f: FreeDoor): DoorAt {
  const j = cornerJamb();
  const out = dirOf(f);
  const a: Point = [r3(f.from[0] + out[0] * j), r3(f.from[1] + out[1] * j)];
  const b: Point = [r3(f.to[0] - out[0] * j), r3(f.to[1] - out[1] * j)];
  const own: Point[] = [];
  let open = false;
  for (const [p, toward] of [[f.from, [-out[0], -out[1]]], [f.to, out]] as [Point, Point][]) {
    if (postAt(v, p) || flexPostAt(v, p, toward)) continue;
    if (clearOfWalls(v, p)) own.push(p);
    else open = true;
  }
  const door: TextileDoor = { end: 'to', swing: f.swing ?? 1, ...(f.hinge === -1 ? { hinge: -1 } : {}) };
  return { id: f.id, free: f, door, a, b, dir: out, own, ...(open ? { open } : {}), jambs: [] };
}

function runDoors(v: DoorScene): DoorAt[] {
  const runs = freeTextiles(v);
  const j = cornerJamb();
  return runs.flatMap((t) =>
    (t.doors ?? []).map((door) => {
      const end = t[door.end];
      const u = outOf(t, door.end);
      // In a corner (`turn`) the door's line turns left or right at the run's end; the opening begins half a profile
      // out from the end, in line or turned
      const out: Point = door.turn ? (door.turn === 1 ? left(u) : [-left(u)[0], -left(u)[1]]) : u;
      const a: Point = [r3(end[0] + out[0] * j), r3(end[1] + out[1] * j)];
      const w = openingWidth();
      const b: Point = [r3(a[0] + out[0] * w), r3(a[1] + out[1] * w)];
      const first: Jamb = { run: t, end: door.end, corner: !!door.turn };
      // The other jamb: a run whose end is half a profile past b, in line leaving away from the opening, or at a right
      // angle in a corner
      const c: Point = [r3(b[0] + out[0] * j), r3(b[1] + out[1] * j)];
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
  const nA = left(d);
  const n: Point = [left(x.dir)[0] * s, left(x.dir)[1] * s];
  if (!x.door.turn) return dot(nA, n) > 0 ? 'a' : 'b';
  const toward = dot(nA, x.dir) > 0 ? 'a' : 'b';
  const runSide = dot(n, outOf(x.owner, x.door.end)) < 0;
  return runSide ? toward : toward === 'a' ? 'b' : 'a';
}

/** The side a textile door swings to, as the shared door pose counts it (domain/doorPose.ts): 1 left of a → b. Stored
 *  1 is face A of the run it is on (its left); a door at the run's start opens against the run's way. */
export const doorSide = (x: Pick<DoorAt, 'door'>): 1 | -1 => ((x.door.swing ?? 1) * swingSign(x.door)) as 1 | -1;
/** Stored swing × this = the side of a → b: a door in a corner stores its side as it is. */
const swingSign = (d: Pick<TextileDoor, 'end' | 'turn'>): 1 | -1 => (d.turn || d.end === 'to' ? 1 : -1);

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
const stepOf = (step: TextileStep) => (step === 'free' ? 0.01 : step === 'standard' ? 0.25 : 1);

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
  if (id.startsWith(GAP)) return fillDoorGap(v, rules, id, aim);
  if (id.startsWith(END)) return doorAtEnd(v, rules, id, aim);
  if (id.startsWith(FLOOR)) return doorOnFloor(v, id, aim);
  const t = freeTextiles(v).find((x) => x.id === id);
  if (!t) return { error: 'Døren settes i en frittstående tekstilvegg' };
  const H = t.height ?? fullTextileHeight(rules);
  if (H < RECIPES.textileDoor.standardTop / 1000 - EPS) return { error: `En tekstildør trenger en vegg på minst ${String(RECIPES.textileDoor.standardTop / 1000).replace('.', ',')} m` };
  const L = length(t);
  const M = doorModule();
  const j = cornerJamb();
  const min = rules.textile.minLength;
  const posts = postEnds(v, t);
  const k = cornerEnds(v).get(t.id) ?? {};
  // A corner with a 92LTX or a 194 (Byggeregel X23)
  const corner = { from: !!k.from || posts.from > 0, to: !!k.to || posts.to > 0 };
  const d = dirOf(t);
  const along = (q[0] - t.from[0]) * d[0] + (q[1] - t.from[1]) * d[1];
  const at = (x: number): Point => [r3(t.from[0] + d[0] * x), r3(t.from[1] + d[1] * x)];
  // The door module's start along the run: the module centred on q
  const raw = along - M / 2;
  // Less than half a door from a corner: into the corner
  const atFrom = !!corner.from && raw < M / 2;
  const atTo = !!corner.to && raw > L - M - M / 2;
  const short = { error: `Tekstilveggen er for kort til en dør · ${tooShort(rules).toLowerCase()} på hver side` };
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
  if ((before > EPS && before < min - EPS) || (after > EPS && after < min - EPS)) return short;
  // The opening, half a profile in from each end of the module
  const oa = at(start + j);
  const ob = at(start + M - j);
  const aimed = aim ? aimAt(oa, ob, { x: aim[0], y: aim[1] }) : null;
  /** Swing and hinge from the aim along the run: the swing is the run's face either way (a door in a corner counts its
   *  side along the run too); `flip`: the door's first jamb is the far one (a door at the run's start). */
  const turned = (flip = false): Pick<TextileDoor, 'swing' | 'hinge'> => {
    if (!aimed) return { swing: 1 };
    const hinge = flip ? -aimed.hinge : aimed.hinge;
    return { swing: aimed.side, ...(hinge === -1 ? { hinge: -1 } : {}) };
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
    const side: 1 | -1 = dot(left(outOf(o, oe)), d) > 0 ? 1 : -1;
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
  return { id: `${FLOOR}${from[0]}:${from[1]}:${h ? 'h' : 'v'}`, a: [r3(from[0] + u[0] * j), r3(from[1] + u[1] * j)], b: [r3(to[0] - u[0] * j), r3(to[1] - u[1] * j)] };
}

/** Can a door stand alone from → to: on the stand, nothing in its module but what ends on its points, no other door's
 *  module over it, and a post to hang on at each point (a Flex post, or open floor for a 194). */
function freeDoorFits(v: Pick<Variant, 'textiles' | 'walls' | 'objects' | 'stand'> & Partial<Pick<Variant, 'freeDoors'>>, from: Point, to: Point): boolean {
  const on = (p: Point) => p[0] > -EPS && p[1] > -EPS && p[0] < v.stand.width + EPS && p[1] < v.stand.depth + EPS;
  if (!on(from) || !on(to)) return false;
  const seg = { from, to };
  const endsOnly = (r: Pick<FreeTextile, 'from' | 'to'>) => {
    const k = contact(r, seg);
    if (k.kind === 'none') return true;
    if (k.kind === 'line') return k.touchOnly;
    return (near(k.p, from) || near(k.p, to)) && (near(r.from, k.p) || near(r.to, k.p));
  };
  if (!freeTextiles(v).every(endsOnly)) return false;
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
  const a: Point = [r3(from[0] + u[0] * j), r3(from[1] + u[1] * j)];
  const b: Point = [r3(to[0] - u[0] * j), r3(to[1] - u[1] * j)];
  const aimed = aim ? aimAt(a, b, { x: aim[0], y: aim[1] }) : null;
  const door: FreeDoor = { id: nextId((v.freeDoors ?? []).map((f) => f.id), 'td'), from, to, swing: aimed?.side ?? 1, ...(aimed?.hinge === -1 ? { hinge: -1 } : {}) };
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
  const snap = (x: number) => r3(Math.round(x / 0.25) * 0.25);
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

/** The door as it would stand on its own, from its drawn points (the jambs' centres), when its wall is taken away. */
export function freeDoorOf(d: DoorAt, id: string): FreeDoor {
  const j = cornerJamb();
  const from: Point = [r3(d.a[0] - d.dir[0] * j), r3(d.a[1] - d.dir[1] * j)];
  const to: Point = [r3(d.b[0] + d.dir[0] * j), r3(d.b[1] + d.dir[1] * j)];
  return { id, from, to, swing: doorSide(d), ...(d.door.hinge === -1 ? { hinge: -1 } : {}) };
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
          const o = outOf(t, end);
          const turn: 0 | 1 | -1 | null = near(o, into) ? 0 : Math.abs(dot(o, into)) < EPS ? (near(left(o), into) ? 1 : -1) : null;
          if (turn === null) continue;
          // Seen from this end the door runs from p: its side and hinge turn with it at the far point
          const base: TextileDoor = { end, ...(turn ? { turn } : {}) };
          const side = ((f.swing ?? 1) * sign) as 1 | -1;
          const hinge = (f.hinge ?? 1) * sign;
          const door: TextileDoor = { ...base, swing: (side * swingSign(base)) as 1 | -1, ...(hinge === -1 ? { hinge: -1 } : {}) };
          out = { ...out, textiles: out.textiles.map((x) => (x.id === t.id ? { ...t, doors: [...(t.doors ?? []), door] } : x)) };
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
  const runs = freeTextiles(v);
  const M = doorModule();
  const j = cornerJamb();
  for (const turn of [0, 1, -1] as const) {
    for (const t of runs) {
      for (const end of ['from', 'to'] as const) {
        const p = t[end];
        if ((t.doors ?? []).some((x) => x.end === end) || runs.some((o) => o !== t && (near(o.from, p) || near(o.to, p)))) continue;
        const u = outOf(t, end);
        const o: Point = turn === 0 ? u : turn === 1 ? left(u) : [-left(u)[0], -left(u)[1]];
        const rx = q.x - p[0];
        const ry = q.y - p[1];
        const along = rx * o[0] + ry * o[1];
        if (along < 0 || along > M || Math.abs(rx * -o[1] + ry * o[0]) > within) continue;
        const c: Point = [r3(p[0] + o[0] * M), r3(p[1] + o[1] * M)];
        const seg = { from: p, to: c };
        const touches = (r: Pick<FreeTextile, 'from' | 'to'>) => {
          const k = contact(r, seg);
          if (k.kind === 'none') return true;
          if (k.kind === 'line') return k.touchOnly && !near(r.from, c) && !near(r.to, c);
          return near(k.p, p);
        };
        if (!runs.every(touches) || !v.walls.every((w) => wallModules(w).every((m) => contact({ from: m.a, to: m.b }, seg).kind === 'none'))) continue;
        const a: Point = [r3(p[0] + o[0] * j), r3(p[1] + o[1] * j)];
        return { id: `${END}${t.id}:${end}:${turn}`, a, b: [r3(a[0] + o[0] * openingWidth()), r3(a[1] + o[1] * openingWidth())] };
      }
    }
  }
  return undefined;
}

/** Byggeregel X23: the door put at the free end `id` (textileDoorEnd), turned toward `aim`. */
function doorAtEnd(v: Variant, rules: Rules, id: string, aim: Point | null | undefined): { v: Variant; door: string; a: Point; b: Point } | { error: string } {
  const [runId, end, turnText] = id.slice(END.length).split(':');
  const t = freeTextiles(v).find((x) => x.id === runId);
  if (!t || (end !== 'from' && end !== 'to')) return { error: 'Døren settes ved enden av en frittstående tekstilvegg' };
  const H = t.height ?? fullTextileHeight(rules);
  if (H < RECIPES.textileDoor.standardTop / 1000 - EPS) return { error: `En tekstildør trenger en vegg på minst ${String(RECIPES.textileDoor.standardTop / 1000).replace('.', ',')} m` };
  const base: TextileDoor = { end, ...(turnText === '1' ? { turn: 1 } : turnText === '-1' ? { turn: -1 } : {}) };
  const x = withDoorOn(v, t, base);
  if (!x) return { error: 'Døren settes ved enden av en frittstående tekstilvegg' };
  const aimed = aim ? aimAt(x.a, x.b, { x: aim[0], y: aim[1] }) : null;
  const door: TextileDoor = { ...base, swing: aimed ? ((aimed.side * swingSign(base)) as 1 | -1) : 1, ...(aimed?.hinge === -1 ? { hinge: -1 } : {}) };
  return { v: { ...v, textiles: v.textiles.map((o) => (o.id === t.id ? { ...t, doors: [...(t.doors ?? []), door] } : o)) }, door: doorId(t.id, end), a: x.a, b: x.b };
}

/** No system wall module through `p`: a door against a wall mid-felt has no post of its own yet (ikke-bygget). */
function clearOfWalls(v: Pick<Variant, 'walls'>, p: Point): boolean {
  return v.walls.every((w) =>
    wallModules(w).every((m) => {
      const dx = m.b[0] - m.a[0];
      const dy = m.b[1] - m.a[1];
      const l2 = dx * dx + dy * dy || 1;
      const k = Math.max(0, Math.min(1, ((p[0] - m.a[0]) * dx + (p[1] - m.a[1]) * dy) / l2));
      return Math.hypot(p[0] - m.a[0] - dx * k, p[1] - m.a[1] - dy * k) > 0.03;
    }),
  );
}

/** The door `door` on run `t`, as it would stand. */
function withDoorOn(v: Variant, t: FreeTextile, door: TextileDoor): DoorAt | undefined {
  const next = { ...v, textiles: v.textiles.map((o) => (o.id === t.id ? { ...t, doors: [...(t.doors ?? []), door] } : o)) };
  return textileDoors(next).find((d) => d.id === doorId(t.id, door.end));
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
        const u = outOf(t, end);
        const o: Point = turn === 0 ? u : turn === 1 ? left(u) : [-left(u)[0], -left(u)[1]];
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
            if (inLine && dot(outOf(r, e), o) > 0) continue;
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
        const q: Point = [r3(p[0] + o[0] * best.g), r3(p[1] + o[1] * best.g)];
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
const gapAt = (x: Gap, d: number): Point => [r3(x.p[0] + x.out[0] * d), r3(x.p[1] + x.out[1] * d)];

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
  const H = x.t.height ?? fullTextileHeight(rules);
  if (H < RECIPES.textileDoor.standardTop / 1000 - EPS) return { error: `En tekstildør trenger en vegg på minst ${String(RECIPES.textileDoor.standardTop / 1000).replace('.', ',')} m` };
  const M = doorModule();
  const j = cornerJamb();
  const rest = x.g - M;
  const atP = (side !== 'q' && !('post' in x.far)) || rest < EPS;
  const s = atP ? 0 : rest;
  const a = gapAt(x, s + j);
  const b = gapAt(x, s + M - j);
  const aimed = aim ? aimAt(a, b, { x: aim[0], y: aim[1] }) : null;
  /** The door on a run's end, its side stored as the door counts it. */
  const doorOn = (base: TextileDoor): TextileDoor => ({ ...base, swing: aimed ? ((aimed.side * swingSign(base)) as 1 | -1) : 1, ...(aimed?.hinge === -1 ? { hinge: -1 } : {}) });
  const { doors: _d, id: _i, from: _f, to: _t, ...look } = x.t;
  const newRun = (from: Point, to: Point): FreeTextile => ({ ...look, id: nextId(v.textiles.map((o) => o.id), 'ft'), from, to });
  let textiles = v.textiles;
  let door: string;
  if (atP) {
    // The door at the gap's start, on run t; the rest from the door to the far end
    const base: TextileDoor = { end: x.end, ...(x.turn ? { turn: x.turn } : {}) };
    textiles = textiles.map((o) => (o.id === x.t.id ? { ...x.t, doors: [...(x.t.doors ?? []), doorOn(base)] } : o));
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
  const j = cornerJamb();
  const startAt: Point = first.corner ? first.run[first.end] : d.a;
  const endAt: Point = second.corner ? [r3(d.b[0] + d.dir[0] * j), r3(d.b[1] + d.dir[1] * j)] : d.b;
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
      return x.turn ? { ...moved, turn: (x.turn === 1 ? -1 : 1) as 1 | -1 } : { ...moved, swing: (x.swing === -1 ? 1 : -1) as 1 | -1 };
    });
  const joined = withDoors({ ...owner, [d.door.end]: farEnd }, [...rest, ...carried]);
  return { ...v, textiles: v.textiles.filter((t) => t.id !== o.id).map((t) => (t.id === owner.id ? joined : t)) };
}

/** Byggeregel X21: the leaf swings to the other side. */
export function flipTextileDoor(v: Variant, door: string): Variant {
  const d = textileDoors(v).find((x) => x.id === door);
  if (!d) return v;
  if (!d.owner) return withFree(v, (v.freeDoors ?? []).map((f) => (f.id === door ? { ...f, swing: (f.swing === -1 ? 1 : -1) as 1 | -1 } : f)));
  const owner = d.owner;
  return { ...v, textiles: v.textiles.map((t) => (t.id === owner.id ? withDoors(t, (t.doors ?? []).map((x) => (x === d.door ? { ...x, swing: (x.swing === -1 ? 1 : -1) as 1 | -1 } : x))) : t)) };
}

/** Byggeregel X21: the leaf hangs on the other jamb. */
export function flipTextileHinge(v: Variant, door: string): Variant {
  const d = textileDoors(v).find((x) => x.id === door);
  if (!d) return v;
  if (!d.owner) return withFree(v, (v.freeDoors ?? []).map((f) => (f.id === door ? withHinge(f, f.hinge === -1 ? 1 : -1) : f)));
  const owner = d.owner;
  return { ...v, textiles: v.textiles.map((t) => (t.id === owner.id ? withDoors(t, (t.doors ?? []).map((x) => (x === d.door ? { ...x, hinge: (x.hinge === -1 ? 1 : -1) as 1 | -1 } : x))) : t)) };
}

function withHinge(f: FreeDoor, hinge: 1 | -1): FreeDoor {
  const { hinge: _h, ...rest } = f;
  return hinge === -1 ? { ...rest, hinge } : rest;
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
