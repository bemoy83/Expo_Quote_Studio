// Byggeregel X21: a door in a free-standing textile wall (Bjørn 6.12.2026). The wall is split at the door into two runs:
// each is an ordinary textile wall whose end at the door is a jamb, and the door between them is a leaf and a header,
// all 43TX. The door is stored on the run whose end is one jamb (Textile.doors); the other jamb is read from where the
// next run in line begins, as every coupling is read from where the parts stand. A jamb can also be a textile wall
// meeting the door's line at a right angle, in a corner (Bjørn 6.12.2026): the door module is 1000 c/c as a Flex door,
// so the opening stands half a profile in from the corner point.
import { RECIPES, doorOpening } from '../../foga/recipes';
import { fogaPart } from '../../foga/parts';
import { aimAt } from '../doorPose';
import { nextId } from '../ids';
import type { FreeTextile, Point, Textile, TextileDoor, Variant } from '../types';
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

/** The opening between the jambs, m. */
export const openingWidth = () => doorOpening(RECIPES.textileDoor) / 1000;

/** From a corner point (where the centre lines cross) to the opening, m: half the profile of the wall meeting there,
 *  whose end upright is the jamb (Byggeregel X21, door module 1000 c/c). */
export const cornerJamb = () => (fogaPart(RECIPES.textileFrame.profile).section?.[0] ?? 40) / 2000;

/** One jamb of a door: the run whose end it is, which end, and whether it meets the door's line at a right angle
 *  (`corner`: the run's end is the corner point, half a profile from the opening). */
export interface Jamb {
  run: FreeTextile;
  end: 'from' | 'to';
  corner: boolean;
}

/** A textile door as it stands: the run it is stored on and which end, the opening from that end (`a`) to the other
 *  jamb (`b`), the way out of the opening (`dir`, a → b), and the run whose end is the other jamb. */
export interface DoorAt {
  id: string;
  owner: FreeTextile;
  door: TextileDoor;
  a: Point;
  b: Point;
  dir: Point;
  /** The run whose end is the other jamb: in line from `b`, or at a right angle in a corner past `b`. None: the door
   *  has only one jamb and is not built. */
  other?: FreeTextile;
  /** The jambs at `a` and at `b` (the second only when `other` is there). */
  jambs: [Jamb, Jamb?];
}

/** A door's id in the selection and the calc: its run and end. */
export const doorId = (owner: string, end: TextileDoor['end']) => `${owner}:${end}`;

const left = (u: Point): Point => [-u[1], u[0]];
const dot = (p: Point, q: Point) => p[0] * q[0] + p[1] * q[1];
const outOf = (t: FreeTextile, end: 'from' | 'to'): Point => {
  const d = dirOf(t);
  return end === 'to' ? d : [-d[0], -d[1]];
};

/** Byggeregel X21: every textile door in the variant, on runs standing on foot plates. */
export function textileDoors(v: Pick<Variant, 'textiles' | 'walls' | 'objects'>): DoorAt[] {
  const runs = freeTextiles(v);
  const j = cornerJamb();
  return runs.flatMap((t) =>
    (t.doors ?? []).map((door) => {
      const end = t[door.end];
      const u = outOf(t, door.end);
      // In a corner (`turn`) the door's line turns left or right at the run's end, half a profile out from it
      const out: Point = door.turn ? (door.turn === 1 ? left(u) : [-left(u)[0], -left(u)[1]]) : u;
      const a: Point = door.turn ? [r3(end[0] + out[0] * j), r3(end[1] + out[1] * j)] : end;
      const w = openingWidth();
      const b: Point = [r3(a[0] + out[0] * w), r3(a[1] + out[1] * w)];
      const first: Jamb = { run: t, end: door.end, corner: !!door.turn };
      // The other jamb: a run in line that has an end at b and leaves away from the opening, or one at a right angle
      // whose end is the corner point half a profile past b
      const c: Point = [r3(b[0] + out[0] * j), r3(b[1] + out[1] * j)];
      let second: Jamb | undefined;
      for (const o of runs) {
        if (o.id === t.id) continue;
        const od = dirOf(o);
        const cross = Math.abs(od[0] * out[1] - od[1] * out[0]);
        if (cross < EPS) {
          if (near(o.from, b) && dot(od, out) > 0) second = { run: o, end: 'from', corner: false };
          else if (near(o.to, b) && dot(od, out) < 0) second = { run: o, end: 'to', corner: false };
        } else if (Math.abs(dot(od, out)) < EPS) {
          if (near(o.from, c)) second = { run: o, end: 'from', corner: true };
          else if (near(o.to, c)) second = { run: o, end: 'to', corner: true };
        }
        if (second) break;
      }
      return { id: doorId(t.id, door.end), owner: t, door, a, b, dir: out, ...(second ? { other: second.run } : {}), jambs: [first, second] as [Jamb, Jamb?] };
    }),
  );
}

/** Which face of the run the door is stored on its side `s` of a → b (1 left) shows: the run's face whose side it
 *  is; in a corner, where the run is at a right angle to the door, the face turned toward the opening on the side the
 *  run stands, the other one on the other side. */
export function doorFaceOn(x: Pick<DoorAt, 'owner' | 'door' | 'dir'>, s: 1 | -1): 'a' | 'b' {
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

/** The run ends that are a jamb of a built door, by run: they stand where they are drawn, as at a corner post. In a
 *  corner the wall meeting there is the jamb itself, its end upright, hinge side or not (Bjørn 6.12.2026: a door gets
 *  a post of its own only where it cannot couple straight onto the textile wall facing it); its frame reaches half a
 *  profile past the corner point (`trim` negative), so its end is flush with the faces of the leaf and header. */
export function doorEnds(v: Pick<Variant, 'textiles' | 'walls' | 'objects'>): Map<string, DoorEnds> {
  const out = new Map<string, DoorEnds>();
  const mark = (x: Jamb) => {
    const e = out.get(x.run.id) ?? { from: false, to: false, trim: { from: 0, to: 0 }, corner: { from: false, to: false } };
    e[x.end] = true;
    if (x.corner) {
      e.trim[x.end] = -cornerJamb();
      e.corner[x.end] = true;
    }
    out.set(x.run.id, e);
  };
  for (const d of textileDoors(v)) {
    const [p, q] = d.jambs;
    if (!q) continue;
    for (const x of [p, q]) mark(x);
  }
  return out;
}

/** The two runs a built door joins, as pairs of ids (Byggeregel M1: they move as one). */
export const doorLinks = (v: Pick<Variant, 'textiles' | 'walls' | 'objects'>): [string, string][] =>
  textileDoors(v).flatMap((d) => (d.other ? [[d.owner.id, d.other.id] as [string, string]] : []));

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
  const t = freeTextiles(v).find((x) => x.id === id);
  if (!t) return { error: 'Døren settes i en frittstående tekstilvegg' };
  const H = t.height ?? fullTextileHeight(rules);
  if (H < RECIPES.textileDoor.standardTop / 1000 - EPS) return { error: `En tekstildør trenger en vegg på minst ${String(RECIPES.textileDoor.standardTop / 1000).replace('.', ',')} m` };
  const L = length(t);
  const w = openingWidth();
  const j = cornerJamb();
  const min = rules.textile.minLength;
  const corner = cornerEnds(v).get(t.id) ?? {};
  const d = dirOf(t);
  const along = (q[0] - t.from[0]) * d[0] + (q[1] - t.from[1]) * d[1];
  const at = (x: number): Point => [r3(t.from[0] + d[0] * x), r3(t.from[1] + d[1] * x)];
  const raw = along - w / 2;
  // Less than half a door from a corner: into the corner
  const atFrom = !!corner.from && raw < j + w / 2;
  const atTo = !!corner.to && raw > L - j - w - w / 2;
  const short = { error: `Tekstilveggen er for kort til en dør · ${tooShort(rules).toLowerCase()} på hver side` };
  let start: number;
  if (atFrom && atTo) {
    if (Math.abs(L - w - 2 * j) > EPS) return short;
    start = j;
  } else if (atFrom) start = j;
  else if (atTo) start = L - j - w;
  else {
    if (L < w + 2 * min - EPS) return short;
    const s = stepOf(step);
    start = Math.max(min, Math.min(L - w - min, Math.round(raw / s) * s));
  }
  const before = atFrom ? 0 : start;
  const after = atTo ? 0 : L - start - w;
  if ((before > EPS && before < min - EPS) || (after > EPS && after < min - EPS)) return short;
  const aimed = aim ? aimAt(at(start), at(start + w), { x: aim[0], y: aim[1] }) : null;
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
    return { v: { ...v, textiles: runs }, door: doorId(o.id, oe), a: at(start), b: at(start + w) };
  }
  if (atFrom) {
    // In the corner at the run's start: the run keeps what is after the door and holds it at its start, a → b
    // running back toward the corner
    const run = withDoors({ ...t, from: at(start + w) }, [...keepTo, { end: 'from', ...turned(true) }]);
    return { v: { ...v, textiles: put([run]) }, door: doorId(id, 'from'), a: at(start + w), b: at(start) };
  }
  const first = withDoors({ ...t, to: at(start) }, [...keepFrom, { end: 'to', ...turned() }]);
  if (atTo) return { v: { ...v, textiles: put([first]) }, door: doorId(id, 'to'), a: at(start), b: at(start + w) };
  const nid = nextId(v.textiles.map((x) => x.id), 'ft');
  const second = withDoors({ ...t, id: nid, from: at(start + w) }, keepTo);
  return { v: { ...v, textiles: put([first, second]) }, door: doorId(id, 'to'), a: at(start), b: at(start + w) };
}

const GAP = 'gap:';

/** A door with `door` added to run `t`, as it would stand. */
function withDoor(v: Variant, t: FreeTextile, door: TextileDoor): DoorAt | undefined {
  const next = { ...v, textiles: v.textiles.map((o) => (o.id === t.id ? { ...t, doors: [...(t.doors ?? []), door] } : o)) };
  return textileDoors(next).find((d) => d.id === doorId(t.id, door.end));
}

/**
 * Byggeregel X21 (Bjørn 6.12.2026): an open gap of exactly one door module between two textile wall ends, near q: in
 * line (the opening 960 between the ends), or in a corner where a wall meets the door's line (1000 c/c), so a door
 * closes three walls drawn round a 1 × 1. Nothing may stand in it. The pen's target, as `gap:<run>:<end>:<turn>`, and
 * the opening; a run in line holds the door before a wall in a corner does.
 */
export function textileDoorGap(v: Pick<Variant, 'textiles' | 'walls' | 'objects'>, q: { x: number; y: number }, within = 0.15): { id: string; a: Point; b: Point } | undefined {
  const runs = freeTextiles(v);
  const w = openingWidth();
  for (const turn of [0, 1, -1] as const) {
    for (const t of runs) {
      for (const end of ['from', 'to'] as const) {
        if ((t.doors ?? []).some((x) => x.end === end)) continue;
        const x = withDoor(v as Variant, t, { end, ...(turn ? { turn } : {}) });
        if (!x?.other) continue;
        const rx = q.x - x.a[0];
        const ry = q.y - x.a[1];
        const along = rx * x.dir[0] + ry * x.dir[1];
        if (along < 0 || along > w || Math.abs(rx * -x.dir[1] + ry * x.dir[0]) > within) continue;
        // Nothing stands in it: only its jambs touch it, at its ends
        const seg = { from: x.a, to: x.b };
        const clear = runs.every((o) => {
          const c = contact(o, seg);
          if (c.kind === 'none') return true;
          if (c.kind === 'line') return c.touchOnly;
          return near(c.p, x.a) || near(c.p, x.b);
        });
        if (clear) return { id: `${GAP}${t.id}:${end}:${turn}`, a: x.a, b: x.b };
      }
    }
  }
  return undefined;
}

/** Byggeregel X21: the door put in gap `id` (textileDoorGap), turned toward `aim` as a door put in a wall. */
function fillDoorGap(v: Variant, rules: Rules, id: string, aim: Point | null | undefined): { v: Variant; door: string; a: Point; b: Point } | { error: string } {
  const [runId, end, turn] = id.slice(GAP.length).split(':');
  const t = freeTextiles(v).find((x) => x.id === runId);
  if (!t || (end !== 'from' && end !== 'to')) return { error: 'Døren settes i en frittstående tekstilvegg' };
  const H = t.height ?? fullTextileHeight(rules);
  if (H < RECIPES.textileDoor.standardTop / 1000 - EPS) return { error: `En tekstildør trenger en vegg på minst ${String(RECIPES.textileDoor.standardTop / 1000).replace('.', ',')} m` };
  const base: TextileDoor = { end, ...(turn === '1' ? { turn: 1 } : turn === '-1' ? { turn: -1 } : {}) };
  const x = withDoor(v, t, base);
  if (!x?.other) return { error: 'Åpningen er ikke én dørmodul' };
  const aimed = aim ? aimAt(x.a, x.b, { x: aim[0], y: aim[1] }) : null;
  // The side of a → b, stored as the door counts it
  const door: TextileDoor = { ...base, swing: aimed ? ((aimed.side * swingSign(base)) as 1 | -1) : 1, ...(aimed?.hinge === -1 ? { hinge: -1 } : {}) };
  return { v: { ...v, textiles: v.textiles.map((o) => (o.id === t.id ? { ...t, doors: [...(t.doors ?? []), door] } : o)) }, door: doorId(t.id, end), a: x.a, b: x.b };
}

/** Byggeregel X21: take door `door` away. The opening fills with textile again: the two runs become one, as drawn; in a
 *  corner the run reaches the corner point again, and a door between two corners becomes a run of its own. */
export function removeTextileDoor(v: Variant, door: string): Variant {
  const d = textileDoors(v).find((x) => x.id === door);
  if (!d) return v;
  const rest = (d.owner.doors ?? []).filter((x) => x !== d.door);
  const [first, second] = d.jambs;
  const mine = (t: Textile) => (t.id === d.owner.id ? withDoors(t as FreeTextile, rest) : t);
  if (!second) return { ...v, textiles: v.textiles.map(mine) };
  const j = cornerJamb();
  const startAt: Point = first.corner ? first.run[first.end] : d.a;
  const endAt: Point = second.corner ? [r3(d.b[0] + d.dir[0] * j), r3(d.b[1] + d.dir[1] * j)] : d.b;
  if (first.corner && second.corner) {
    // Between two corners: a run of its own, as drawn from corner to corner
    const { doors: _d, id: _i, ...base } = d.owner;
    const run: FreeTextile = { ...base, id: nextId(v.textiles.map((x) => x.id), 'ft'), from: startAt, to: endAt };
    return { ...v, textiles: [...v.textiles.map(mine), run] };
  }
  // The run in line at b reaches back to the corner
  if (first.corner) return { ...v, textiles: v.textiles.map((t) => (t.id === second.run.id ? { ...t, [second.end]: startAt } : mine(t))) };
  // The run reaches on to the corner
  if (second.corner) return { ...v, textiles: v.textiles.map((t) => (t.id === d.owner.id ? withDoors({ ...(t as FreeTextile), [d.door.end]: endAt }, rest) : t)) };
  const o = second.run;
  // The other run's far end becomes the joined run's end on that side, with its door if it has one
  const far: TextileDoor['end'] = second.end === 'from' ? 'to' : 'from';
  const farEnd = o[far];
  // A door stored on the far run turned the other way keeps its side: face A of a reversed run is face B
  const flipped = dot(dirOf(o), dirOf(d.owner)) < 0;
  const carried = (o.doors ?? [])
    .filter((x) => x.end === far)
    .map((x): TextileDoor => {
      const moved = { ...x, end: d.door.end };
      if (!flipped) return moved;
      return x.turn ? { ...moved, turn: (x.turn === 1 ? -1 : 1) as 1 | -1 } : { ...moved, swing: (x.swing === -1 ? 1 : -1) as 1 | -1 };
    });
  const joined = withDoors({ ...d.owner, [d.door.end]: farEnd }, [...rest, ...carried]);
  return { ...v, textiles: v.textiles.filter((t) => t.id !== o.id).map((t) => (t.id === d.owner.id ? joined : t)) };
}

/** Byggeregel X21: the leaf swings to the other side. */
export function flipTextileDoor(v: Variant, door: string): Variant {
  const d = textileDoors(v).find((x) => x.id === door);
  if (!d) return v;
  return { ...v, textiles: v.textiles.map((t) => (t.id === d.owner.id ? withDoors(t, (t.doors ?? []).map((x) => (x === d.door ? { ...x, swing: (x.swing === -1 ? 1 : -1) as 1 | -1 } : x))) : t)) };
}

/** Byggeregel X21: the leaf hangs on the other jamb. */
export function flipTextileHinge(v: Variant, door: string): Variant {
  const d = textileDoors(v).find((x) => x.id === door);
  if (!d) return v;
  return { ...v, textiles: v.textiles.map((t) => (t.id === d.owner.id ? withDoors(t, (t.doors ?? []).map((x) => (x === d.door ? { ...x, hinge: (x.hinge === -1 ? 1 : -1) as 1 | -1 } : x))) : t)) };
}

function withDoors(t: FreeTextile, doors: TextileDoor[]): FreeTextile {
  const { doors: _d, ...rest } = t;
  return doors.length ? { ...rest, doors } : rest;
}

/** Is q in the opening of a door, within `within` m of its line? For the pen and the eraser. */
export function textileDoorAt(v: Pick<Variant, 'textiles' | 'walls' | 'objects'>, q: { x: number; y: number }, within = 0.2): DoorAt | undefined {
  return textileDoors(v).find((d) => {
    const rx = q.x - d.a[0];
    const ry = q.y - d.a[1];
    const along = rx * d.dir[0] + ry * d.dir[1];
    const across = Math.abs(rx * -d.dir[1] + ry * d.dir[0]);
    return along > 0 && along < openingWidth() && across <= within;
  });
}
