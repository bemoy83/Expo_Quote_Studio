// The links of the chosen counter of Disker og podier (Byggeregel K15): a link in the middle of each joint (a click
// parts the counter there), a broken link where a counter stands against it (a click links the two). Drawn by
// PreviewLayer in Velg and with the pen, beside the grips (Grips.tsx); a click is pointer/podiumLink.ts.
import { Link2, Unlink2 } from 'lucide-react';
import { podiumLinks } from '../../../../domain/podiumLinks';
import type { Podium, Point, Variant } from '../../../../domain/types';
import { INK, SURFACE } from '../../../colors';
import { sizePx, usePlanScale } from '../planScale';
import { useLift } from './LiftFilter';
import { EPS } from '../../../../domain/geom';

/** `hot`: the link under the pointer, filled with ink. */
export function PodiumLinks({ v, o, hot }: { v: Variant; o: Podium; hot?: Point }) {
  const sc = usePlanScale();
  const lift = useLift();
  const r = sizePx(sc, LINK.r);
  const icon = sizePx(sc, LINK.icon);
  return (
    <g>
      <defs>{lift.def}</defs>
      {podiumLinks(v, o).map((l) => {
        const on = !!hot && Math.hypot(l.at[0] - hot[0], l.at[1] - hot[1]) < EPS;
        const Icon = l.kind === 'joint' ? Link2 : Unlink2;
        return (
          <g key={`${l.kind}${l.at}`}>
            <circle cx={l.at[0]} cy={l.at[1]} r={r} fill={on ? INK : SURFACE} filter={lift.url} />
            <Icon x={l.at[0] - icon / 2} y={l.at[1] - icon / 2} width={icon} height={icon} color={on ? SURFACE : INK} strokeWidth={2.25} />
          </g>
        );
      })}
    </g>
  );
}

/** Sizes in screen px: the button's radius (22 px across), the icon. */
const LINK = { r: 11, icon: 14 } as const;
