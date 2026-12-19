// The building blocks of every quick pill and selection pill (docs/pille-og-skuff.md, Hurtigvalget etter funksjon: one pattern for every tool): name
// first, then what the pen draws, its look, its sizes and «…». A setting that does not apply is grey where it always is.
import { Ellipsis, PaintBucket, Ruler, Scissors } from 'lucide-react';
import type { ReactNode } from 'react';
import { useFine } from '../../fine';
import type { Motif } from '../../../../domain/types';
import type { Swatch } from '../swatches';
import { MOTIFS } from './limits';
import { quickHeights } from '../../../../domain/textile/limits';
import { wallHeight } from '../../../../rules/rules';
import { useGrunnlag } from '../../../grunnlag';
import { EPS } from '../../../../domain/geom';

export function QName({ name, meta }: { name: string; meta?: string }) {
  return (
    <span className="q-name">
      <span className="q-name-main">{name}</span>
      {meta && <span className="q-name-meta num">{meta}</span>}
    </span>
  );
}

/**
 * The colours of a pen and its paint bucket right after them (docs/pille-og-skuff.md, Hurtigvalget etter funksjon): the same row on the wall, floor and
 * counter pill, the bucket filling the whole stand with the chosen colour.
 */
export function Palette({ swatches, fill, onFill }: { swatches: Swatch[]; fill: string; onFill: () => void }) {
  return (
    <>
      {swatches.map(({ key, ...x }) => (
        <Sw key={key} {...x} />
      ))}
      <QBtn title={fill} label="Fyll" onClick={onFill}>
        <PaintBucket size={15} />
      </QBtn>
    </>
  );
}

/**
 * The motifs on a pill, the same row on the dock's Profilering pens and on every selection pill (wall, frame, decal,
 * textile): the newest of the library (the customer's own come last), and the one chosen. Tapping the one chosen does
 * nothing (the same motif again does nothing, V16).
 */
export function MotifRow({ motifs, on, onPick }: { motifs: Motif[]; on: (id: string) => boolean; onPick: (id: string) => void }) {
  return (
    <>
      {motifs
        .filter((m, i) => i >= motifs.length - MOTIFS || on(m.id))
        .map((m) => (
          <button key={m.id} type="button" className="q-motif" aria-pressed={on(m.id)} title={`Motiv: ${m.name}`} onClick={() => !on(m.id) && onPick(m.id)}>
            <img src={m.src} alt={m.name} draggable={false} />
          </button>
        ))}
    </>
  );
}

/** A colour as a square swatch, chosen = an ink ring inside it (dock quick picks, stand popover). */
export function Sw({ color, title, on, onClick }: { color?: string; title: string; on: boolean; onClick: () => void }) {
  return <button type="button" className="q-sw" aria-pressed={on} title={title} aria-label={title} style={{ background: color }} onClick={onClick} />;
}

/** A pill button. `on` marks the tool in hand (ink, like the dock); with `setting` it marks a chosen setting instead
 *  (`--chosen`, like every other choice on a surface). docs/pille-og-skuff.md, Pennene ser like ut: only drawing tools get ink. */
export function QBtn({
  on,
  setting,
  disabled,
  title,
  label,
  onClick,
  children,
}: {
  on?: boolean;
  setting?: boolean;
  /** Does not apply to what is in hand: grey, where it always is (docs/pille-og-skuff.md, Hurtigvalget etter funksjon). */
  disabled?: boolean;
  title: string;
  label?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={setting ? 'q-btn q-set' : 'q-btn'}
      aria-pressed={on}
      disabled={disabled}
      title={title}
      aria-label={label}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/** «Fin», the one switch for the whole app (ui/editor/fine.tsx), Shift held for touch (docs/pille-og-skuff.md, Pennene ser like ut). `title`: what it
 *  does on and off here; `off`: what is in hand has no finer step, so it is not shown (what does
 *  not apply is hidden, as a rule). */
export function FinBtn({ off, title, children }: { off?: boolean; title: { on: string; off: string }; children?: ReactNode }) {
  const { fine, setFine } = useFine();
  if (off) return null;
  return (
    <QBtn on={fine} setting title={fine ? title.on : title.off} label="Fin" onClick={() => setFine(!fine)}>
      {children ?? <Ruler size={15} />}
      Fin
    </QBtn>
  );
}

/** «Fri» (ui/editor/fine.tsx), Alt (Option) held for touch: any length in 10 mm, a cut; Fin goes off with it. Only beside
 *  what is cut to the length wanted (X9: a textile wall). */
export function FriBtn({ title }: { title: { on: string; off: string } }) {
  const { free, setFree } = useFine();
  return (
    <QBtn on={free} setting title={free ? title.on : title.off} label="Fri" onClick={() => setFree(!free)}>
      <Scissors size={15} />
      Fri
    </QBtn>
  );
}

/** How a textile wall is drawn or stretched (Byggeregel X9): whole metres, «Fin» on the standard
 *  lengths, «Fri» any length as a cut. `what`: the pen draws, or the chosen one's ends are dragged. */
export function TextileSteps({ what }: { what: 'draw' | 'drag' | 'door' | 'room' }) {
  // A room of textile walls (X22, R8): its sides and corners in 250 or 10 mm
  if (what === 'room')
    return (
      <>
        <FinBtn
          title={{ on: 'Fin · flytt og strekk rommet i 250 · trykk for hele meter igjen', off: 'Fin · flytt sidene og hjørnene i 250 · på desktop også Shift' }}
        />
        <FriBtn
          title={{ on: 'Fri · sidene i 10 mm · trykk for hele meter igjen', off: 'Fri · flytt sidene og hjørnene i 10 mm · på desktop også Alt (Option)' }}
        />
      </>
    );
  if (what === 'door')
    return (
      <>
        <FinBtn
          title={{
            on: 'Fin · døra i 250-steg langs veggen · trykk for hele meter igjen',
            off: 'Fin · sett døra i 250-steg langs veggen · på desktop også Shift',
          }}
        />
        <FriBtn
          title={{
            on: 'Fri · døra der du klikker, 10 mm · trykk for hele meter igjen',
            off: 'Fri · sett døra der du klikker, 10 mm · på desktop også Alt (Option)',
          }}
        />
      </>
    );
  const verb = what === 'draw' ? 'tegn tekstilvegg' : 'dra endene';
  return (
    <>
      <FinBtn
        title={{
          on: 'Fin · standardlengder, ikke kapp · trykk for hele meter igjen',
          off: `Fin · ${verb} i standardlengder (460, 540, 960, 1040 …), ikke kapp · på desktop også Shift`,
        }}
      />
      <FriBtn
        title={{
          on: 'Fri · fri lengde i 10 mm, blir kapp · trykk for hele meter igjen',
          off: `Fri · ${verb} i fri lengde, 10 mm, blir kapp · på desktop også Alt (Option)`,
        }}
      />
    </>
  );
}

/** Byggeregler X14, X18: the standard heights of a textile wall as quick picks on the textile pen (2540 … 4540, from
 *  the rules), the one `value` (m; none = the full frame) chosen. */
export function TextileHeights({ value, onPick }: { value: number | undefined; onPick: (height: number | undefined) => void }) {
  const { rules } = useGrunnlag();
  const full = wallHeight();
  const now = value ?? full;
  return (
    <>
      {quickHeights(rules).map((h) => (
        <QBtn
          key={h}
          on={Math.abs(h - now) < EPS}
          setting
          title={`Høyde ${Math.round(h * 1000)} mm · tegn tekstilvegg i denne høyden`}
          label={`Høyde ${Math.round(h * 1000)}`}
          onClick={() => onPick(Math.abs(h - full) < EPS ? undefined : h)}
        >
          {Math.round(h * 1000)}
        </QBtn>
      ))}
    </>
  );
}

export const Sep = () => <span className="q-sep" aria-hidden />;

/** A shelf on its two brackets, seen from the front. */
export function ShelfIcon({ size = 15 }: { size?: number }) {
  return (
    <svg viewBox="-1 -1 2 2" width={size} height={size} aria-hidden fill="none" stroke="currentColor" strokeWidth=".14" strokeLinecap="round">
      <path d="M-.85 -.1 H.85 M-.7 -.1 V.45 M.7 -.1 V.45" />
    </svg>
  );
}

export function BeamIcon({ size = 15 }: { size?: number }) {
  return (
    <svg viewBox="-1 -1 2 2" width={size} height={size} aria-hidden>
      <path d="M-.9 0 H.9" stroke="currentColor" strokeWidth=".16" strokeDasharray=".3 .15" />
    </svg>
  );
}

/** «…»: opens the catalog in the left rail on the tool's tab, never a menu by the pill (docs/pille-og-skuff.md, Hurtigvalget etter funksjon). */
export function More({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="q-btn q-more" title="Alle valg i panelet" aria-label="Alle valg i panelet" onClick={onClick}>
      <Ellipsis size={15} />
    </button>
  );
}
