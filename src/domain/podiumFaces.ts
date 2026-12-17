// The sides of a counter of Disker og podier and what they are (Byggeregler K16, K17, trinn 2): every part of the outline, from
// node to node, belongs to the section behind it, is split in light openings by the section's shelves (K19), and each
// is a plate unless that section's side says otherwise. The choice
// is kept on the section (`CounterSection.sides`), so it follows the part when the counter is moved, turned, stretched
// by a grip, built on, fused or parted; a side that becomes inner loses it (`prunedSides`). Pure, mm in the counter's
// frame.
import { covered, GRID, lineOf, withSections, type Axis } from './podiumSections';
import type { CounterLight, CounterSection, SectionSide, SectionSideKey, Variant } from './types';
import { EPS } from './geom';

/** The key of a section's side facing `out` across `axis`. */
export const sideKey = (axis: Axis, out: -1 | 1): SectionSideKey => `${axis}${out < 0 ? '-' : '+'}`;

/** One part of a counter's outline (K16): across `axis` at the node line `at`, facing `out`, from node `a` to node `b`
 *  along, in front of `section` (its index). One plate in the build. */
export interface PodiumPart {
  axis: Axis;
  out: -1 | 1;
  at: number;
  a: number;
  b: number;
  section: number;
}

/** A part's key, the same in every build of the same shape. */
export const partKey = (p: Pick<PodiumPart, 'axis' | 'out' | 'at' | 'a' | 'b'>) => `${p.axis}${p.out}:${p.at}:${p.a}:${p.b}`;

/** Every part of the outline: each section's sides split at the nodes on them, where nothing stands outside. */
export function podiumParts(sections: readonly CounterSection[]): PodiumPart[] {
  const out: PodiumPart[] = [];
  sections.forEach((s, section) => {
    for (const axis of ['x', 'z'] as const)
      for (const dir of [-1, 1] as const) {
        const at = dir < 0 ? s[axis][0] : s[axis][1];
        const run = axis === 'x' ? s.z : s.x;
        const other = axis === 'x' ? 'z' : 'x';
        // Nodes on the line inside the run: the corners of every section that touch it
        const cuts = new Set([run[0], run[1]]);
        for (const t of sections)
          if (Math.abs(t[axis][0] - at) < EPS || Math.abs(t[axis][1] - at) < EPS)
            for (const c of t[other]) if (c > run[0] + EPS && c < run[1] - EPS) cuts.add(c);
        const ts = [...cuts].sort((p, q) => p - q);
        for (let i = 1; i < ts.length; i++) {
          const mid = (ts[i - 1] + ts[i]) / 2;
          const past = at + dir;
          if (covered(sections, axis === 'x' ? past : mid, axis === 'x' ? mid : past)) continue;
          out.push({ axis, out: dir, at, a: ts[i - 1], b: ts[i], section });
        }
      }
  });
  return out;
}

type Line = Pick<PodiumPart, 'axis' | 'out' | 'at' | 'a' | 'b'>;
/** Whether a part lies on a straight side of the outline (podiumSides). */
export const onSide = (side: Line) => (p: PodiumPart) =>
  p.axis === side.axis && p.out === side.out && Math.abs(p.at - side.at) < EPS && p.a > side.a - EPS && p.b < side.b + EPS;

/** The parts on a straight side of the outline, in order along it. */
export const partsOn = (sections: readonly CounterSection[], side: Line): PodiumPart[] =>
  podiumParts(sections)
    .filter(onSide(side))
    .sort((p, q) => p.a - q.a);

/** What a part's light opening `i` (from the floor) is as stored: a plate (null), open or a sliding door. */
export const lightOf = (sections: readonly CounterSection[], p: PodiumPart, i = 0): CounterLight | null =>
  sections[p.section]?.sides?.[sideKey(p.axis, p.out)]?.lights?.[i] ?? null;

/** How many light openings a part has: one over each shelf of its section and one under the lowest (K16, K19). */
const lightCount = (sections: readonly CounterSection[], p: PodiumPart) => (sections[p.section]?.shelves?.length ?? 0) + 1;

/** What each light opening of a part is as built, from the floor: no sliding door on a part of 250 (K17). */
export const lightsOf = (sections: readonly CounterSection[], p: PodiumPart): (CounterLight | null)[] =>
  Array.from({ length: lightCount(sections, p) }, (_, i) => {
    const k = lightOf(sections, p, i);
    return k === 'door' && !takesDoor(p) ? null : k;
  });

/** A side with item `i` of a list set (null: as by default again); empty when it holds nothing. */
export function withAt<K extends 'lights' | 'ral' | 'print'>(
  side: SectionSide | undefined,
  k: K,
  i: number,
  value: NonNullable<SectionSide[K]>[number],
): SectionSide | undefined {
  const list: (typeof value)[] = [...((side?.[k] ?? []) as (typeof value)[])];
  while (list.length <= i) list.push(null);
  list[i] = value;
  while (list.length && list[list.length - 1] === null) list.pop();
  return withSideField(side, k, list as SectionSide[K]);
}

/** A side with one field set, or taken off when `value` is left out or an empty list; none when nothing is left. */
export function withSideField<K extends keyof SectionSide>(side: SectionSide | undefined, k: K, value: SectionSide[K] | undefined): SectionSide | undefined {
  const { [k]: _, ...rest } = side ?? {};
  const next: SectionSide = value === undefined || (Array.isArray(value) && !value.length) ? rest : { ...rest, [k]: value };
  return Object.keys(next).length ? next : undefined;
}

/** A section with one side replaced; no `sides` when none is left. */
export function withSide(s: CounterSection, key: SectionSideKey, side: SectionSide | undefined): CounterSection {
  const sides = { ...s.sides };
  if (side) sides[key] = side;
  else delete sides[key];
  const { sides: _, ...rest } = s;
  return Object.keys(sides).length ? { ...rest, sides } : rest;
}

/** The sections with the light opening `i` of each of `parts` set to `kind` (null: plate), or every light opening of
 *  them when `i` is left out. Parts in front of the same section's side share it. */
export function setLight(sections: readonly CounterSection[], parts: readonly PodiumPart[], kind: CounterLight | null, i?: number): CounterSection[] {
  const out = [...sections];
  for (const p of parts) {
    const s = out[p.section];
    if (!s) continue;
    const key = sideKey(p.axis, p.out);
    let side = s.sides?.[key];
    for (const at of i === undefined ? Array.from({ length: lightCount(out, p) }, (_, k) => k) : [i]) side = withAt(side, 'lights', at, kind);
    out[p.section] = withSide(s, key, side);
  }
  return out;
}

/** The colour of its own of each light opening of a part, from the floor (K6): null, the counter's colour. */
export const ralsOf = (sections: readonly CounterSection[], p: PodiumPart): (string | null)[] =>
  Array.from({ length: lightCount(sections, p) }, (_, i) => sections[p.section]?.sides?.[sideKey(p.axis, p.out)]?.ral?.[i] ?? null);

/** The sections with light opening `i` of each of `parts` in `ral` (null: the counter's colour), or every light opening
 *  of them when `i` is left out (K6). Parts in front of the same section's side share it. */
export function setPlateRal(sections: readonly CounterSection[], parts: readonly PodiumPart[], ral: string | null, i?: number): CounterSection[] {
  const out = [...sections];
  for (const p of parts) {
    const s = out[p.section];
    if (!s) continue;
    const key = sideKey(p.axis, p.out);
    let side = s.sides?.[key];
    for (const at of i === undefined ? Array.from({ length: lightCount(out, p) }, (_, k) => k) : [i]) side = withAt(side, 'ral', at, ral);
    out[p.section] = withSide(s, key, side);
  }
  return out;
}

/** The parts' end nodes in the counter's frame (x, z). */
const partLine = (p: PodiumPart) => lineOf(p.axis, p.at, p.a, p.b);

type Stretch = [[number, number], [number, number]];
/** What the build reads of the sides (K6, K16, K17): the parts open in every light opening (`open`, drawn as a hairline
 *  in the plan), and the other parts with an open light opening, a sliding door or a colour of their own, with what
 *  each light opening is and its colour. */
export function podiumLights(sections: readonly CounterSection[]): {
  open: Stretch[];
  lights: { a: [number, number]; b: [number, number]; kinds: (CounterLight | null)[]; rals?: (string | null)[] }[];
} {
  const open: Stretch[] = [];
  const lights: { a: [number, number]; b: [number, number]; kinds: (CounterLight | null)[]; rals?: (string | null)[] }[] = [];
  if (!sections.some((s) => s.sides)) return { open, lights };
  for (const p of podiumParts(sections)) {
    const kinds = lightsOf(sections, p);
    const rals = ralsOf(sections, p);
    const [a, b] = partLine(p);
    const coloured = rals.some((r, i) => r && kinds[i] !== 'open');
    if (kinds.every((k) => k === 'open')) open.push([a, b]);
    else if (kinds.some((k) => k) || coloured) lights.push({ a, b, kinds, ...(coloured && { rals }) });
  }
  return { open, lights };
}

/** A sliding door takes a part longer than GRID (K17: not on a part of 250). */
export const takesDoor = (p: Pick<PodiumPart, 'a' | 'b'>) => p.b - p.a > GRID + EPS;
/** Why a part takes no sliding door, or null. */
export const NO_DOOR = 'Skyvedør går ikke på en del på 250';

/** The sections without the choices of sides that are no longer outside anywhere (K16: a part that becomes inner loses
 *  its choice). */
export function prunedSides(sections: readonly CounterSection[]): CounterSection[] {
  if (!sections.some((s) => s.sides)) return [...sections];
  const outer = new Set(podiumParts(sections).map((p) => `${p.section}:${sideKey(p.axis, p.out)}`));
  return sections.map((s, i) => {
    if (!s.sides) return s;
    let t = s;
    for (const key of Object.keys(s.sides) as SectionSideKey[]) if (!outer.has(`${i}:${key}`)) t = withSide(t, key, undefined);
    return t;
  });
}

const DIRS: Record<SectionSideKey, [number, number]> = { 'x-': [-1, 0], 'x+': [1, 0], 'z-': [0, -1], 'z+': [0, 1] };
/** A direction turned `rot` degrees, as counterShape's turn (no import: counterShape reads this file). */
const turn = (p: [number, number], rot: number): [number, number] => {
  const t = (rot * Math.PI) / 180;
  const c = Math.round(Math.cos(t));
  const s = Math.round(Math.sin(t));
  return [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
};
const keyOf = ([x, z]: [number, number]): SectionSideKey => (x < 0 ? 'x-' : x > 0 ? 'x+' : z < 0 ? 'z-' : 'z+');

/** A section's sides turned by `rot` degrees (into a frame turned −rot from its own: inFrame). */
export function turnedSides(sides: CounterSection['sides'], rot: number): CounterSection['sides'] {
  if (!sides || !(((rot % 360) + 360) % 360)) return sides;
  const out: Partial<Record<SectionSideKey, SectionSide>> = {};
  for (const [k, v] of Object.entries(sides) as [SectionSideKey, SectionSide][]) out[keyOf(turn(DIRS[k], rot))] = v;
  return out;
}

/** t, cut or stretched from s, without the sides that moved to a new line (a new part is a plate, K16), except `keep`
 *  (the side a grip moved). A side only made shorter or longer keeps its choice. */
export function keptSides(s: CounterSection, t: CounterSection, keep?: SectionSideKey): CounterSection {
  if (!t.sides) return t;
  let out = t;
  for (const key of Object.keys(t.sides) as SectionSideKey[]) {
    if (key === keep) continue;
    const axis = key[0] as Axis;
    const i = key[1] === '-' ? 0 : 1;
    if (Math.abs(s[axis][i] - t[axis][i]) > EPS) out = withSide(out, key, undefined);
  }
  return out;
}

/** What a counter has beside plates, for its line in the quote (K16, K17, K19): «2 åpne sider · 1 skyvedør · 3 hyller», a side
 *  of the outline counted once however many of its parts or light openings are open, a sliding door per light opening,
 *  and the shelves. */
export function podiumHas(sections: readonly CounterSection[]): string[] {
  const live = podiumParts(sections);
  const sides = new Set(live.filter((p) => lightsOf(sections, p).includes('open')).map((p) => `${p.axis}${p.out}:${p.at}:${runOf(sections, p)}`));
  const doors = live.reduce((n, p) => n + lightsOf(sections, p).filter((k) => k === 'door').length, 0);
  const shelves = sections.reduce((n, s) => n + (s.shelves?.length ?? 0), 0);
  const some = (n: number, one: string, many: string) => (n ? [`${n} ${n === 1 ? one : many}`] : []);
  return [...some(sides.size, 'åpen side', 'åpne sider'), ...some(doors, 'skyvedør', 'skyvedører'), ...some(shelves, 'hylle', 'hyller')];
}

/** Which straight side of the outline a part lies on: where its run of outer parts in line starts. */
function runOf(sections: readonly CounterSection[], p: PodiumPart): number {
  const line = podiumParts(sections).filter((q) => q.axis === p.axis && q.out === p.out && Math.abs(q.at - p.at) < EPS);
  let a = p.a;
  for (let again = true; again;) {
    again = false;
    for (const q of line)
      if (Math.abs(q.b - a) < EPS) {
        a = q.a;
        again = true;
      }
  }
  return a;
}

/** The sketch with the parts `keys` (partKey) of counter `id` set to `kind` (null: plate) in light opening `light` (from
 *  the floor), or in all of them (K16); a door only where the part takes one (K17). */
export function setPodiumLight(v: Variant, id: string, keys: readonly string[], kind: CounterLight | null, light?: number): Variant {
  const want = new Set(keys);
  return withSections(v, id, (ss) =>
    setLight(
      ss,
      podiumParts(ss).filter((p) => want.has(partKey(p)) && (kind !== 'door' || takesDoor(p))),
      kind,
      light,
    ),
  );
}
