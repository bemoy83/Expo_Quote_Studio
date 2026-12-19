// What lies under the pointer, in model coordinates: wall modules, faces, drawn beams, room sides, furniture and shelves. Shared
// by the pointer handlers and the plan's cursor and hover previews.
import { innerBeamAt } from '../../../../domain/innerBeams';
import { objectBoxes } from '../../../../domain/objects';
import { podiumLinks } from '../../../../domain/podiumLinks';
import { roomById } from '../../../../domain/areas';
import { nearestSide } from '../../../../domain/outline';
import { shelfBox, shelvesOf } from '../../../../domain/shelves/model';
import { faceAt } from '../../../../domain/faces';
import { moduleAt as moduleOf, offsetAlong } from '../../../../domain/grid';
import type { Point, Variant } from '../../../../domain/types';
import type { BuiltModule } from '../../../../domain/walls';
import { current } from '../../../grunnlag';
import { sizePx, type PlanScale } from '../planScale';
import { wallWidth } from '../planStyle';
import { distToSegment } from '../geometry';
import type { FaceHit } from '../layers/Previews';
import { gripsOf, type PlanGrip } from '../grips';
import type { PlanSelection } from '../selection';
import type { P } from './types';

/** How near a grip of what is chosen (plan/grips.ts) the pointer takes hold of it, screen px: a finger's width across. */
export const GRIP_HIT_PX = 16;

/** Half the wall's own band across its line in Velg, screen px at least: wide enough for a finger between two textiles. */
const WALL_BAND_PX = 5;

/**
 * `scale`: the plan's scale as of this render, for the bands measured in screen px. A getter, as the plan learns its
 * scale only after the pointer hook has given it its svg.
 */
export function planHits(v: Variant, mods: BuiltModule[], selection: PlanSelection, scale?: () => PlanScale | undefined) {
  const { width: W, depth: D } = v.stand;
  /** On the stand, or just outside its edge (where its edge walls are drawn). */
  const onStand = (q: P) => q.x > -0.4 && q.y > -0.4 && q.x < W + 0.4 && q.y < D + 0.4;
  const moduleAt = (q: P, within = 0.3): BuiltModule | null => {
    let best: BuiltModule | null = null;
    let bd = within;
    for (const m of mods) {
      const d = distToSegment(q, m.a, m.b);
      if (d < bd) {
        bd = d;
        best = m;
      }
    }
    return best;
  };
  /** A drawn takdrager under the pointer, unless a wall is closer (a beam can end on a wall). */
  const beamAt = (q: P) => (moduleAt(q, 0.12) ? undefined : innerBeamAt(v, q));

  /** The wall face under the pointer. */
  const faceHit = (q: P, within = 0.4): FaceHit | null => {
    const m = moduleAt(q, within);
    if (!m) return null;
    const w = v.walls.find((x) => x.id === m.wallId)!;
    const t = offsetAlong(w, q);
    return { w, s: faceAt(v, w, q), t, module: moduleOf(w, t) };
  };

  /**
   * On the wall's own band (Velg, docs/pille-og-skuff.md, Klikkregler): across a wall with textile walls on its faces the middle picks the
   * wall and the strip outside each face the textile there. The band is the wall as drawn, at least 2 × WALL_BAND_PX.
   */
  const onWallBand = (q: P, m: BuiltModule) => {
    const sc = scale?.();
    const half = sc ? Math.max(wallWidth(sc) / 2 + sizePx(sc, 1), sizePx(sc, WALL_BAND_PX)) : 0.05;
    return distToSegment(q, m.a, m.b) <= half;
  };

  /** The side of a room under the pointer: its own walls always, any side of the selected room. */
  /** A side of the selected room under the pointer (R8: anywhere along it takes its grip). */
  const roomEdgeAt = (q: P): { id: string; side: number } | null => {
    const sel = roomById(v, selection.roomId);
    const side = sel && nearestSide(sel.area.outline, q.x, q.y, 0.2);
    return sel && side !== undefined ? { id: sel.room.id, side } : null;
  };

  const objectAt = (q: P) =>
    // By what it covers: the open corner of an L is floor
    [...v.objects].reverse().find((o) => objectBoxes(current().place, o).some((b) => q.x >= b.x0 && q.x <= b.x1 && q.y >= b.y0 && q.y <= b.y1));

  /** A shelf under the pointer, by its board; of shelves stacked in one felt, the lowest (the drawer has the rest). */
  const shelfAt = (q: P) =>
    shelvesOf(v)
      .filter((f) => {
        const b = shelfBox(v, current().rules, f);
        return !!b && q.x >= b.x0 && q.x <= b.x1 && q.y >= b.y0 && q.y <= b.y1;
      })
      .sort((a, b) => a.y - b.y)[0];

  const chosenPodium = () => {
    const o = selection.objectId ? v.objects.find((x) => x.id === selection.objectId) : undefined;
    return o?.sections ? o : undefined;
  };
  const gripReach = () => {
    const sc = scale?.();
    return sc ? sizePx(sc, GRIP_HIT_PX) : 0.15;
  };

  /** Of things drawn at `at`, the one nearest q within a grip's reach. */
  const nearest = <T extends { at: Point }>(items: T[], q: P): T | null => {
    let bd = gripReach();
    let best: T | null = null;
    for (const x of items) {
      const d = Math.hypot(q.x - x.at[0], q.y - x.at[1]);
      if (d < bd) [bd, best] = [d, x];
    }
    return best;
  };

  /** A link of the chosen counter of Disker og podier under the pointer (Byggeregel K15), the nearest, with the counter. */
  const podiumLinkAt = (q: P) => {
    const o = chosenPodium();
    const l = o ? nearest(podiumLinks(v, o), q) : null;
    return l && o ? { ...l, o } : null;
  };

  /** The grips of what is chosen (plan/grips.ts), but none where a link of the chosen counter stands (K15: the link
   *  comes first). */
  const grips = (): PlanGrip[] => {
    const o = chosenPodium();
    const links = o ? podiumLinks(v, o) : [];
    const reach = gripReach();
    return gripsOf(v, selection).filter((g) => !links.some((l) => Math.hypot(l.at[0] - g.at[0], l.at[1] - g.at[1]) < reach));
  };

  /** The grip of what is chosen under the pointer, the nearest; a link there comes first (K15). */
  const gripAt = (q: P) => (podiumLinkAt(q) ? null : nearest(grips(), q));

  return { onStand, moduleAt, beamAt, faceHit, onWallBand, roomEdgeAt, objectAt, shelfAt, grips, gripAt, podiumLinkAt };
}

export type PlanHits = ReturnType<typeof planHits>;
