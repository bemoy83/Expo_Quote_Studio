// Version 9 to 10 (8.12.2026): textile doors stored on the end of a run, or free, become sections of their own,
// Variant.textileDoors (Byggeregel X21).
import type { Point, Textile, TextileDoor } from '../../domain/types';
import { doorModule, doorOut } from '../../domain/textile/posts';
import { facesFrom } from '../../domain/textile/door';
import { pointOut } from '../../domain/geom';
import type { V10 } from './v10';

/** A textile door as version 9 stored it: on the end of the run that is one jamb, in line or turned off a corner. */
interface V9Door {
  end: 'from' | 'to';
  swing?: 1 | -1;
  hinge?: 1 | -1;
  turn?: 1 | -1;
}
export type V9 = Omit<V10, 'textiles' | 'textileDoors'> & { textiles: (Textile & { doors?: V9Door[] })[]; freeDoors?: TextileDoor[] };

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
      doors.push({
        id: `td${doors.length + 1}`,
        from,
        to: pointOut(from, o, doorModule()),
        swing: side,
        ...(d.hinge === -1 ? { hinge: -1 } : {}),
        ...facesFrom(t, d.end, o),
      });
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
