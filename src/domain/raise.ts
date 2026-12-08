// Raised wall (Byggeregler V18, V19, Bjørn 27.11.2026): a wall is raised by joining a 94 in stock length onto each of its
// posts, the old top rail 92 becoming the middle rail and a 292 the new top rail. The height is chosen per wall; the walls
// against a raised one keep their own. A room's side is a wall like any other (Bjørn 28.11.2026: «en vegg er en vegg»):
// its height is kept on the room per side, since the room rewrites its walls (rooms.ts). The engine builds per module
// (BuiltModule.raise), so a step inside a wall can come later.
import { shelfTop } from './shelves/model';
import { lowPost, raiseTop, RULES, standardTop, wallTop, type Rules } from '../rules/rules';
import { takes } from './wallNeeds';
import { syncRooms } from './rooms';
import { fullTextileHeight, lowFrameHeight, textileHeight, updateTextile } from './textile/inFrame';
import { mountedOn, wallTextiles } from './textile/mounts';
import type { Point, Variant, Wall } from './types';
import { isStandWall, standWallSide } from './walls';
import { moduleCount, moduleEnd, moduleStart, pointAlong, wallDirection } from './grid';
import { nextId } from './ids';
import { replaceWalls } from './replaceWalls';
import { dot, samePoint } from './geom';
import { openingsOf } from './doorList';
import { isFence } from './wallProducts';

/** The wall with its top at `top` mm from the floor (a raise of V19 over the standard), or back to the standard 2540
 *  without it. The standard is never stored. */
export function setWallTop(v: Variant, wallId: string, top: number | undefined, rules: Rules = RULES): Variant {
  const w = v.walls.find((x) => x.id === wallId);
  const next = topOnly(v, wallId, top, rules);
  if (next === v || !w) return next;
  // A frame on a lav vegg follows the wall's height (V23): lowered with it, and back to the full frame when the wall is
  // standard again
  const was = lowFrameHeight(w, rules);
  const now = lowFrameHeight(next.walls.find((x) => x.id === wallId), rules);
  return wallTextiles(next)
    .filter((t) => t.wallId === wallId && (now !== undefined || (was !== undefined && Math.abs(textileHeight(t, rules) - was) < 1e-6)))
    .reduce((x, t) => updateTextile(x, rules, t.id, { height: now ?? fullTextileHeight(rules) }), next);
}

function topOnly(v: Variant, wallId: string, top: number | undefined, rules: Rules): Variant {
  const w = v.walls.find((x) => x.id === wallId);
  const to = top === standardTop(rules) ? undefined : top;
  // A fence (gjerde) stands at its own height; its height choice is hidden for now (Bjørn 8.12.2026)
  if (!w || w.top === to || isFence(w)) return v;
  // Lav vegg is an addition, never a stand wall (Bjørn 7.12.2026); a wall with a door or curtain, or a shelf over the
  // lower wall's highest (H4), is not lowered. Print and decals are fitted to the lower felt, frames follow (setWallTop).
  if (to !== undefined && to < standardTop(rules) && (isStandWall(w) || carries(v, rules, { ...w, top: to }))) return v;
  if (w.room) {
    const { id, side } = w.room;
    const rooms = v.rooms.map((r) => {
      if (r.id !== id) return r;
      const { tops: _, ...rest } = r;
      const tops = [...(r.tops ?? []).filter((x) => x.side !== side), ...(to ? [{ side, top: to }] : [])].sort((a, b) => a.side - b.side);
      return tops.length ? { ...rest, tops } : rest;
    });
    return syncRooms({ ...v, rooms });
  }
  return { ...v, walls: v.walls.map((x) => (x.id === wallId ? withTop(x, to) : x)) };
}

/** Whether something on the wall `w` (at its new height) keeps it from being lowered: a door or curtain it no longer
 *  takes (domain/wallNeeds.ts), or a shelf over its highest. */
const carries = (v: Variant, rules: Rules, w: Wall) =>
  (openingsOf(v).some((o) => o.wallId === w.id) && !takes({ low: lowPost(w, rules) }, 'door', rules)) || (v.shelves ?? []).some((s) => s.wallId === w.id && s.y > shelfTop({ walls: [w] }, rules, w.id) + 1e-6);

const withTop = (w: Wall, top: number | undefined): Wall => {
  const { top: _, ...rest } = w;
  return top ? { ...rest, top } : rest;
};


/**
 * Byggeregel X15: the top of the lowest raise (V19) that takes a textile frame reaching over its wall's top in, mm, or
 * null when the wall already does, or no raise is high enough.
 */
export function raiseFor(v: Variant, rules: Rules, textileId: string): number | null {
  const t = wallTextiles(v).find((x) => x.id === textileId);
  const m = mountedOn(v, textileId);
  if (!t || !m) return null;
  const top = Math.round(textileHeight(t, rules) * 1000);
  const now = wallTop(m.wall, rules);
  if (top <= now) return null;
  // The tallest textile (5040, X14) stands 10 over the highest raise (5030): it gets the highest (Bjørn 5.12.2026)
  const highest = rules.wall.raise.lengths[rules.wall.raise.lengths.length - 1];
  const len = rules.wall.raise.lengths.find((l) => raiseTop(l, rules) >= top) ?? highest;
  return len !== undefined && raiseTop(len, rules) > now ? raiseTop(len, rules) : null;
}

/** Byggeregel X15: raise the wall a textile frame stands on so it takes the frame in, the frame kept as it is. */
export function raiseUnder(v: Variant, rules: Rules, textileId: string): Variant {
  const top = raiseFor(v, rules, textileId);
  const m = mountedOn(v, textileId);
  if (!top || !m) return v;
  const t = wallTextiles(v).find((x) => x.id === textileId)!;
  const height = textileHeight(t, rules);
  const up = setWallTop(v, m.wall.id, top, rules);
  // The frame keeps its size and place: a raise changes nothing on it
  return updateTextile(up, rules, textileId, { height });
}

/**
 * A step in one wall (Byggeregel V21, V23, Bjørn 7.12.2026): felt `module` of the wall at its own height. The wall is
 * parted into walls in line round the felt, sharing their posts (the higher wall's post wins, V21); the felt then joins a
 * wall in line beside it that already has that height (and colour), so a run of felts at one height is one wall.
 * Everything on the wall keeps its place (replaceWalls). A room's side is the room's, and is not parted.
 */
export function setFeltTop(v: Variant, wallId: string, module: number, top: number | undefined, rules: Rules = RULES): Variant {
  const w = v.walls.find((x) => x.id === wallId);
  if (!w || w.room || module < 0 || module >= moduleCount(w)) return v;
  if (moduleCount(w) === 1) return joinInLine(setWallTop(v, wallId, top, rules), wallId, rules);
  const ids = v.walls.map((x) => x.id);
  const prefix = isStandWall(w) ? `side-${standWallSide(w)}-` : 'w';
  const piece = (i0: number, i1: number, id: string): Wall => {
    const { breaks: _b, ...rest } = w;
    return { ...rest, id, from: pointAlong(w, moduleStart(w, i0)), to: pointAlong(w, moduleEnd(w, i1 - 1)) };
  };
  const fresh = () => {
    const id = nextId(ids, prefix);
    ids.push(id);
    return id;
  };
  const n = moduleCount(w);
  const before = module > 0 ? [piece(0, module, w.id)] : [];
  const mid = piece(module, module + 1, before.length ? fresh() : w.id);
  const after = module + 1 < n ? [piece(module + 1, n, fresh())] : [];
  const parted = replaceWalls(v, v.walls.flatMap((x) => (x.id === wallId ? [...before, mid, ...after] : [x])));
  const raised = setWallTop(parted, mid.id, top, rules);
  return raised === parted ? v : joinInLine(raised, mid.id, rules);
}

/** The wall `wallId` joined with a wall in line touching it end to end, of the same height, colour, kind and product, both
 *  running the same way: one wall again. Repeated until none is left. */
function joinInLine(v: Variant, wallId: string, rules: Rules): Variant {
  const w = v.walls.find((x) => x.id === wallId);
  if (!w) return v;
  const d = wallDirection(w);
  const same = (p: Point, q: Point) => samePoint(p, q);
  const x = v.walls.find(
    (o) =>
      o.id !== w.id &&
      !o.room &&
      !w.room &&
      isStandWall(o) === isStandWall(w) &&
      standWallSide(o) === standWallSide(w) &&
      o.plate === w.plate &&
      o.product === w.product &&
      wallTop(o, rules) === wallTop(w, rules) &&
      dot(wallDirection(o), d) > 1 - 1e-6 &&
      (same(o.to, w.from) || same(o.from, w.to)),
  );
  if (!x) return v;
  const joined: Wall = { ...x, from: same(x.to, w.from) ? x.from : w.from, to: same(x.to, w.from) ? w.to : x.to };
  const { breaks: _b, ...plainJoined } = joined;
  return joinInLine(replaceWalls(v, v.walls.filter((o) => o.id !== w.id).map((o) => (o.id === x.id ? plainJoined : o))), x.id, rules);
}
