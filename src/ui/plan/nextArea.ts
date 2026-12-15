// Where the plan changes between the sketch and the next variant the pen would store (docs/forhandsvisning.md): per plan
// layer, the boxes of what is different. The plan hides the old things there (`mask`) and draws the next variant at
// preview strength inside `clip`, so nothing else on the plan is drawn twice. Consequences count too: posts, foot plates,
// beams split by a new wall, furniture a new wall now conflicts with, textile fitted to a door.
import { rooms as roomsOf, type RoomAt } from '../../domain/areas'
import type { CalcResult } from '../../calc/calc'
import { alongRun, cornerPosts, type FreeFrame } from '../../calc/textile/free'
import { foilSpan } from '../../domain/decor'
import type { DoorPose } from '../../domain/doorPose'
import { openingPose } from '../../domain/doors'
import { faceSegment, sideOf } from '../../domain/faces'
import { CELL } from '../../domain/grid'
import { footprintBox, objectFootprint } from '../../domain/objects'
import { shelfBox, shelvesOf } from '../../domain/shelves/model'
import type { FreeTextile, Point, Variant } from '../../domain/types'
import type { BuiltModule } from '../../domain/walls'
import { RECIPES } from '../../foga/recipes'
import { place, rules } from '../env'
import { freeTextiles, wallTextiles } from '../../domain/textile/mounts'
import { textileFollows, type Follow } from './nextFollow'

/** A box in the plan, metres. */
export interface Box {
  x0: number
  y0: number
  x1: number
  y1: number
}

/** One side of the comparison: the variant and what the plan derives from it. */
export interface PlanState {
  v: Variant
  res: CalcResult
  mods: BuiltModule[]
  /** Furniture in conflict. */
  bad: Set<string>
}

/** Per layer: `mask` hides what the sketch has there, `clip` is where the next variant is drawn. */
export interface LayerArea {
  mask: Box[]
  clip: Box[]
  /** Where the next variant is drawn at full strength: what only follows from the edit (nextFollow.ts). */
  follow?: Box[]
}

export const AREA_LAYERS = ['floor', 'walls', 'textile', 'shelves', 'beams', 'objects', 'rooms'] as const
export type AreaLayer = (typeof AREA_LAYERS)[number]
export type Areas = Record<AreaLayer, LayerArea>

/** Room around a wall module for its ink edge and the joint to the next one, m. */
const WALL_PAD = 0.12
const LINE_PAD = 0.15
const POST_PAD = 0.1
/** Room behind a textile door's line for the foot plates of its own posts (X23), m. */
const DOOR_FEET = 0.3

export const segBox = (a: Point, b: Point, pad: number, across = pad): Box => {
  const h = a[1] === b[1]
  const [px, py] = h ? [pad, across] : [across, pad]
  return { x0: Math.min(a[0], b[0]) - px, y0: Math.min(a[1], b[1]) - py, x1: Math.max(a[0], b[0]) + px, y1: Math.max(a[1], b[1]) + py }
}
const pointBox = (p: Point, hw: number, hd = hw): Box => ({ x0: p[0] - hw, y0: p[1] - hd, x1: p[0] + hw, y1: p[1] + hd })

/** A foot plate as drawn at `at`, its length along a run that is horizontal (`h`) or not. */
const footBox = (at: Point, h: boolean, foot: { along: number; across: number }): Box => {
  const [w, d] = h ? [foot.along, foot.across] : [foot.across, foot.along]
  return pointBox(at, w / 2000 + 0.05, d / 2000 + 0.05)
}

/** A door as drawn: its opening, `back` m behind the line, and the leaf's swing on the side it swings to. */
const doorBox = (p: DoorPose, back: number): Box => {
  const reach = p.leaf + POST_PAD
  const pts = p.ends.flatMap(([x, y]) => [
    [x - p.normal[0] * back, y - p.normal[1] * back],
    [x + p.normal[0] * reach, y + p.normal[1] * reach],
  ])
  const xs = pts.map((q) => q[0])
  const ys = pts.map((q) => q[1])
  return { x0: Math.min(...xs) - WALL_PAD, y0: Math.min(...ys) - WALL_PAD, x1: Math.max(...xs) + WALL_PAD, y1: Math.max(...ys) + WALL_PAD }
}

/** One thing's boxes: what it draws, tight, so the preview hides and dims nothing beside it. */
type Boxes = Box | Box[] | null
const boxesOf = (b: Boxes): Box[] => (b ? (Array.isArray(b) ? b : [b]) : [])

/**
 * The things of one kind that differ between two lists, compared by their drawing (`look`) under the same key: the
 * boxes of the old ones (to hide) and of the new ones (to draw).
 */
function diff<T>(a: readonly T[], b: readonly T[], key: (x: T) => string, look: (x: T) => unknown, box: (x: T) => Boxes): LayerArea {
  const before = new Map(a.map((x) => [key(x), x]))
  const after = new Map(b.map((x) => [key(x), x]))
  const same = (x: T, y: T | undefined) => y !== undefined && JSON.stringify(look(x)) === JSON.stringify(look(y))
  const mask: Box[] = []
  const clip: Box[] = []
  for (const [k, x] of before) {
    if (same(x, after.get(k))) continue
    mask.push(...boxesOf(box(x)))
  }
  for (const [k, y] of after) {
    if (same(y, before.get(k))) continue
    clip.push(...boxesOf(box(y)))
  }
  return { mask, clip: [...mask, ...clip] }
}

const overlaps = (p: Box, q: Box) => p.x0 < q.x1 && q.x0 < p.x1 && p.y0 < q.y1 && q.y0 < p.y1

/** A free-standing textile run's box in the sketch and in the next variant. */
interface RunBoxes {
  id: string
  boxes: { before: Box[]; after: Box[] }
}

/**
 * A free-standing textile run is never cut by the preview. One whose drawing (frame, foot plates) a dimmed change
 * reaches is hidden and drawn again whole, dimmed, and so on through the runs it reaches in turn; otherwise the other
 * arm of a corner would show half dimmed, half as it is. A run only near the change is left alone (Bjørn 15.12.2026: a
 * new run 1 m from a room's side dimmed the side and the stand wall textile behind it). A run that only follows from
 * the change (nextFollow.ts) is drawn as it will be at full strength (`follow`), and so are the runs it reaches, unless
 * they are dimmed already.
 */
function wholeRuns(area: LayerArea, runs: RunBoxes[], follows: ReadonlySet<string>): LayerArea {
  const mask = [...area.mask]
  const clip = [...area.clip]
  const follow: Box[] = []
  const taken = new Set<string>()
  const take = (r: RunBoxes, into: Box[]) => {
    taken.add(r.id)
    const { before, after } = r.boxes
    mask.push(...before)
    into.push(...before, ...after)
  }
  const spread = (into: Box[]) => {
    for (let grew = true; grew; ) {
      grew = false
      for (const r of runs) {
        if (taken.has(r.id) || ![...r.boxes.before, ...r.boxes.after].some((bx) => into.some((c) => overlaps(c, bx)))) continue
        take(r, into)
        grew = true
      }
    }
  }
  spread(clip)
  for (const r of runs) if (follows.has(r.id) && !taken.has(r.id)) take(r, follow)
  spread(follow)
  return { mask, clip, follow }
}

const join = (...xs: LayerArea[]): LayerArea => ({ mask: xs.flatMap((x) => x.mask), clip: xs.flatMap((x) => x.clip) })
const pt = (p: Point) => `${p[0]},${p[1]}`

/** What differs between the sketch `a` and the next variant `b`, per plan layer. */
export function changedAreas(a: PlanState, b: PlanState, follows: readonly Follow[] = textileFollows(a, b)): Areas {
  // A door by where it lies and swings, not by how it is stored: a room made of the walls round it keeps it as it was
  const modsOf = ({ v, mods }: PlanState) =>
    mods.map((m) => {
      const w = m.opening && v.walls.find((x) => x.id === m.opening!.wallId)
      const pose = m.opening && w ? openingPose(v.stand, w, m.opening, rules) : undefined
      const opening = m.opening && pose && { product: m.opening.product, fabric: m.opening.fabric, pose }
      return { m, pose, look: [m.a, m.b, m.plate, opening ?? m.opening] }
    })
  const modBox = (x: { m: BuiltModule; pose?: DoorPose }) => (x.pose ? doorBox(x.pose, WALL_PAD) : segBox(x.m.a, x.m.b, WALL_PAD))
  const walls = diff(modsOf(a), modsOf(b), (x) => x.m.key, (x) => x.look, modBox)

  const floor = floorDiff(a.v, b.v)

  const faceBox = (v: Variant) => (x: { wallId: string; side?: 1 | -1 }, from: number, to: number) => {
    const w = v.walls.find((y) => y.id === x.wallId)
    if (!w) return null
    const [p, q] = faceSegment(w, sideOf(v, x), from, to, 0)
    return segBox(p, q, LINE_PAD, 0.25)
  }
  const textileOf = (s: PlanState) => wallTextiles(s.v).map((t) => ({ t, box: faceBox(s.v)(t, t.from, t.from + t.width) }))
  const foilOf = (s: PlanState) => s.v.foils.map((f) => ({ f, box: faceBox(s.v)(f, ...foilSpan(s.v, rules, f)) }))
  const freeOf = (s: PlanState) => s.res.production.free.map((f) => ({ f, t: s.v.textiles.find((x) => x.id === f.textileId) as FreeTextile | undefined }))
  // A free-standing run as drawn: its frame and the foot plates under it (TextileLayer)
  const freeBox = ({ f, t }: { f?: FreeFrame; t?: FreeTextile }): Box[] => {
    if (!t) return []
    const feet = f ? f.supports.map((at) => footBox(alongRun(t, at, f), t.from[1] === t.to[1], f.foot)) : []
    return [segBox(t.from, t.to, LINE_PAD), ...feet]
  }
  // A run stored as it was but built differently is a consequence, drawn as it will be, not dimmed (nextFollow.ts)
  const followIds = new Set(follows.map((f) => f.id))
  const own = (s: PlanState) => freeOf(s).filter((x) => !followIds.has(x.f.textileId))
  const runs = new Map<string, RunBoxes>()
  for (const [s, when] of [[a, 'before'], [b, 'after']] as const)
    for (const t of freeTextiles(s.v)) {
      const r = runs.get(t.id) ?? { id: t.id, boxes: { before: [], after: [] } }
      r.boxes[when] = freeBox({ t, f: s.res.production.free.find((f) => f.textileId === t.id) })
      runs.set(t.id, r)
    }
  const textile = wholeRuns(
    join(
      diff(textileOf(a), textileOf(b), (x) => x.t.id, (x) => [x.t, x.box], (x) => x.box),
      diff(foilOf(a), foilOf(b), (x) => x.f.id, (x) => [x.f, x.box], (x) => x.box),
      diff(own(a), own(b), (x) => x.f.textileId, (x) => [x.t, x.f.supports, x.f.length, x.f.pos], freeBox),
      diff(cornerPosts(a.v).map((x) => x.p), cornerPosts(b.v).map((x) => x.p), pt, pt, (p) => pointBox(p, POST_PAD)),
      // A textile door (X21) by its opening and the leaf's swing, as a door in a wall
      diff(a.res.production.doors, b.res.production.doors, (d) => `${pt(d.a)}:${pt(d.b)}`, (d) => [d.pose, d.top], (d) => doorBox(d.pose, DOOR_FEET)),
    ),
    [...runs.values()],
    followIds,
  )

  // Shelves by their board; one more in a stacked felt changes the count drawn there
  const shelfOf = (s: PlanState) => shelvesOf(s.v).map((f) => ({ f, box: shelfBox(s.v, rules, f) }))
  const pad = (bx: Box | null) => bx && { x0: bx.x0 - 0.05, y0: bx.y0 - 0.05, x1: bx.x1 + 0.05, y1: bx.y1 + 0.05 }
  const shelves = diff(shelfOf(a), shelfOf(b), (x) => x.f.id, (x) => [x.f, x.box], (x) => pad(x.box))

  const foot = RECIPES.wall.support.foot
  const beams = join(
    diff(a.res.beams.segments, b.res.beams.segments, (s) => `${pt(s.from)}-${pt(s.to)}`, (s) => s, (s) => segBox(s.from, s.to, LINE_PAD)),
    diff(a.res.posts, b.res.posts, pt, pt, (p) => pointBox(p, POST_PAD)),
    diff(a.res.wallSupports, b.res.wallSupports, (s) => pt(s.at), (s) => s, (s) => footBox(s.at, s.orientation === 'h', foot)),
  )

  const objBox = (o: Variant['objects'][number]) => {
    const f = objectFootprint(place, o)
    if (!f) return null
    const bx = footprintBox(o, f)
    return { x0: bx.x0 - 0.1, y0: bx.y0 - 0.1, x1: bx.x1 + 0.1, y1: bx.y1 + 0.1 }
  }
  const objects = diff(
    a.v.objects.map((o) => ({ o, bad: a.bad.has(o.id) })),
    b.v.objects.map((o) => ({ o, bad: b.bad.has(o.id) })),
    (x) => x.o.id,
    (x) => x,
    (x) => objBox(x.o),
  )

  const roomBox = (r: RoomAt): Box => {
    const xs = r.area.outline.map((p) => p[0])
    const ys = r.area.outline.map((p) => p[1])
    return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }
  }
  const rooms = diff(roomsOf(a.v), roomsOf(b.v), (r) => r.room.id, (r) => [r.area.outline, r.room.label], roomBox)

  return { floor, walls, textile, shelves, beams, objects, rooms }
}

/**
 * The floor by cell: a cell changes when its product, lane direction or fill does. A tile cut around a new one keeps its
 * cells, so only the new tile shows; boxes are merged along each row.
 */
function floorDiff(a: Variant, b: Variant): LayerArea {
  const cells = (v: Variant) => {
    const m = new Map<string, string>()
    for (const t of v.floor.tiles) for (let i = t.i; i < t.i + t.w; i++) for (let j = t.j; j < t.j + t.h; j++) m.set(`${i},${j}`, `${t.product}|${t.roll ?? ''}|${t.fill ?? ''}`)
    return m
  }
  const ca = cells(a)
  const cb = cells(b)
  const changed = new Map<number, number[]>()
  for (const k of new Set([...ca.keys(), ...cb.keys()])) {
    if (ca.get(k) === cb.get(k)) continue
    const [i, j] = k.split(',').map(Number)
    changed.set(j, [...(changed.get(j) ?? []), i])
  }
  const boxes: Box[] = []
  for (const [j, is] of changed) {
    is.sort((x, y) => x - y)
    let i0 = is[0]
    for (let n = 1; n <= is.length; n++) {
      if (n < is.length && is[n] === is[n - 1] + 1) continue
      boxes.push({ x0: i0 * CELL - 0.02, y0: j * CELL - 0.02, x1: (is[n - 1] + 1) * CELL + 0.02, y1: (j + 1) * CELL + 0.02 })
      if (n < is.length) i0 = is[n]
    }
  }
  return { mask: boxes, clip: boxes }
}

/** Nothing on the plan changes. */
export const unchanged = (x: Areas) => AREA_LAYERS.every((k) => !x[k].clip.length && !x[k].follow?.length)
