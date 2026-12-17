// Rooms (bakrom, lager, møterom): Byggeregler R1–R4 (Bjørn 11.12.2026, «messe-LEGO»). A room is read from where its
// walls and its door stand (areas.ts `rooms`): system walls, textile walls and stand walls round an area with a door or a
// curtain. Stored is only that the area is a room and its name, found again by its door and the side of it the room is
// on. The walls round it are walls like any other: colour, decor and height follow their plates and felts; the room
// steers only its grips and how it is moved, named and taken away. An area closed with no door is only walls.
import { updateDoorFace } from './textile/doorDecor';
import { areaKey, onRim, roomAreas, roomAt, roomById, rooms, type Area } from './areas';
import { insideOf } from './areaGrips';
import { eraseWalls } from './edit';
import { moduleKey, wallModules } from './grid';
import { nextId } from './ids';
import { area, outlineSide, rectOutline, type Rect } from './outline';
import type { Door, FreeTextile, Point, Room, Variant, Wall } from './types';
import { builtModules, doorAllowed } from './walls';
import { fitBreaks } from './replaceWalls';

/** Names offered for a room; the first is the one it has when none is chosen (Bjørn 11.12.2026: Bakrom for every
 *  profile, a bakrom and a lager are the same in practice). */
export const ROOM_LABELS = ['Bakrom', 'Lager', 'Møterom'] as const;
export const ROOM_LABEL = ROOM_LABELS[0];
export const roomName = (r: Pick<Room, 'label'>): string => r.label ?? ROOM_LABEL;

/** A room as its label shows it: its name and its floor. */
export type NamedArea = Pick<Room, 'label'> & Pick<Area, 'outline'>;

/** A room's name and floor, for its label. */
export const namedArea = (at: { room: Room; area: Area }): NamedArea => ({ label: at.room.label, outline: at.area.outline });

/** Size for the plan, the panel and the quote: the floor area, «5 m²», whatever the shape. */
export function roomSize(r: Pick<Area, 'outline'>): string {
  return `${Math.abs(area(r.outline)).toLocaleString('nb-NO', { maximumFractionDigits: 1 })} m²`;
}

/**
 * Byggeregel R3: the areas `after` closes round a door that `before` did not, made rooms: stored with their door, the
 * textile turned in set to none (X20; Bjørn 6.12.2026: a lager has no textile inside, it can be put back). Null when
 * there are none.
 */
export function closeRooms(before: Variant, after: Variant): { v: Variant; made: Room[]; areas: Area[] } | null {
  const had = new Set(roomAreas(before).map(areaKey));
  const taken = new Set(rooms(after).map((x) => areaKey(x.area)));
  const fresh = roomAreas(after).filter((a) => !had.has(areaKey(a)) && !taken.has(areaKey(a)));
  if (!fresh.length) return null;
  const ids = after.rooms.map((r) => r.id);
  const made = fresh.map((a): Room => {
    const id = nextId(ids, 'rom');
    ids.push(id);
    return { id, door: a.doors[0].id, side: a.doors[0].side };
  });
  // A Flex door of the room that has no swing of its own swings out of it
  const out = new Map(fresh.flatMap((a) => a.doors.filter((d) => d.profile === 'flex').map((d) => [d.id, (d.side === 1 ? -1 : 1) as 1 | -1] as const)));
  const doors = after.doors.map((d) => (d.swing || !out.has(d.id) ? d : { ...d, swing: out.get(d.id)! }));
  return { v: { ...noTextileInside(after, fresh), doors, rooms: [...after.rooms, ...made] }, made, areas: fresh };
}

/** The textile walls' and textile doors' faces toward the areas set to none (X20). */
function noTextileInside(v: Variant, inside: Area[]): Variant {
  const none = new Map<string, Set<'a' | 'b'>>();
  for (const a of inside) for (const r of a.runs) none.set(r.id, (none.get(r.id) ?? new Set()).add(r.face));
  const textiles = v.textiles.map((t) => {
    const faces = none.get(t.id);
    if (!faces) return t;
    const x = { ...(t as FreeTextile) };
    for (const f of faces) x[f] = { ...x[f], fill: 'none' };
    return x;
  });
  // A textile door's face toward the room (side A is left of the door's way)
  const inDoor = new Map<string, Set<'a' | 'b'>>();
  for (const a of inside) for (const d of a.doors) if (d.profile === 'textile') inDoor.set(d.id, (inDoor.get(d.id) ?? new Set()).add(d.side === 1 ? 'a' : 'b'));
  // Leaf and header alike (doorDecor.ts)
  let out: Variant = { ...v, textiles };
  for (const [id, faces] of inDoor) for (const f of faces) out = updateDoorFace(out, id, f, undefined, { fill: 'none' });
  return out;
}

/** The room's name; the default is kept as none. */
export function nameRoom(v: Variant, id: string, label: string): Variant {
  return { ...v, rooms: v.rooms.map((r) => (r.id === id ? { ...r, label: label === ROOM_LABEL ? undefined : label } : r)) };
}

/**
 * Byggeregel R4: the room taken away with the walls only it uses and its doors (Bjørn 11.12.2026). A wall it shares
 * with another room, a stand wall, and the part of a wall running on past its rim stay.
 */
export function removeRoom(v: Variant, id: string): Variant {
  const at = roomById(v, id);
  const rest = v.rooms.filter((r) => r.id !== id);
  if (!at) return { ...v, rooms: rest };
  const others = rooms(v).filter((x) => x.room.id !== id);
  const shared = (a: Point, b: Point) => others.some((o) => onRim(o, a, b));
  // Textile walls and textile doors
  const keptRuns = new Set(others.flatMap((x) => x.area.runs.map((r) => r.id)));
  const goneRuns = new Set(at.area.runs.map((r) => r.id).filter((r) => !keptRuns.has(r)));
  const keptDoors = new Set(others.flatMap((x) => x.area.doors.map((d) => d.id)));
  const goneDoors = new Set(at.area.doors.map((d) => d.id).filter((d) => !keptDoors.has(d)));
  const textileDoors = (v.textileDoors ?? []).filter((d) => !goneDoors.has(d.id));
  let out: Variant = {
    ...v,
    rooms: rest,
    textiles: v.textiles.filter((t) => !goneRuns.has(t.id)),
    doors: v.doors.filter((d) => !goneDoors.has(d.id)),
  };
  if (textileDoors.length) out.textileDoors = textileDoors;
  else delete out.textileDoors;
  // System walls: the modules on its rim no other room has (stand walls are never erased)
  const keys = builtModules(v).flatMap((m) => (onRim(at, m.a, m.b) && !shared(m.a, m.b) ? [m.key] : []));
  out = eraseWalls(out, keys);
  return fitBreaks(out);
}

/** Walls for the sides of the outline that have none yet (Byggeregel R1). */
function missingSides(v: Variant, outline: Point[]): Wall[] {
  const built = new Set(builtModules(v).map((m) => m.key));
  const ids = v.walls.map((w) => w.id);
  const out: Wall[] = [];
  outline.forEach((_, i) => {
    const [from, to] = outlineSide(outline, i);
    const side: Wall = { id: '', from, to };
    if (wallModules(side).every((m) => built.has(m.key))) return;
    const id = nextId([...ids, ...out.map((w) => w.id)], 'w');
    out.push({ id, from, to });
  });
  return out;
}

/**
 * A room of system walls on the rectangle: only the walls missing round it drawn (Bjørn 11.12.2026: stand walls and
 * walls already there are used), a door or curtain in the first module of side `door.side` swinging out of the room,
 * and the area made a room. Without a door only the walls (R1). Null when it does not close round the door.
 */
export function addRoom(v: Variant, rect: Rect, door?: { side: number; product: string }, id?: string, label?: string): Variant | null {
  const outline = rectOutline(rect);
  const walled = fitBreaks({ ...v, walls: [...v.walls, ...missingSides(v, outline)] });
  if (!door) return walled;
  const [a, b] = outlineSide(outline, door.side);
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const to: Point = [a[0] + ((b[0] - a[0]) / L) * Math.min(1, L), a[1] + ((b[1] - a[1]) / L) * Math.min(1, L)];
  if (!doorAllowed(walled, a, to) || walled.doors.some((d) => moduleKey(d.from, d.to) === moduleKey(a, to))) return null;
  const d: Door = {
    id: nextId(
      walled.doors.map((x) => x.id),
      'o',
    ),
    from: a,
    to,
    product: door.product,
  };
  const withDoor = fitBreaks({ ...walled, doors: [...walled.doors, d] });
  const found = roomAreas(withDoor).find((x) => x.doors.some((o) => o.id === d.id) && insideOf(x.outline, rect.x + rect.w / 2, rect.y + rect.d / 2));
  if (!found) return null;
  const side = found.doors.find((o) => o.id === d.id)!.side;
  const room: Room = {
    id:
      id ??
      nextId(
        v.rooms.map((r) => r.id),
        'rom',
      ),
    door: d.id,
    side,
    ...(label ? { label } : {}),
  };
  // The leaf swings out of the room
  const swung = withDoor.doors.map((x) => (x.id === d.id ? { ...x, swing: (side === 1 ? -1 : 1) as 1 | -1 } : x));
  return { ...withDoor, doors: swung, rooms: [...withDoor.rooms, room] };
}

/** Side numbers of a rectangular room. */
export const RECT_SIDE = { back: 0, right: 1, front: 2, left: 3 } as const;

/**
 * Bakrom shortcut: a 1 × 1 room in a free corner, door toward the stand's longest dimension, only the walls missing
 * drawn. The corner with the most stand wall wins (back corners win ties). Null when every corner is taken.
 */
export function addDefaultRoom(v: Variant, doorProduct: string): Variant | null {
  const { width: W, depth: D } = v.stand;
  if (W < 2 || D < 2) return null;
  const keys = new Set(builtModules(v).map((m) => m.key));
  const has = (a: Point, b: Point) => keys.has(wallModules({ id: '', from: a, to: b })[0].key);
  const { back, right, front, left } = RECT_SIDE;
  const corners = [
    { x: 0, y: 0, back: true, across: right, along: front },
    { x: W - 1, y: 0, back: true, across: left, along: front },
    { x: 0, y: D - 1, back: false, across: right, along: back },
    { x: W - 1, y: D - 1, back: false, across: left, along: back },
  ];
  const rect = (c: (typeof corners)[number]): Rect => ({ x: c.x, y: c.y, w: 1, d: 1 });
  const sides = (c: (typeof corners)[number]) => [0, 1, 2, 3].map((i) => outlineSide(rectOutline(rect(c)), i));
  const inner = (c: (typeof corners)[number]) => [c.across, c.along].map((i) => outlineSide(rectOutline(rect(c)), i));
  const score = (c: (typeof corners)[number]) => sides(c).filter(([a, b]) => has(a, b)).length * 2 + (c.back ? 1 : 0);
  const free = corners.filter((c) => !inner(c).some(([a, b]) => has(a, b)) && !roomAt(v, c.x + 0.5, c.y + 0.5)).sort((a, b) => score(b) - score(a));
  for (const c of free) {
    const next = addRoom(v, rect(c), { side: W >= D ? c.across : c.along, product: doorProduct });
    if (next) return next;
  }
  return null;
}
