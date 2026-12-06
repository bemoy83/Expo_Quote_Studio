// Byggeregel X21: a door in a free-standing textile wall (Bjørn 6.12.2026). The wall is split at the door into two runs:
// each is an ordinary textile wall whose end at the door is a jamb, and the door between them is a leaf and a header,
// all 43TX. The door is stored on the run whose end is one jamb (Textile.doors); the other jamb is read from where the
// next run in line begins, as every coupling is read from where the parts stand.
import { RECIPES, doorOpening } from '../../foga/recipes';
import { DOOR_AIM_MIN } from '../doorAim';
import { nextId } from '../ids';
import type { FreeTextile, Point, TextileDoor, Variant } from '../types';
import type { Rules } from '../../rules/rules';
import { fullTextileHeight } from './inFrame';
import { tooShort, type TextileStep } from './limits';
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

/** A textile door as it stands: the run it is stored on and which end, the opening from that end (`a`) to the other
 *  jamb (`b`), the way out of the opening (`dir`, a → b), and the run whose end is the other jamb. */
export interface DoorAt {
  id: string;
  owner: FreeTextile;
  door: TextileDoor;
  a: Point;
  b: Point;
  dir: Point;
  /** The run that begins at `b`, in line: the other jamb. None: the door has only one jamb and is not built. */
  other?: FreeTextile;
}

/** A door's id in the selection and the calc: its run and end. */
export const doorId = (owner: string, end: TextileDoor['end']) => `${owner}:${end}`;

/** Byggeregel X21: every textile door in the variant, on runs standing on foot plates. */
export function textileDoors(v: Pick<Variant, 'textiles' | 'walls' | 'objects'>): DoorAt[] {
  const runs = freeTextiles(v);
  return runs.flatMap((t) =>
    (t.doors ?? []).map((door) => {
      const d = dirOf(t);
      const out: Point = door.end === 'to' ? d : [-d[0], -d[1]];
      const a = door.end === 'to' ? t.to : t.from;
      const w = openingWidth();
      const b: Point = [r3(a[0] + out[0] * w), r3(a[1] + out[1] * w)];
      // The other jamb: a run in line that has an end at b and leaves away from the opening
      const other = runs.find((o) => {
        if (o.id === t.id) return false;
        const od = dirOf(o);
        if (Math.abs(od[0] * out[1] - od[1] * out[0]) > EPS) return false;
        if (near(o.from, b)) return od[0] * out[0] + od[1] * out[1] > 0;
        if (near(o.to, b)) return od[0] * out[0] + od[1] * out[1] < 0;
        return false;
      });
      return { id: doorId(t.id, door.end), owner: t, door, a, b, dir: out, ...(other ? { other } : {}) };
    }),
  );
}

/** The run ends that are a jamb of a built door, by run: they stand where they are drawn, as at a corner post. */
export function doorEnds(v: Pick<Variant, 'textiles' | 'walls' | 'objects'>): Map<string, { from: boolean; to: boolean }> {
  const out = new Map<string, { from: boolean; to: boolean }>();
  const mark = (t: FreeTextile, p: Point) => {
    const e = out.get(t.id) ?? { from: false, to: false };
    if (near(t.from, p)) e.from = true;
    if (near(t.to, p)) e.to = true;
    out.set(t.id, e);
  };
  for (const d of textileDoors(v)) {
    if (!d.other) continue;
    mark(d.owner, d.a);
    mark(d.other, d.b);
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
 * header has room over the leaf. `aim`: the pointer dragged out from the press, as with a Flex door (D-regler,
 * doorAim): the leaf swings to its side and hangs on the jamb of its half of the opening; under DOOR_AIM_MIN from the
 * line, or none, the defaults (face A, the first jamb). `a`, `b`: the opening, for the pen.
 */
export function placeTextileDoor(
  v: Variant,
  rules: Rules,
  id: string,
  q: Point,
  step: TextileStep = 'metre',
  aim?: Point | null,
): { v: Variant; door: string; a: Point; b: Point } | { error: string } {
  const t = freeTextiles(v).find((x) => x.id === id);
  if (!t) return { error: 'Døren settes i en frittstående tekstilvegg' };
  const H = t.height ?? fullTextileHeight(rules);
  if (H < RECIPES.textileDoor.standardTop / 1000 - EPS) return { error: `En tekstildør trenger en vegg på minst ${String(RECIPES.textileDoor.standardTop / 1000).replace('.', ',')} m` };
  const L = length(t);
  const w = openingWidth();
  const min = rules.textile.minLength;
  if (L < w + 2 * min - EPS) return { error: `Tekstilveggen er for kort til en dør · ${tooShort(rules).toLowerCase()} på hver side` };
  const d = dirOf(t);
  const along = (q[0] - t.from[0]) * d[0] + (q[1] - t.from[1]) * d[1];
  const s = stepOf(step);
  const start = Math.max(min, Math.min(L - w - min, Math.round((along - w / 2) / s) * s));
  const at = (x: number): Point => [r3(t.from[0] + d[0] * x), r3(t.from[1] + d[1] * x)];
  const turn = aimOf(t, start, w, aim);
  const nid = nextId(v.textiles.map((x) => x.id), 'ft');
  const keep = (t.doors ?? []).filter((x) => x.end === 'from');
  const moved = (t.doors ?? []).filter((x) => x.end === 'to');
  const before: FreeTextile = { ...t, to: at(start), doors: [...keep, { end: 'to', ...turn }] };
  const after: FreeTextile = { ...t, id: nid, from: at(start + w), ...(moved.length ? { doors: moved } : {}) };
  if (!after.doors) delete after.doors;
  const i = v.textiles.findIndex((x) => x.id === id);
  const textiles = [...v.textiles.slice(0, i), before, after, ...v.textiles.slice(i + 1)];
  return { v: { ...v, textiles }, door: doorId(id, 'to'), a: at(start), b: at(start + w) };
}

/** Swing and hinge from the pointer dragged out of the opening (start..start + w along t); defaults not stored but
 *  swing, as before. */
function aimOf(t: FreeTextile, start: number, w: number, aim: Point | null | undefined): Pick<TextileDoor, 'swing' | 'hinge'> {
  if (!aim) return { swing: 1 };
  const d = dirOf(t);
  const along = (aim[0] - t.from[0]) * d[0] + (aim[1] - t.from[1]) * d[1] - start;
  const across = (aim[0] - t.from[0]) * -d[1] + (aim[1] - t.from[1]) * d[0];
  if (Math.abs(across) < DOOR_AIM_MIN) return { swing: 1 };
  return { swing: across < 0 ? -1 : 1, ...(along > w / 2 ? { hinge: -1 } : {}) };
}

/** Inside the area a textile door's leaf can swing in: along the opening a–b and `reach` m to each side. */
export function inTextileDoorArea(a: Point, b: Point, q: { x: number; y: number }, reach: number): boolean {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const d: Point = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  const along = (q.x - a[0]) * d[0] + (q.y - a[1]) * d[1];
  const across = (q.x - a[0]) * -d[1] + (q.y - a[1]) * d[0];
  return along >= -EPS && along <= L + EPS && Math.abs(across) <= reach;
}

/** Byggeregel X21: take door `door` away. The opening fills with textile again: the two runs become one, as drawn. */
export function removeTextileDoor(v: Variant, door: string): Variant {
  const d = textileDoors(v).find((x) => x.id === door);
  if (!d) return v;
  const rest = (d.owner.doors ?? []).filter((x) => x !== d.door);
  if (!d.other) {
    return { ...v, textiles: v.textiles.map((t) => (t.id === d.owner.id ? withDoors(t, rest) : t)) };
  }
  const o = d.other;
  // The other run's far end becomes the joined run's end on that side, with its door if it has one
  const far: TextileDoor['end'] = near(o.from, d.b) ? 'to' : 'from';
  const farDoors = (o.doors ?? []).filter((x) => x.end === far).map((x) => ({ ...x, end: d.door.end }) as TextileDoor);
  const farEnd = far === 'to' ? o.to : o.from;
  // A door stored on the far run turned the other way keeps its side: face A of a reversed run is face B
  const flipped = (dirOf(o)[0] * dirOf(d.owner)[0] + dirOf(o)[1] * dirOf(d.owner)[1]) < 0;
  const carried = farDoors.map((x) => (flipped ? { ...x, swing: (x.swing === -1 ? 1 : -1) as 1 | -1 } : x));
  const joined = withDoors({ ...d.owner, ...(d.door.end === 'to' ? { to: farEnd } : { from: farEnd }) }, [...rest, ...carried]);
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
