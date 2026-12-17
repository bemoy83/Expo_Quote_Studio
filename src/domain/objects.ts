// Placed objects (furniture, counters): footprint, collision and placement.
// They collide with walls (post depth), textile frames (in front of their face, and free-standing ones, Byggeregel F1),
// door swings and each other.
import { COUNTER_FACE } from '../foga/counter';
import { openingsOf } from './doorList';
import type { Footprint, SetPiece } from '../catalog/types';
import type { Rules } from '../rules/rules';
import { pointAlong, wallDirection, moduleEnd, moduleStart } from './grid';
import type { Furniture, PlacedObject, Point, Variant } from './types';
import { builtModules } from './walls';
import { doorSwing, SWING_CLEAR } from './doors';
import { nextId } from './ids';
import { faceSegment, sideOf } from './faces';
import { RECIPES } from '../foga/recipes';
import { counterFootprint, sectionRects, toPlan } from './counterShape';
import { counterTextiles, freeTextiles, onCounterOf, wallTextiles } from './textile/mounts';
import { frameRect } from './textile/free';
import { isPodium } from './types';
import type { ObjectId } from './ids';
import { EPS, EPS_EXACT } from './geom';

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  kind: 'wall' | 'door' | 'object' | 'post' | 'plate';
  id?: string;
}

/** What placement needs to know besides the variant. */
export interface PlaceContext {
  rules: Rules;
  footprint: (product: string) => Footprint | undefined;
  /** Doors swing and block the swing area; curtains do not. */
  swings: (product: string) => boolean;
  /** A counter (Byggeregel K1): built of Foga profiles, of Disker og podier or the counter in stock (K10, K22). */
  isCounter: (product: string) => boolean;
  /** The posts that stand on the floor of their own, outside the walls: under takdrager that follow the stand walls or
   *  are drawn (T12), plan m. Furniture and counters keep clear of them. Omitted: none known (pure domain tests). */
  posts?: (v: Variant) => readonly Point[];
  /** Every foot plate on the floor, plan m: under walls that stand free, takdrager posts and free-standing textile walls
   *  (K23). Furniture keeps off them (Byggeregel F2); a counter stands over them on inserts. Omitted: none known. */
  plates?: (v: Variant) => readonly { x0: number; y0: number; x1: number; y1: number }[];
}

const GAP = 0.02;

/** An object's footprint: its product's, or the box round a counter of Disker og podier (Byggeregel K10). */
export function objectFootprint(ctx: Pick<PlaceContext, 'footprint'>, o: Pick<PlacedObject, 'product' | 'sections'>): Footprint | undefined {
  const f = ctx.footprint(o.product);
  return f && counterFootprint(o, f);
}

/** What an object covers in the plan, m: its footprint box, or one box per section of Disker og podier (K10), so an L
 *  leaves its open corner free. */
export function objectBoxes(ctx: Pick<PlaceContext, 'footprint'>, o: Pick<PlacedObject, 'product' | 'sections' | 'x' | 'y' | 'rot'>): Omit<Box, 'kind'>[] {
  const f = objectFootprint(ctx, o);
  if (!f) return [];
  if (!o.sections) return [footprintBox(o, f)];
  const rects = sectionRects(o);
  // Rounded, so an L's arm and the thing it meets are not a float apart
  const mm = (n: number) => Math.round(n * 1e6) / 1e6;
  const plan = (x: number, y: number) => toPlan(o, [x, y]).map(mm);
  return rects.map((r) => {
    const [ax, ay] = plan(r.x0, r.y0);
    const [bx, by] = plan(r.x1, r.y1);
    return { x0: Math.min(ax, bx), y0: Math.min(ay, by), x1: Math.max(ax, bx), y1: Math.max(ay, by) };
  });
}

/** Moved by (dx, dy). */
const shifted = (b: Omit<Box, 'kind'>, dx: number, dy: number) => ({ x0: b.x0 + dx, y0: b.y0 + dy, x1: b.x1 + dx, y1: b.y1 + dy });

/** Axis-aligned footprint. A quarter turn swaps width and depth. */
export function footprintBox(o: Pick<PlacedObject, 'x' | 'y' | 'rot'>, f: Footprint): Omit<Box, 'kind'> {
  // The box round the footprint turned: across and along swapped on a quarter turn, larger between (a piece of
  // furniture turned 15°, Bjørn 15.11.2026), round ones the same whatever the turn
  const t = (o.rot * Math.PI) / 180;
  const [c, s] = f.round ? [1, 0] : [Math.abs(Math.cos(t)), Math.abs(Math.sin(t))];
  const w = r6(f.w * c + f.d * s);
  const d = r6(f.w * s + f.d * c);
  return { x0: o.x - w / 2, y0: o.y - d / 2, x1: o.x + w / 2, y1: o.y + d / 2 };
}

/** The objects that move, turn and settle as one with `o`: its furniture set, else `o` alone. */
export const setMembers = (v: Variant, o: PlacedObject): PlacedObject[] => (o.set ? v.objects.filter((x) => x.set === o.set) : [o]);

/** What stands in the way of the object `skipId`: walls, textiles, door swings and every other object but those of its
 *  own set. */
export function blockers(v: Variant, ctx: PlaceContext, skipId?: string): Box[] {
  const { rules } = ctx;
  const out: Box[] = [];
  const half = rules.wall.post / 2;
  for (const m of builtModules(v)) {
    if (!m.opening) {
      out.push({
        x0: Math.min(m.a[0], m.b[0]) - half,
        y0: Math.min(m.a[1], m.b[1]) - half,
        x1: Math.max(m.a[0], m.b[0]) + half,
        y1: Math.max(m.a[1], m.b[1]) + half,
        kind: 'wall',
      });
    }
  }
  // A textile frame adds its depth in front of its face, along its span only
  for (const t of wallTextiles(v)) {
    const w = v.walls.find((x) => x.id === t.wallId);
    if (!w) continue;
    const s = sideOf(v, t);
    const [a, b] = faceSegment(w, s, t.from, t.from + t.width, half);
    const [c, d] = faceSegment(w, s, t.from, t.from + t.width, half + rules.textile.depth);
    const xs = [a[0], b[0], c[0], d[0]];
    const ys = [a[1], b[1], c[1], d[1]];
    out.push({ x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), kind: 'wall', id: t.id });
  }
  // A free-standing textile wall's frame, its depth across its line (F1). Its foot plates are low: a counter stands
  // over them on inserts (K23)
  for (const t of freeTextiles(v)) out.push({ ...frameRect(t, rules), kind: 'wall', id: t.id });
  // A frame on a counter (K24) the same, except to the counter it is mounted on, which carries it
  for (const t of counterTextiles(v)) if (onCounterOf(v, t.id)?.counter.id !== skipId) out.push({ ...frameRect(t, rules), kind: 'wall', id: t.id });
  for (const o of openingsOf(v)) {
    const w = v.walls.find((x) => x.id === o.wallId);
    if (!w || !ctx.swings(o.product)) continue;
    const [dx, dy] = wallDirection(w);
    const s = doorSwing(v.stand, w, o);
    const n = [-dy * s, dx * s];
    const a = pointAlong(w, moduleStart(w, o.module));
    const b = pointAlong(w, moduleEnd(w, o.module));
    // The door's free floor, module wide and SWING_CLEAR deep: furniture and counters keep out of it (Byggeregel D7)
    const r = SWING_CLEAR;
    const xs = [a[0], b[0], a[0] + n[0] * r, b[0] + n[0] * r];
    const ys = [a[1], b[1], a[1] + n[1] * r, b[1] + n[1] * r];
    out.push({ x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), kind: 'door', id: o.id });
  }
  // A takdrager's own post standing free (94 with its foot, T12): outside the wall boxes it is in the way too
  for (const [x, y] of ctx.posts?.(v) ?? []) {
    const p = { x0: x - half, y0: y - half, x1: x + half, y1: y + half };
    if (!out.some((r) => r.kind === 'wall' && p.x0 >= r.x0 - EPS_EXACT && p.x1 <= r.x1 + EPS_EXACT && p.y0 >= r.y0 - EPS_EXACT && p.y1 <= r.y1 + EPS_EXACT))
      out.push({ ...p, kind: 'post' });
  }
  const self = skipId !== undefined ? v.objects.find((o) => o.id === skipId) : undefined;
  // Furniture stands on the floor, not on a foot plate (F2); a counter stands over one on inserts (K23)
  if (self && !isPodium(self) && !ctx.isCounter(self.product)) for (const p of ctx.plates?.(v) ?? []) out.push({ ...p, kind: 'plate' });
  const own = self?.set;
  for (const o of v.objects) {
    if (o.id === skipId || (own && o.set === own)) continue;
    for (const b of objectBoxes(ctx, o)) out.push({ ...b, kind: 'object', id: o.id });
  }
  return out;
}

/** How much of `o` may overlap what it stands by, m: furniture GAP; a counter of Disker og podier none, its outer faces
 *  are its real size (Byggeregel K10, Bjørn 16.11.2026: never into a wall). */
export const gapOf = (o: Pick<PlacedObject, 'sections'>) => (o.sections?.length ? EPS : GAP);

/** The first of `others` any of `boxes` hits, overlapping more than `gap`. */
export function hitsAny(boxes: Omit<Box, 'kind'>[], others: Box[], gap = GAP): Box | null {
  for (const b of boxes) {
    const h = hits(b, others, gap);
    if (h) return h;
  }
  return null;
}

/** Byggeregel F2: furniture (not counters, K23) standing on a foot plate in `plates`, by id. */
export function furnitureOnPlates(
  v: Variant,
  ctx: Pick<PlaceContext, 'footprint' | 'isCounter'>,
  plates: readonly { x0: number; y0: number; x1: number; y1: number }[],
): string[] {
  if (!plates.length) return [];
  const boxes = plates.map((p) => ({ ...p, kind: 'plate' as const }));
  return v.objects.filter((o) => !isPodium(o) && !ctx.isCounter(o.product) && hitsAny(objectBoxes(ctx, o), boxes)).map((o) => o.id);
}

/** Byggeregel F1: the free-standing textile walls whose frame stands in a placed object (furniture or a counter), by id.
 *  An object never moves into one (blockers); this is the other way, a textile wall moved, drawn or turned into it. */
export function framesInObjects(v: Variant, ctx: Pick<PlaceContext, 'footprint' | 'rules'>): string[] {
  const objects: Box[] = v.objects.flatMap((o) => objectBoxes(ctx, o).map((b) => ({ ...b, kind: 'object' as const, id: o.id })));
  if (!objects.length) return [];
  return freeTextiles(v).flatMap((t) => (hits(frameRect(t, ctx.rules), objects, EPS) ? [t.id] : []));
}

export function hits(box: Omit<Box, 'kind'>, others: Box[], gap = GAP): Box | null {
  const a = { x0: box.x0 + gap, y0: box.y0 + gap, x1: box.x1 - gap, y1: box.y1 - gap };
  return others.find((r) => a.x0 < r.x1 && a.x1 > r.x0 && a.y0 < r.y1 && a.y1 > r.y0) ?? null;
}

/** The grid a counter of Disker og podier stands on (Byggeregel K10, Bjørn 16.11.2026): its node lines on whole 5 cm. */
export const NODE_GRID = 0.05;
const r6n = (n: number) => Math.round(n * 1e6) / 1e6;

/** How near a counter of Disker og podier lies against a wall, another counter or the stand edge, m (K10). */
export const COUNTER_SNAP = 0.1;

/**
 * Where `o`, a counter of Disker og podier, stands near where it is (Byggeregel K10, Bjørn 16.11.2026): on each axis
 * against the nearest wall, counter or stand edge within COUNTER_SNAP where it has room there, else with its node lines
 * on whole NODE_GRID (the outer face COUNTER_FACE out from the node line). Kept inside the stand. Other objects
 * as they are. Without `ctx`, the grid alone.
 */
export function counterSpot<T extends PlacedObject>(v: Variant, o: T, f: Footprint, ctx?: PlaceContext): T {
  if (!isPodium(o)) return o;
  const h = footprintBox({ ...o, x: 0, y: 0 }, f);
  const face = COUNTER_FACE / 1000;
  const bl = ctx ? blockers(v, ctx, o.id) : [];
  const boxes = ctx ? objectBoxes(ctx, { ...o, x: 0, y: 0 }) : [];
  const free = (x: number, y: number) =>
    !hitsAny(
      boxes.map((b) => shifted(b, x, y)),
      bl,
      gapOf(o),
    );
  const inside = (n: number, half: number, size: number) => Math.max(half, Math.min(size - half, n));
  const grid = (n: number, half: number) => r6n(Math.round((n - half + face) / NODE_GRID) * NODE_GRID + half - face);
  const axis = (n: number, half: number, size: number, edges: number[], room: (n: number) => boolean) => {
    const near = edges
      .flatMap((e) => [e + half, e - half])
      .filter((c) => Math.abs(c - n) <= COUNTER_SNAP + EPS_EXACT && c >= half - EPS_EXACT && c <= size - half + EPS_EXACT);
    near.sort((a, b) => Math.abs(a - n) - Math.abs(b - n));
    return r6n(near.find(room) ?? inside(grid(n, half), half, size));
  };
  const across = (r: Box, a: 'x' | 'y', at: number, half: number) => (a === 'x' ? r.y0 < at + half && r.y1 > at - half : r.x0 < at + half && r.x1 > at - half);
  const x = axis(o.x, h.x1, v.stand.width, [0, v.stand.width, ...bl.filter((r) => across(r, 'x', o.y, h.y1)).flatMap((r) => [r.x0, r.x1])], (c) =>
    free(c, o.y),
  );
  const y = axis(o.y, h.y1, v.stand.depth, [0, v.stand.depth, ...bl.filter((r) => across(r, 'y', x, h.x1)).flatMap((r) => [r.y0, r.y1])], (c) => free(x, c));
  return { ...o, x, y };
}

function clampInto(v: Variant, o: PlacedObject, f: Footprint, ctx?: PlaceContext): PlacedObject {
  const b = footprintBox({ ...o, x: 0, y: 0 }, f);
  const hw = b.x1;
  const hd = b.y1;
  // A counter of Disker og podier against what is near, else on its node grid (K10)
  if (isPodium(o)) return counterSpot(v, o, f, ctx);
  // On the 5 cm grid, never rounded out past the edge (a 1020 counter at the edge: 5,49 is 5,45, not 5,50)
  const r = (n: number, lo: number, hi: number) => {
    const q = Math.round(Math.max(lo, Math.min(hi, n)) * 20) / 20;
    return q > hi + EPS_EXACT ? Math.floor(hi * 20) / 20 : q < lo - EPS_EXACT ? Math.ceil(lo * 20) / 20 : q;
  };
  return { ...o, x: r(o.x, hw, v.stand.width - hw), y: r(o.y, hd, v.stand.depth - hd) };
}

/**
 * Nearest free spot for the object, searching outward up to `radius` metres. Null when there is no room.
 */
export function findSpot(v: Variant, ctx: PlaceContext, o: PlacedObject, radius: number): PlacedObject | null {
  const f = objectFootprint(ctx, o);
  if (!f) return null;
  const bl = blockers(v, ctx, o.id);
  const boxes = objectBoxes(ctx, o);
  const free = (q: PlacedObject) =>
    !hitsAny(
      boxes.map((b) => shifted(b, q.x - o.x, q.y - o.y)),
      bl,
      gapOf(o),
    );
  const start = clampInto(v, o, f, ctx);
  if (free(start)) return start;
  for (let r = 0.05; r <= radius + EPS_EXACT; r += 0.05) {
    let best: PlacedObject | null = null;
    let bd = Infinity;
    for (let k = 0; k < 24; k++) {
      const t = (k / 24) * Math.PI * 2;
      const q = clampInto(v, { ...o, x: o.x + Math.cos(t) * r, y: o.y + Math.sin(t) * r }, f, ctx);
      if (!free(q)) continue;
      const d = Math.hypot(q.x - o.x, q.y - o.y);
      if (d < bd) {
        bd = d;
        best = q;
      }
    }
    if (best) return best;
  }
  return null;
}

/** Add one object near (x, y). Null when it does not fit anywhere. */
/** Place a product at x, y or the nearest free spot; a counter (`ral`) with its plates in that colour (Byggeregel K6). */
export function addObject(v: Variant, ctx: PlaceContext, product: string, x: number, y: number): Variant | null {
  return addAt(v, ctx, {
    kind: 'furniture',
    id: nextId(
      v.objects.map((o) => o.id),
      'i',
    ),
    product,
    x,
    y,
    rot: 0,
  });
}

/** `o` stored in the free spot nearest where it is, or null where the stand has none. */
export function addAt(v: Variant, ctx: PlaceContext, o: PlacedObject): Variant | null {
  const spot = findSpot(v, ctx, o, Math.max(v.stand.width, v.stand.depth));
  return spot ? { ...v, objects: [...v.objects, spot] } : null;
}

/** Where the + counter puts what it adds: the middle of the stand, toward the front, for a footprint `d` deep (m). */
export const anywhere = (v: Variant, d: number): [number, number] => [v.stand.width / 2, Math.max(d / 2, v.stand.depth - d / 2 - 0.4)];

/** Add one object in the first free spot, front rows first (used by the + counter). */
export function addObjectAnywhere(v: Variant, ctx: PlaceContext, product: string): Variant | null {
  const f = ctx.footprint(product);
  if (!f) return null;
  return addObject(v, ctx, product, ...anywhere(v, f.d));
}

/** Move an object; it may overlap while dragging, the plan shows the conflict. Kept inside the stand. A piece of a set
 *  moves its whole set (Bjørn 14.11.2026). */
export function moveObject(v: Variant, ctx: PlaceContext, id: ObjectId, x: number, y: number): Variant {
  const self = v.objects.find((o) => o.id === id);
  if (self?.set) return moveSet(v, ctx, self, x - self.x, y - self.y);
  return {
    ...v,
    objects: v.objects.map((o) => {
      if (o.id !== id) return o;
      const f = objectFootprint(ctx, o);
      return f ? clampInto(v, { ...o, x, y }, f, ctx) : o;
    }),
  };
}

/** The box round all `boxes`. */
export function union(boxes: Omit<Box, 'kind'>[]): Omit<Box, 'kind'> {
  return {
    x0: Math.min(...boxes.map((b) => b.x0)),
    y0: Math.min(...boxes.map((b) => b.y0)),
    x1: Math.max(...boxes.map((b) => b.x1)),
    y1: Math.max(...boxes.map((b) => b.y1)),
  };
}

/** Every piece of `self`'s set moved by (dx, dy), on the 5 cm grid, the whole set kept inside the stand. */
function moveSet(v: Variant, ctx: PlaceContext, self: PlacedObject, dx: number, dy: number): Variant {
  const members = setMembers(v, self);
  const u = union(members.flatMap((m) => objectBoxes(ctx, m)));
  if (!Number.isFinite(u.x0)) return v;
  const step = (n: number, lo: number, hi: number) => {
    const q = Math.round(Math.max(lo, Math.min(hi, n)) * 20) / 20;
    return q > hi + EPS_EXACT ? Math.floor(hi * 20) / 20 : q < lo - EPS_EXACT ? Math.ceil(lo * 20) / 20 : q;
  };
  const mx = step(dx, -u.x0, v.stand.width - u.x1);
  const my = step(dy, -u.y0, v.stand.depth - u.y1);
  return shiftSet(v, self.set!, mx, my);
}

const shiftSet = (v: Variant, set: string, dx: number, dy: number): Variant =>
  dx || dy ? { ...v, objects: v.objects.map((o) => (o.set === set ? { ...o, x: r6(o.x + dx), y: r6(o.y + dy) } : o)) } : v;
const r6 = (n: number) => Math.round(n * 1e6) / 1e6;

/** The pieces of a set overlap something. */
const setBlocked = (v: Variant, ctx: PlaceContext, set: string) => v.objects.some((o) => o.set === set && hitsAny(objectBoxes(ctx, o), blockers(v, ctx, o.id)));

/** The nearest shift of a set, within `radius` m, that leaves all its pieces free and inside the stand; null when none. */
function setSpot(v: Variant, ctx: PlaceContext, set: string, radius: number): [number, number] | null {
  const members = v.objects.filter((o) => o.set === set);
  const u = union(members.flatMap((m) => objectBoxes(ctx, m)));
  const inside = (dx: number, dy: number) =>
    u.x0 + dx >= -EPS_EXACT && u.y0 + dy >= -EPS_EXACT && u.x1 + dx <= v.stand.width + EPS_EXACT && u.y1 + dy <= v.stand.depth + EPS_EXACT;
  const free = (dx: number, dy: number) => inside(dx, dy) && !setBlocked(shiftSet(v, set, dx, dy), ctx, set);
  if (free(0, 0)) return [0, 0];
  for (let r = 0.05; r <= radius + EPS_EXACT; r += 0.05) {
    for (let k = 0; k < 24; k++) {
      const t = (k / 24) * Math.PI * 2;
      const dx = Math.round(Math.cos(t) * r * 20) / 20;
      const dy = Math.round(Math.sin(t) * r * 20) / 20;
      if (free(dx, dy)) return [dx, dy];
    }
  }
  return null;
}

/** A set of pieces stored together where they fit nearest their given places, or null where the stand has no room
 *  for all of them (Møbel by use, Bjørn 14.11.2026). Each piece gets its own id and the set's id. */
export function addSet(v: Variant, ctx: PlaceContext, pieces: Omit<Furniture, 'id' | 'set' | 'kind'>[]): Variant | null {
  if (!pieces.length) return null;
  const ids = v.objects.map((o) => o.id);
  const set = nextId(
    v.objects.flatMap((o) => (o.set ? [o.set] : [])),
    's',
  );
  const added: PlacedObject[] = pieces.map((p) => {
    const id = nextId(ids, 'i');
    ids.push(id);
    return { ...p, kind: 'furniture', id, set };
  });
  const placed = { ...v, objects: [...v.objects, ...added] };
  const s = setSpot(placed, ctx, set, Math.max(v.stand.width, v.stand.depth));
  return s ? shiftSet(placed, set, s[0], s[1]) : null;
}

/** A furniture set's pieces placed round (x, y), together where they fit nearest (addSet). */
export const placeSet = (v: Variant, ctx: PlaceContext, pieces: readonly SetPiece[], x: number, y: number): Variant | null =>
  addSet(
    v,
    ctx,
    pieces.map((p) => ({ product: p.artnr, x: r6(x + p.x), y: r6(y + p.y), rot: p.rot })),
  );

/** A piece loosened from its set: it stays where it is and is a piece on its own; a set left with one piece is none. */
export function loosenObject(v: Variant, id: ObjectId): Variant {
  const o = v.objects.find((x) => x.id === id);
  if (!o?.set) return v;
  const rest = v.objects.filter((x) => x.set === o.set && x.id !== id);
  const drop = new Set([id, ...(rest.length < 2 ? rest.map((x) => x.id) : [])]);
  return { ...v, objects: v.objects.map((x) => (drop.has(x.id) ? withoutSet(x) : x)) };
}

/** How near a loose piece dropped by a set must be to join it, m (as counters link within 300 mm, K15). */
export const JOIN = 0.3;

/** The piece of a set that the loose furniture `id` stands within JOIN of, nearest first; none for a counter. */
export function nearSet(v: Variant, ctx: PlaceContext, id: ObjectId): PlacedObject | undefined {
  const o = v.objects.find((x) => x.id === id);
  if (!o || o.set || o.sections || ctx.isCounter(o.product)) return undefined;
  const mine = objectBoxes(ctx, o);
  const gap = (a: Omit<Box, 'kind'>, b: Omit<Box, 'kind'>) => Math.hypot(Math.max(0, a.x0 - b.x1, b.x0 - a.x1), Math.max(0, a.y0 - b.y1, b.y0 - a.y1));
  let best: { o: PlacedObject; d: number } | undefined;
  for (const x of v.objects) {
    if (!x.set || x.id === id) continue;
    const d = Math.min(...objectBoxes(ctx, x).flatMap((b) => mine.map((m) => gap(m, b))));
    if (d <= JOIN + EPS_EXACT && (!best || d < best.d)) best = { o: x, d };
  }
  return best?.o;
}

/** A loose piece put into the set of `into` (dropped by one of its pieces, as counters link, K15). */
export function joinSet(v: Variant, id: ObjectId, into: string): Variant {
  const t = v.objects.find((x) => x.id === into);
  const o = v.objects.find((x) => x.id === id);
  if (!t || !o || o.set || t.sections || o.sections || t.id === o.id) return v;
  const set =
    t.set ??
    nextId(
      v.objects.flatMap((x) => (x.set ? [x.set] : [])),
      's',
    );
  return { ...v, objects: v.objects.map((x) => (x.id === id || x.id === into ? { ...x, set } : x)) };
}

function withoutSet(o: PlacedObject): PlacedObject {
  const { set: _, ...rest } = o;
  return rest;
}

/** The whole set of `id` removed, or the piece alone when it is loose. */
export function removeSet(v: Variant, id: ObjectId): Variant {
  const o = v.objects.find((x) => x.id === id);
  return o?.set ? { ...v, objects: v.objects.filter((x) => x.set !== o.set) } : removeObject(v, id);
}

export function removeObject(v: Variant, id: ObjectId): Variant {
  return { ...v, objects: v.objects.filter((o) => o.id !== id) };
}

/** Remove the last `n` objects of a product (used by the − counter); `soldAs`: the product an object is sold as. */
export function removeObjects(v: Variant, product: string, n: number, soldAs = (o: PlacedObject) => o.product): Variant {
  const idx = v.objects
    .map((o, i) => (soldAs(o) === product ? i : -1))
    .filter((i) => i >= 0)
    .slice(-n);
  const drop = new Set(idx);
  return { ...v, objects: v.objects.filter((_, i) => !drop.has(i)) };
}

/** Ids of objects that overlap something. */
export function conflicts(v: Variant, ctx: PlaceContext): Set<string> {
  const out = new Set<string>();
  for (const o of v.objects) {
    if (hitsAny(objectBoxes(ctx, o), blockers(v, ctx, o.id), gapOf(o))) out.add(o.id);
  }
  return out;
}

/**
 * After a drag: an object left overlapping something moves to the nearest free spot within 1 m,
 * or back to where the drag started. `ok` is false when it had to go back.
 */
export function settleObject(v: Variant, ctx: PlaceContext, id: ObjectId, start: { x: number; y: number }): { v: Variant; ok: boolean } {
  const o = v.objects.find((x) => x.id === id);
  if (o?.set) {
    if (!setBlocked(v, ctx, o.set)) return { v, ok: true };
    const s = setSpot(v, ctx, o.set, 1);
    if (s) return { v: shiftSet(v, o.set, s[0], s[1]), ok: true };
    return { v: shiftSet(v, o.set, r6(start.x - o.x), r6(start.y - o.y)), ok: false };
  }
  if (!o || !conflicts(v, ctx).has(id)) return { v, ok: true };
  const spot = findSpot(v, ctx, o, 1);
  if (spot) return { v: { ...v, objects: v.objects.map((x) => (x.id === id ? spot : x)) }, ok: true };
  return { v: moveObject(v, ctx, id, start.x, start.y), ok: false };
}

/** After a room was moved or resized: every object left overlapping something moves to the nearest free spot within 1 m. */
export function settleAll(v: Variant, ctx: PlaceContext): Variant {
  let out = v;
  for (const id of conflicts(v, ctx)) {
    const o = out.objects.find((x) => x.id === id);
    const spot = o && findSpot(out, ctx, o, 1);
    if (spot) out = { ...out, objects: out.objects.map((x) => (x.id === id ? spot : x)) };
  }
  return out;
}

/**
 * Turn an object a quarter turn (rot 0, 90, 180, 270), settled as after a drag: moved to the nearest free spot within
 * 1 m when it collides. Null when it does not fit turned.
 */
export function rotateObject(v: Variant, ctx: PlaceContext, id: ObjectId, by = 90): Variant | null {
  const o = v.objects.find((x) => x.id === id);
  // A counter of Disker og podier turns only by quarters: its sides, joints and stock shape follow the stand's lines
  if (o?.sections && by % 90) return null;
  if (o?.set) return rotateSet(v, ctx, o.set, by);
  const f = o && objectFootprint(ctx, o);
  if (!o || !f) return null;
  const rot = turnBy(o.rot, by);
  if (!fitsStand(v, footprintBox({ x: 0, y: 0, rot }, f))) return null;
  const turned = clampInto(v, { ...o, rot }, f, ctx);
  const r = settleObject({ ...v, objects: v.objects.map((x) => (x.id === id ? turned : x)) }, ctx, id, turned);
  return r.ok ? r.v : null;
}

/**
 * Swap an object for another variant of the same product (a colour), keeping its place and turn; settled as after a
 * drag when the new one is larger. Null when it does not fit.
 */
export function setObjectProduct(v: Variant, ctx: PlaceContext, id: ObjectId, product: string): Variant | null {
  const o = v.objects.find((x) => x.id === id);
  const f = ctx.footprint(product);
  if (!o || !f) return null;
  if (!fitsStand(v, footprintBox({ x: 0, y: 0, rot: o.rot }, f))) return null;
  const swapped = clampInto(v, { ...o, product }, f, ctx);
  const r = settleObject({ ...v, objects: v.objects.map((x) => (x.id === id ? swapped : x)) }, ctx, id, swapped);
  return r.ok ? r.v : null;
}

/** A turn `by` degrees added to `rot`, in [0, 360). */
export const turnBy = (rot: number, by: number) => (((rot + by) % 360) + 360) % 360;

/** A set turned `by` degrees (clockwise in the plan) round the middle of its pieces, each piece turned with it, then
 *  settled as after a drag. Null when it does not fit turned. */
function rotateSet(v: Variant, ctx: PlaceContext, set: string, by: number): Variant | null {
  const members = v.objects.filter((o) => o.set === set);
  const u = union(members.flatMap((m) => objectBoxes(ctx, m)));
  const [cx, cy] = [Math.round(((u.x0 + u.x1) / 2) * 20) / 20, Math.round(((u.y0 + u.y1) / 2) * 20) / 20];
  const t = (by * Math.PI) / 180;
  const [cos, sin] = [Math.cos(t), Math.sin(t)];
  const turn = (o: PlacedObject): PlacedObject => {
    const [dx, dy] = [o.x - cx, o.y - cy];
    return { ...o, x: r6(cx + dx * cos - dy * sin), y: r6(cy + dx * sin + dy * cos), rot: turnBy(o.rot, by) };
  };
  const turned = { ...v, objects: v.objects.map((o) => (o.set === set ? turn(o) : o)) };
  const s = setSpot(turned, ctx, set, 1);
  return s ? shiftSet(turned, set, s[0], s[1]) : null;
}

/** The footprint is no wider or deeper than the stand. */
const fitsStand = (v: Variant, b: Omit<Box, 'kind'>) => b.x1 - b.x0 <= v.stand.width + EPS_EXACT && b.y1 - b.y0 <= v.stand.depth + EPS_EXACT;

/** Colour of a counter's plates in stock (Byggeregel K6). */
export const COUNTER_STOCK_RAL = RECIPES.counter.stock.ral;

/** The colour of a counter's plates (K6): its own, else as in stock. A plate may have one of its own (paint.ts). */
export const counterRal = (o: Pick<PlacedObject, 'ral'>): string => o.ral ?? COUNTER_STOCK_RAL;
