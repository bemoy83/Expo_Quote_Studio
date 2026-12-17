// Version 10 to 11 (11.12.2026): rooms read from their walls and door (Byggeregel R1); a room no longer owns walls.
import type { Point, Variant, Wall } from '../../domain/types';
import { isPerimeterWall, defaultSwing } from '../../domain/walls';
import { openingsOf, withOpenings } from '../../domain/doorList';
import { runs, wallModules, pointAlong, moduleStart, moduleEnd, wallDirection, wallLength } from '../../domain/grid';
import { nextId } from '../../domain/ids';
import { replaceWalls } from '../../domain/replaceWalls';
import { carryDecor } from '../../domain/plateDecor';
import { roomAreas } from '../../domain/areas';
import { area } from '../../domain/outline';
import { insideOf } from '../../domain/areaGrips';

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
export type V10 = Omit<Variant, 'rooms' | 'walls'> & {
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
  const doorsFixed = withOpenings(
    old,
    openingsOf(old).map((o) => {
      const w = x.walls.find((y) => y.id === o.wallId);
      return o.swing || !w ? o : { ...o, swing: w.room ? out(w) : defaultSwing(x.stand, w) };
    }),
  );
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
  const before: Variant = {
    ...doorsFixed,
    foils: sided(x.foils),
    ...(x.shelves ? { shelves: sided(x.shelves) } : {}),
    textiles: textiles as Variant['textiles'],
  };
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
      parts.push({
        id,
        from: pointAlong(w, moduleStart(w, i)),
        to: pointAlong(w, moduleEnd(w, e - 1)),
        ...(r?.plate ? { plate: r.plate } : {}),
        ...(top ? { top } : {}),
      });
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
