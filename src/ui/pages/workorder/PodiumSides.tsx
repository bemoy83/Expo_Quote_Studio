// The work order's «Disker sett utenfra» (trinn 2, Byggeregler K16–K20): every side of a counter of Disker og podier
// that is more than plates, seen from outside as in its drawer but fixed, so the stand builder can build it: open
// light openings, sliding doors, shelves with their heights from the floor to the top of the rail (never CC: hard to measure, Bjørn 15.11.2026), and print and decals. Sides of plates
// only are left out.
import { counterRal } from '../../../domain/objects';
import type { Motif, Variant } from '../../../domain/types';
import { plateColor } from '../../grunnlag';
import { PodiumElevation } from '../../editor/plan/podiumDrawer/PodiumElevation';
import { podiumSidesToDraw } from './podiumSideList';

export function PodiumSides({ v, motifs = [] }: { v: Variant; motifs?: Motif[] }) {
  const sides = podiumSidesToDraw(v, motifs);
  if (!sides.length) return null;
  return (
    <section className="wo-sec wo-shelves">
      <div className="eyebrow">Disker sett utenfra</div>
      {sides.map((s) => (
        <div key={s.key} className="wo-elev-box wo-podium">
          <PodiumElevation
            parts={s.el.parts}
            length={s.el.length}
            h={s.el.h}
            title={s.title}
            fill={plateColor(counterRal(s.o))}
            prints={s.decor.prints}
            decals={s.decor.decals}
            frames={s.frames}
            motifs={motifs}
          />
        </div>
      ))}
      <p className="foot">Høyder er fra gulvet til toppen av skinnen. Åpen: ingen plate. Skyvedør: to plater i sporet. Tekstilvegg på disken tegnes utenpå.</p>
    </section>
  );
}
