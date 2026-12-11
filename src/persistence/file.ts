// Sketch file: JSON `{ format: 'standskisse', versjon, prosjekt, varianter, egneMotiver }`.
// Only the current version opens; older ones are refused with an explanation (version 8: Flex doors stored where they
// stand, Variant.doors, Bjørn 6.12.2026: no code for older sketches; version 9: a wall's height stored as its top,
// Wall.top and Room.tops, 7.12.2026; version 10: textile doors stored as sections of their own, Variant.textileDoors,
// 8.12.2026, read from version 9 by `textileDoorsOf`; version 11: rooms read from their walls and door, Byggeregel R1,
// Bjørn 11.12.2026, read from version 10 by `roomsOf`).
import type { Discount, Motif, Point, Project, Textile, TextileDoor, Variant, Wall } from '../domain/types';
import { isPerimeterWall, defaultSwing } from '../domain/walls';
import { openingsOf, withOpenings } from '../domain/doorList';
import { runs, wallModules, pointAlong, moduleStart, moduleEnd, wallDirection, wallLength } from '../domain/grid';
import { nextId } from '../domain/ids';
import { replaceWalls } from '../domain/replaceWalls';
import { carryDecor } from '../domain/plateDecor';
import { roomAreas } from '../domain/areas';
import { area } from '../domain/outline';
import { insideOf } from '../domain/areaGrips';
import { createProject, createVariant } from '../domain/variant';
import { doorModule, doorOut } from '../domain/textile/posts';
import { facesFrom } from '../domain/textile/door';
import { pointOut } from '../domain/geom';

export const FORMAT = 'standskisse';
export const VERSION = 11;

export interface SketchFile {
  format: typeof FORMAT;
  versjon: typeof VERSION;
  prosjekt: Project;
  varianter: Variant[];
  egneMotiver: Motif[];
}

export interface Sketch {
  project: Project;
  variants: Variant[];
  motifs: Motif[];
}

/** Stand a new sketch starts with: the classic 4 × 3 m corner stand, open to the right, with its standard walls and
 *  nothing else (Bjørn 2.11.2026). */
export const NEW_STAND = { width: 4, depth: 3, type: 'corner', cornerSide: 'right' } as const;

/** A new, empty sketch ("Ny"): blank customer fields, one variant, no own motifs. */
export function newSketch(): Sketch {
  return { project: createProject(), variants: [createVariant('A', { ...NEW_STAND })], motifs: [] };
}

export type ParseResult = { ok: true; sketch: Sketch } | { ok: false; error: string };

export function serialize(s: Sketch): string {
  const file: SketchFile = { format: FORMAT, versjon: VERSION, prosjekt: s.project, varianter: s.variants, egneMotiver: s.motifs };
  return JSON.stringify(file, null, 2);
}

export function parse(text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'Filen er ikke gyldig JSON.' };
  }
  if (!isObject(data) || data.format !== FORMAT) return { ok: false, error: 'Filen er ikke en standskisse.' };
  const v = data.versjon;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) return { ok: false, error: 'Filen mangler gyldig versjon.' };
  if (v > VERSION) {
    return { ok: false, error: `Filen er laget i en nyere versjon (${v}) enn denne appen støtter (${VERSION}). Oppdater appen.` };
  }
  if (v < VERSION - 2) return { ok: false, error: `Filen er laget i en eldre versjon (${v}) som appen ikke lenger åpner.` };
  const project = data.prosjekt;
  const variants = data.varianter;
  const motifs = data.egneMotiver ?? [];
  if (!isObject(project) || !Array.isArray(project.fields)) return { ok: false, error: 'Prosjektinfo mangler i filen.' };
  if (!Array.isArray(variants) || variants.length === 0 || variants.length > 4 || !variants.every(isVariant)) {
    return { ok: false, error: 'Filen har ingen gyldige varianter.' };
  }
  if (!Array.isArray(motifs)) return { ok: false, error: 'Egne motiver er ugyldige.' };
  // Drawn takdrager and shelves are left out when there are none
  const vs = (variants as Variant[]).map((x) => ({
    ...(v < 10 ? roomsOf(textileDoorsOf(x as unknown as V9) as unknown as V10) : v < VERSION ? roomsOf(x as unknown as V10) : x),
    innerBeams: Array.isArray(x.innerBeams) ? x.innerBeams : undefined,
    shelves: Array.isArray(x.shelves) ? x.shelves : undefined,
    discount: validDiscount(x.discount),
  }));
  return { ok: true, sketch: { project: project as unknown as Project, variants: vs, motifs: motifs as Motif[] } };
}

/** A textile door as version 9 stored it: on the end of the run that is one jamb, in line or turned off a corner. */
interface V9Door {
  end: 'from' | 'to';
  swing?: 1 | -1;
  hinge?: 1 | -1;
  turn?: 1 | -1;
}
type V9 = Omit<V10, 'textiles' | 'textileDoors'> & { textiles: (Textile & { doors?: V9Door[] })[]; freeDoors?: TextileDoor[] };

/** A version 9 variant with its textile doors as sections of their own (Byggeregel X21, Bjørn 8.12.2026): from the run's
 *  end one door module out along the door's line, its side and hinge counted along that way, the run's faces on it. */
export function textileDoorsOf(x: V9): V10 {
  const doors: TextileDoor[] = [];
  // A room of textile walls is found by its door's id (X22): the old ids were the run and end, or the free door's
  const ids = new Map<string, string>();
  const textiles = x.textiles.map((t) => {
    const { doors: own, ...run } = t;
    for (const d of own ?? []) {
      const o = doorOut(t, d);
      const from: Point = t[d.end];
      // Stored on the run's start in line, its side was counted along the run, against the door's way
      const side = ((d.swing ?? 1) * (d.turn || d.end === 'to' ? 1 : -1)) as 1 | -1;
      ids.set(`${t.id}:${d.end}`, `td${doors.length + 1}`);
      doors.push({ id: `td${doors.length + 1}`, from, to: pointOut(from, o, doorModule()), swing: side, ...(d.hinge === -1 ? { hinge: -1 } : {}), ...facesFrom(t, d.end, o) });
    }
    return run;
  });
  for (const f of x.freeDoors ?? []) {
    ids.set(f.id, `td${doors.length + 1}`);
    doors.push({ ...f, id: `td${doors.length + 1}` });
  }
  const { freeDoors: _f, ...rest } = x;
  const rooms = x.textileRooms?.map((r) => ({ ...r, door: ids.get(r.door) ?? r.door }));
  return { ...rest, textiles, ...(doors.length ? { textileDoors: doors } : {}), ...(rooms ? { textileRooms: rooms } : {}) } as V10;
}

/** A room as version 10 stored it: an outline that wrote its sides into the walls (`Wall.room`), with its colour, the
 *  modules erased from it and the heights of its sides; and a room of textile walls, found by its door. */
interface V10Room {
  id: string;
  outline: Point[];
  label?: string;
  plate?: string;
  gaps?: { side: number; module: number }[];
  tops?: { side: number; top: number }[];
}
type V10Wall = Wall & { room?: { id: string; side: number } };
type V10 = Omit<Variant, 'rooms' | 'walls'> & {
  rooms: V10Room[];
  walls: V10Wall[];
  textileRooms?: { id: string; door: string; side: 1 | -1; label?: string }[];
};

/**
 * A version 10 variant with its rooms read from their walls (Byggeregel R1, Bjørn 11.12.2026): a room's own modules
 * (not one another wall built, not one erased) become ordinary walls with its colour and the heights of its sides, its
 * doors, decor, frames and foils staying where they stand, the faces that had no side of their own keeping the one they
 * had (out of the room). A room with a door is a room again, by its name; without one it is only walls. A room of
 * textile walls keeps its door and name; one called nothing was a Lager and is now a Bakrom (both the same in practice).
 */
export function roomsOf(x: V10): Variant {
  const old = x as unknown as Variant;
  const own = (w: V10Wall) => !!w.room;
  // A room side's faces without a side of their own looked out of the room (−1 on every side), its doors swung out of
  // it, or into the stand on its edge
  const out = (w: V10Wall): 1 | -1 => (isPerimeterWall(x.stand, w) ? 1 : -1);
  const doorsFixed = withOpenings(old, openingsOf(old).map((o) => {
    const w = x.walls.find((y) => y.id === o.wallId);
    return o.swing || !w ? o : { ...o, swing: w.room ? out(w) : defaultSwing(x.stand, w) };
  }));
  const sided = <T extends { wallId: string; side?: 1 | -1 }>(list: T[]): T[] =>
    list.map((f) => {
      const w = x.walls.find((y) => y.id === f.wallId);
      return f.side || !w?.room ? f : { ...f, side: -1 as const };
    });
  const textiles = x.textiles.map((t) => {
    if (!('wallId' in t) || typeof t.wallId !== 'string') return t;
    const w = x.walls.find((y) => y.id === (t as { wallId: string }).wallId);
    return 'side' in t && t.side ? t : w?.room ? { ...t, side: -1 as const } : t;
  });
  const before: Variant = { ...doorsFixed, foils: sided(x.foils), ...(x.shelves ? { shelves: sided(x.shelves) } : {}), textiles: textiles as Variant['textiles'] };
  // The modules each room side builds: not one an earlier wall has, not one erased
  const taken = new Set(x.walls.filter((w) => !own(w)).flatMap((w) => wallModules(w).map((m) => m.key)));
  const ids = x.walls.filter((w) => !own(w)).map((w) => w.id);
  const parts: Wall[] = [];
  for (const w of x.walls.filter(own)) {
    const r = x.rooms.find((o) => o.id === w.room!.id);
    const gaps = new Set((r?.gaps ?? []).filter((g) => g.side === w.room!.side).map((g) => g.module));
    const top = r?.tops?.find((t) => t.side === w.room!.side)?.top;
    const mods = wallModules(w);
    const built = mods.map((m, i) => !gaps.has(i) && !taken.has(m.key));
    mods.forEach((m, i) => built[i] && taken.add(m.key));
    for (const [i, e] of runs(mods.length, (t) => built[t])) {
      const id = nextId([...ids, ...parts.map((p) => p.id)], 'w');
      parts.push({ id, from: pointAlong(w, moduleStart(w, i)), to: pointAlong(w, moduleEnd(w, e - 1)), ...(r?.plate ? { plate: r.plate } : {}), ...(top ? { top } : {}) });
    }
  }
  const plain = x.walls.filter((w) => !own(w)).map(({ room: _r, ...w }) => w as Wall);
  const walled = { ...replaceWalls(before, [...plain, ...parts]), rooms: [] } as Variant;
  const { textileRooms: _t, ...rest } = carryDecor(before, walled) as Variant & { textileRooms?: unknown };
  const next = rest as Variant;
  // Rooms with a door: found again where they stood
  const found = roomAreas(next);
  const flex = x.rooms.flatMap((r) => {
    const [cx, cy] = inner(r.outline);
    const a = found.find((o) => insideOf(o.outline, cx, cy) && Math.abs(Math.abs(area(o.outline)) - Math.abs(area(r.outline))) < 1e-6);
    return a ? [{ id: r.id, door: a.doors[0].id, side: a.doors[0].side, ...(r.label ? { label: r.label } : {}) }] : [];
  });
  return { ...next, rooms: [...flex, ...(x.textileRooms ?? [])] };
}

/** A point inside the outline: the middle of its first 250 cell along its first side. */
function inner(o: Point[]): Point {
  const [a, b] = [o[0], o[1]];
  const d = wallDirection({ id: '', from: a, to: b });
  const l = Math.min(0.125, wallLength({ id: '', from: a, to: b }) / 2);
  // The room lies on the left normal (−dy, dx) of every side of its outline
  return [a[0] + d[0] * l - d[1] * 0.125, a[1] + d[1] * l + d[0] * 0.125];
}

/** A discount that can be read, or none (pricing/discount.ts). */
function validDiscount(d: unknown): Discount | undefined {
  if (!isObject(d) || (d.kind !== 'pct' && d.kind !== 'kr') || typeof d.value !== 'number' || !Number.isFinite(d.value) || d.value <= 0) return undefined;
  return { kind: d.kind, value: d.value };
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

function isVariant(x: unknown): boolean {
  if (!isObject(x) || !isObject(x.stand) || !isObject(x.floor)) return false;
  const { width, depth } = x.stand;
  const arrays = ['walls', 'rooms', 'doors', 'objects', 'textiles', 'foils', 'counted', 'loose'];
  return (
    typeof x.name === 'string' &&
    typeof width === 'number' &&
    typeof depth === 'number' &&
    width > 0 &&
    depth > 0 &&
    Array.isArray(x.floor.tiles) &&
    arrays.every((k) => Array.isArray(x[k]))
  );
}
