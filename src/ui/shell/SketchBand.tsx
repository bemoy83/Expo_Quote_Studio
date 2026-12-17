// The band at the top of Standskisse: fold buttons for the panel and the calc, the variants, and the key figures with
// the guiding sum (and how the other variants differ from it).
import { cutPieces } from '../../calc/textile/standard';
import { textileFrameOf } from '../../foga/recipes';
import { current as grunnlagNow } from '../grunnlag';
import { Copy, type LucideIcon, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, Trash2 } from 'lucide-react';
import type { CalcResult } from '../../calc/calc';
import { Button, IconButton } from '../controls';
import { count, fmt, kr, signed } from '../format';
import { frameCount, standSize, TYPE_NAME } from '../names';
import { KeyFigures } from './KeyFigures';
import { VariantTabs } from './VariantTabs';
import { useSketch, useSketchDispatch } from '../sketch';
import { EPS_EXACT } from '../../domain/geom';

/** Panel and calc can be folded away for more drawing room. */
export interface Layout {
  panel: boolean;
  calc: boolean;
}

interface Props {
  res: CalcResult;
  /** The other variants' sums, shown as a difference from this one. */
  others: { name: string; sum: number }[];
  layout: Layout;
  fold: (k: keyof Layout, open: boolean) => void;
}

export function SketchBand({ res, others, layout, fold }: Props) {
  // The variants from the sketch store (ui/sketch.ts)
  const { sketch, current } = useSketch();
  const { variants } = sketch;
  const dispatch = useSketchDispatch();
  const onSelect = (index: number) => dispatch({ type: 'select', index });
  const onDuplicate = () => dispatch({ type: 'duplicate' });
  const onRemove = () => dispatch({ type: 'remove', index: current });
  const v = variants[current];
  const k = res.keyFigures;
  return (
    <div className="band" data-band="eple">
      <div className="band-head">
        <FoldButton
          open={layout.panel}
          icons={[PanelLeftClose, PanelLeftOpen]}
          labels={['Fold inn panelet', 'Vis panelet']}
          onToggle={(o) => fold('panel', o)}
        />
        <h1>Standskisse</h1>
        <span className="band-tag">Utkast</span>
        <span className="spacer" />
        <VariantTabs variants={variants} current={current} onSelect={onSelect} />
        <Button onBand icon={Copy} disabled={variants.length >= 4} onClick={onDuplicate}>
          Ny variant
        </Button>
        {variants.length > 1 && <IconButton icon={Trash2} label={`Slett variant ${v.name}`} onBand onClick={onRemove} />}
        <span className="band-sep" />
        <FoldButton
          open={layout.calc}
          icons={[PanelRightClose, PanelRightOpen]}
          labels={['Skjul kalkylen', 'Vis kalkylen']}
          onToggle={(o) => fold('calc', o)}
        />
      </div>
      <KeyFigures
        figures={[
          { label: 'Areal', value: fmt(k.area), unit: 'm²', sub: standSize(v.stand) },
          { label: 'Åpne sider', value: String(k.openSides), sub: TYPE_NAME[v.stand.type] },
          {
            label: 'Vegg',
            value: fmt(k.wallLm, 2),
            unit: 'lm',
            sub: [wallSplit(k), k.openings ? count(k.openings, 'åpning', 'åpninger') : ''].filter(Boolean).join(' · ') || undefined,
          },
          { label: 'Takdrager', value: fmt(k.beamLm), unit: 'm', sub: beamSplit(k) },
          ...(k.textileM2 > 0 ? [{ label: 'Tekstilvegg', value: fmt(k.textileM2), unit: 'm²', sub: textileSub(res.production) }] : []),
          {
            label: 'Veiledende sum',
            value: kr(res.sum),
            unit: 'kr',
            sub: ['eks. mva.', ...others.map((o) => `${o.name} ${signed(o.sum - res.sum)}`)].join(' · '),
            short: 'eks. mva.',
            end: true,
          },
        ]}
      />
    </div>
  );
}

/** The frames, on a wall or on foot plates alike (one product, Bjørn 7.11.2026), and how many are cut (X9). */
function textileSub(p: CalcResult['production']) {
  const all = [...p.pieces, ...p.free];
  const cut = all.filter((f) => cutPieces(f.parts, textileFrameOf(grunnlagNow().rules.textile.inFrame)).length > 0).length;
  return [all.length ? frameCount(all.length) : '', cut ? `${cut} kappet` : ''].filter(Boolean).join(' · ');
}

/** Stand walls apart from inner walls, and who pays them. */
function wallSplit(k: CalcResult['keyFigures']) {
  if (!k.standWallLm || k.standWallLm === k.wallLm) return k.organiserWallLm ? 'standvegg fra arrangør' : '';
  return `${fmt(k.standWallLm, 2)} standvegg${k.organiserWallLm ? ' fra arrangør' : ''} · ${fmt(k.wallLm - k.standWallLm, 2)} inner`;
}

/** Beams the organiser invoices apart from the customer's own: drawn inner beams, and the standard beams when the
 *  exhibitor pays them. */
function beamSplit(k: CalcResult['keyFigures']) {
  const ours = k.beamLm - k.organiserBeamLm;
  if (k.organiserBeamLm) return `${fmt(k.organiserBeamLm)} fra arrangør${ours > EPS_EXACT ? ` · ${fmt(ours)} tilvalg` : ''}`;
  if (!k.innerBeamLm) return undefined;
  const standard = k.beamLm - k.innerBeamLm;
  return standard > EPS_EXACT ? `${fmt(standard)} standard · ${fmt(k.innerBeamLm)} tilvalg` : 'tilvalg';
}

/** Band toggle for the panel or the calc: muted fill while it is shown. Icons and labels are [shown, folded]. */
function FoldButton({
  open,
  icons,
  labels,
  onToggle,
}: {
  open: boolean;
  icons: [LucideIcon, LucideIcon];
  labels: [string, string];
  onToggle: (open: boolean) => void;
}) {
  const i = open ? 0 : 1;
  return <IconButton icon={icons[i]} label={labels[i]} onBand pressed={open} className="band-fold" onClick={() => onToggle(!open)} />;
}
