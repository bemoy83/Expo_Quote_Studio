// How each end of a free-standing textile wall is built (plan «Tekstilmotoren fra grunnen», step 1, Bjørn 8.12.2026):
// one place that reads what the drawn end meets and says what stands there and where the frame ends. Before this the
// same question was answered in four places (freeTrims, freeFrames, runFrame's corners, heldEnds), and the plan's pill
// asked it without the walls, so it showed other lengths than the calc. The profile at the end comes from the profile
// library (foga/nodes.ts): a 43TX upright at a free end and at a door's jamb, a 92LTX in a corner (X7), a 194 where it
// is chosen or a door needs it (X23). Byggeregler X2, X7, X8, X11, X21, X23.
import { nodeReach } from '../../foga/nodes';
import { RECIPES, minLength } from '../../foga/recipes';
import { supportPoints } from './free';
import { SYSTEM } from '../../foga/system';
import type { ProfileName } from '../../foga/profiles';
import { cornerEnds } from '../../domain/textile/corners';
import { doorEnds, ownPosts } from '../../domain/textile/door';
import { postEnds, postNode } from '../../domain/textile/posts';
import { builtEnds, freeTextiles } from '../../domain/textile/mounts';
import { runDirection, runLength } from '../../domain/textile/free';
import { textileOffset } from '../../domain/textile/inFrame';
import { onSpan, wallDirection } from '../../domain/grid';
import { builtModules } from '../../domain/walls';
import type { Point, Textile, Variant, Wall } from '../../domain/types';
import type { Rules } from '../../rules/rules';
import { frameInset } from './common';
import type { PlacedFrame } from './placement';

const EPS = 1e-6;

/** What stands at an end of a free-standing frame. */
export type EndKind =
  /** Its own 43TX upright, half the side deduction and the air in from the drawn point (X8). */
  | 'free'
  /** A 92LTX shared with the run meeting it at a right angle; the frame runs to the corner point (X7). */
  | 'corner'
  /** A 194; the frame ends against its face (X23). */
  | 'post'
  /** A door's jamb: the end upright centred on the drawn point, the frame half a profile past it (X21). */
  | 'jamb'
  /** Up against a system wall or a frame on it: it only stands there, stopped where their volume begins (X11, F1). */
  | 'stop';

export interface RunEnd {
  kind: EndKind;
  /** The profile standing at the end: the run's own upright, or the post it shares. None when it only stands against. */
  profile: ProfileName | null;
  /** How far in from the drawn point the frame ends, m; negative where it reaches past it (a jamb). */
  trim: number;
  /** 92LTX: the way the other run leaves the corner, which tells the inner face from the outer (X7). */
  away?: Point;
  /** Held there, so a rail splice cannot be threaded on (X9): a corner, a post, a wall or a frame, a stand wall line. */
  held: boolean;
  /** Counted as a support by the foot plate rule, as a corner post is (X8): a 92LTX, a 194, a door's jamb in a corner. */
  braced: boolean;
  /** A 194: how many runs end at it, who share its cost (X23). */
  shared?: number;
}

export interface RunEnds {
  from: RunEnd;
  to: RunEnd;
}

/**
 * Every free-standing run's two ends as they are built. `frames`: the frames on walls where they stand (placement.ts),
 * so an end up against one stops at its face. Read from the rules, so a changed side or air moves the free ends too.
 */
export function runEnds(v: Variant, rules: Rules, frames: readonly PlacedFrame[]): Map<string, RunEnds> {
  const out = new Map<string, RunEnds>();
  const gap = frameInset(rules.textile.inFrame) / 1000;
  // Up against a frame on a wall: its face, half a post plus a frame depth out from the wall line
  const reach = textileOffset(rules) + rules.textile.depth / 2;
  // Up against the wall itself: its posts' and adjustable feet's face, half a post
  const post = rules.wall.post / 2;
  const mods = builtModules(v);
  const stopAt = (p: Point, away: Point, slack = 0): number => {
    for (const f of frames) {
      const [dx, dy] = wallDirection(f.w);
      const rx = p[0] - f.w.from[0];
      const ry = p[1] - f.w.from[1];
      // On the wall line, inside the frame's length, and the run leaving toward the frame's face
      if (Math.abs(rx * dy - ry * dx) > EPS) continue;
      const along = rx * dx + ry * dy;
      if (along < f.lo - slack - EPS || along > f.hi + slack + EPS) continue;
      const n: Point = [-dy * f.side, dx * f.side];
      if (away[0] * n[0] + away[1] * n[1] <= EPS) continue;
      return reach;
    }
    return mods.some((m) => onSpan(m.a, m.b, p)) ? post : 0;
  };
  // Byggeregel X24: at a loose end one frame stands against the other's face, half a frame depth from its centre line
  const half = rules.textile.depth / 2;
  const runs = freeTextiles(v);
  const own = ownPosts(v);
  const feet = RECIPES.textileFrame.feet;
  const footOf = (len: number) => (len * 1000 < minLength(feet.support) - 1e-6 ? feet.smallFoot : feet.foot);
  /** Branches standing against a wall running through, to clear of its plates once its ends are known. */
  const tees: { id: string; e: 'from' | 'to'; through: string; p: Point }[] = [];
  const loose = (t: Textile, e: 'from' | 'to', away: Point): RunEnd | null => {
    if (!t.loose?.includes(e)) return null;
    const p = t[e];
    // A door's own 194 there (the door stands free on foot plates): the frame stops against its face
    if (own.some((q) => Math.abs(q[0] - p[0]) < 1e-4 && Math.abs(q[1] - p[1]) < 1e-4)) return { kind: 'stop', profile: null, trim: postFace(), held: true, braced: false };
    for (const o of runs) {
      if (o.id === t.id) continue;
      const u = runDirection(o);
      if (Math.abs(u[0] * away[0] + u[1] * away[1]) > EPS) continue;
      const rx = p[0] - o.from[0];
      const ry = p[1] - o.from[1];
      if (Math.abs(rx * u[1] - ry * u[0]) > EPS) continue;
      const a = rx * u[0] + ry * u[1];
      const L = runLength(o);
      if (a < -EPS || a > L + EPS) continue;
      // In a corner (end to end) the shorter stands against the longer (on equal ones the one along x stands); in a T
      // the branch stands against the wall running through. A foot plate holds only the frame it is fastened to (Bjørn
      // 9.12.2026), so the one standing against stops where its plates are clear of the other's (F2)
      const corner = a < EPS || a > L - EPS;
      const mine = runLength(t);
      // Only this end let go (the frame chosen to yield, «Løsne» on it): it yields
      const theirs = (o.loose ?? []).some((x) => Math.abs(o[x][0] - p[0]) < EPS && Math.abs(o[x][1] - p[1]) < EPS);
      const yields = !corner || !theirs || mine < L - EPS || (Math.abs(mine - L) < EPS && Math.abs(away[0]) < EPS);
      if (!yields) return { kind: 'free', profile: SYSTEM.frame, trim: gap, held: false, braced: false };
      if (!corner) tees.push({ id: t.id, e, through: o.id, p });
      // The other's free end has a plate right at it: clear of its width
      return { kind: 'stop', profile: null, trim: corner ? Math.max(half, footOf(L).across / 2000) : half, held: true, braced: false };
    }
    // Against a frame on a wall it meets at its end or middle, or the wall itself
    const stop = stopAt(p, away, gap);
    return stop > 0 ? { kind: 'stop', profile: null, trim: stop, held: true, braced: false } : null;
  };
  const corners = cornerEnds(v);
  const jambs = doorEnds(v);
  const built = builtEnds(v);
  for (const t of freeTextiles(v)) {
    const [dx, dy] = runDirection(t);
    const k = corners.get(t.id);
    const j = jambs.get(t.id);
    const p = postEnds(v, t);
    const cuts = endCuts(v, rules, t);
    const end = (e: 'from' | 'to', away: Point): RunEnd => {
      const onStandLine = v.walls.some((w) => onWallLine(w, t[e]));
      const l = loose(t, e, away);
      if (l) return l;
      if (p[e] > 0) return { kind: 'post', profile: '194', trim: cuts[e], held: true, braced: true, shared: p[e] };
      if (k?.[e]) return { kind: 'corner', profile: SYSTEM.cornerPost, trim: 0, away: k[e], held: true, braced: true };
      if (j?.[e]) return { kind: 'jamb', profile: SYSTEM.frame, trim: j.trim[e], held: onStandLine, braced: !!j.corner[e] };
      const stop = stopAt(t[e], away);
      if (stop > 0) return { kind: 'stop', profile: null, trim: stop, held: true, braced: false };
      return { kind: 'free', profile: SYSTEM.frame, trim: gap, held: onStandLine, braced: false };
    };
    const ends = { from: end('from', [dx, dy]), to: end('to', [-dx, -dy]) };
    // A run with no length left between its ends is drawn as it is (it cannot stand: free.ts refuses it)
    if (runLength(built.get(t.id) ?? t) - ends.from.trim - ends.to.trim <= EPS) {
      ends.from = { ...ends.from, trim: 0 };
      ends.to = { ...ends.to, trim: 0 };
    }
    out.set(t.id, ends);
  }
  // A branch standing against a wall running through moves off where that wall has a plate at the point (F2)
  for (const x of tees) {
    const o = runs.find((r) => r.id === x.through);
    const te = out.get(x.id);
    const oe = out.get(x.through);
    const t = runs.find((r) => r.id === x.id);
    if (!o || !te || !oe || !t) continue;
    const b = built.get(o.id) ?? o;
    const len = runLength(b) - oe.from.trim - oe.to.trim;
    const plate = footOf(len);
    const supported = { from: oe.from.kind === 'corner' || oe.from.braced, to: oe.to.kind === 'corner' || oe.to.braced };
    const at = supportPoints(Math.round(len * 1000), feet.support, supported, plate.along / 2);
    const [ux, uy] = runDirection(o);
    const a = ((x.p[0] - b.from[0]) * ux + (x.p[1] - b.from[1]) * uy - oe.from.trim) * 1000;
    const mine = footOf(runLength(t)).across / 2;
    if (at.some((s) => Math.abs(s - a) < plate.along / 2 + mine - 1e-6)) te[x.e] = { ...te[x.e], trim: Math.max(te[x.e].trim, plate.across / 2000) };
  }
  return out;
}

/** From a 194's centre to its face, toward a frame ending against it, m (X23). */
export const postFace = () => nodeReach({ profile: '194', turns: 0 }, [1, 0]) / 1000;

/**
 * Byggeregel X23: how far each end of run t moves in from where it is stored to stand against a 194's face, m (0 where
 * no 194 stands at the end). The post stands on the node of the runs' centre lines (posts.ts), so a run drawn to a frame
 * on a wall reaches past the wall's line to it, and the frame's end reaches to it; both stop half a profile short.
 */
export function endCuts(v: Variant, _rules: Rules, t: Pick<Textile, 'id' | 'from' | 'to'>): { from: number; to: number } {
  const [dx, dy] = runDirection(t);
  // From where the run is built (a door drawn to a wall moves it back, X23), else where it is stored
  const b = builtEnds(v).get(t.id) ?? t;
  const cut = (e: 'from' | 'to') => {
    const n = postNode(v, t, e);
    if (!n) return 0;
    const sign = e === 'from' ? 1 : -1;
    return Math.round(((n[0] - b[e][0]) * dx * sign + (n[1] - b[e][1]) * dy * sign + postFace()) * 1e6) / 1e6;
  };
  return { from: cut('from'), to: cut('to') };
}

/** A point on a wall line, ends included: a frame end there has no room to thread a splice. */
function onWallLine(w: Wall, p: Point): boolean {
  const [ax, ay] = w.from;
  const [bx, by] = w.to;
  const len = Math.hypot(bx - ax, by - ay);
  if (!len) return false;
  const cross = ((bx - ax) * (p[1] - ay) - (by - ay) * (p[0] - ax)) / len;
  const along = ((bx - ax) * (p[0] - ax) + (by - ay) * (p[1] - ay)) / len;
  return Math.abs(cross) < EPS && along > -EPS && along < len + EPS;
}
