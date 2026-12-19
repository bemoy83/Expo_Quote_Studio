// The door leaf and its swing in the plan, the same for every door (the shared door pose, domain/doorPose.ts): a Flex
// door in a wall (WallLayer) and a textile door between two textile walls (TextileLayer, Byggeregel X21). What lies
// in the opening around it (the header panel, the textile header) each layer draws itself.
import { leafPivot, type DoorPose } from '../../../../domain/doorPose';
import type { Point } from '../../../../domain/types';
import { INK } from '../../../colors';
import { linePx, usePlanScale } from '../planScale';

export function DoorMark({ pose }: { pose: DoorPose }) {
  const sc = usePlanScale();
  const h = leafPivot(pose);
  const [ex, ey] = pose.hinge.dir;
  const n = pose.normal;
  const r = pose.leaf;
  const open: Point = [h[0] + n[0] * r, h[1] + n[1] * r];
  // The arc runs from the closed leaf (along the opening) to the open one (along n); its turn depends on both
  const cw = ex * n[1] - ey * n[0] > 0;
  return (
    <g>
      {/* The leaf as a thin filled strip, not a stroked line (Bjørn 6.12.2026: Safari may leave a straight line out
          of the dimmed preview while the pen is held) */}
      <polygon points={strip(h, open, linePx(sc, 1.4))} fill={INK} />
      <path
        d={`M${h[0] + ex * r} ${h[1] + ey * r} A${r} ${r} 0 0 ${cw ? 1 : 0} ${open[0]} ${open[1]}`}
        fill="none"
        stroke={INK}
        strokeWidth={linePx(sc, 0.6)}
        strokeDasharray={`${linePx(sc, 3)} ${linePx(sc, 3)}`}
      />
    </g>
  );
}

/** A strip `w` wide from p to q. */
function strip(p: Point, q: Point, w: number): string {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
  const [ox, oy] = [(-(q[1] - p[1]) / L) * (w / 2), ((q[0] - p[0]) / L) * (w / 2)];
  return [
    [p[0] + ox, p[1] + oy],
    [q[0] + ox, q[1] + oy],
    [q[0] - ox, q[1] - oy],
    [p[0] - ox, p[1] - oy],
  ]
    .map((x) => x.join(','))
    .join(' ');
}
