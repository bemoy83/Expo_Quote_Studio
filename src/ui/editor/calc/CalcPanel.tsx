import { ChevronDown, ChevronRight, FileText } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Discount } from '../../../domain/types';
import { discountName } from '../../../pricing/discount';
import type { CalcLine, CalcResult } from '../../../calc/calc';
import { groupItems, mainGroupOf } from '../../../catalog/groups';
import type { BomLine } from '../../../calc/bom/engine';
import { LAYER_COLOR } from '../../colors';
import { Button, FlatChoice } from '../../controls';
import { dgTarget } from '../../../pricing/target';
import { useGrunnlag } from '../../grunnlag';
import type { Positioned, Positions } from '../../../calc/positions';
import { articleKey, marksOf, type Chosen } from './link';
import { LineTrace } from './Trace';
import {
  arrange,
  AUDIENCE,
  compare,
  filters,
  compareKey,
  SORTS,
  VIEWS,
  type Audience,
  type CalcFilter,
  type CalcSort,
  type Comparison,
  type ShownLine,
} from './view';
import { fmt, kr } from '../../format';
import { DiscountField } from './DiscountField';
import { against, pct, signed } from './figures';
import { Internal, Margin } from './Margin';
import type { Highlight } from '../tools';

// The kalkyle beside the sketch, condensed for the seller (docs/prismodell.md §5, forslag A): one row per group with its share
// of the sum, groups closed until tapped, one row per line (a tap shows the rest and «Slik er det regnet»), warnings as
// filters at the top, the organiser's lines as one row outside the sum, and the internal numbers folded under the sum.
// What each user sees, and the order of the lines, come from view.ts. The seller can give a discount under the sum and
// compare with another variant of the sketch. What is chosen in the plan opens its group and marks its lines; a line
// hovered or open marks what it prices in the plan, never choosing it (link.ts; docs/prismodell.md §5).

/** Plan layer of a subgroup or main group id (catalog/groups.ts). */
const LAYER: Record<string, Highlight> = {
  'vegg.takdrager': 'beams',
  'vegg.dorer': 'openings',
  'prof.tekstil': 'textile',
  'prof.folie': 'foil',
  vegg: 'walls',
  gulv: 'floor',
  prof: 'textile',
  tjen: null,
};
const layerOf = (id: string): Highlight => (id in LAYER ? LAYER[id] : id.includes('.') ? layerOf(id.split('.')[0]) : 'objects');

const DOT: Partial<Record<string, string>> = LAYER_COLOR;
const dotOf = (id: string) => {
  const layer = layerOf(id);
  const c = layer ? DOT[layer] : undefined;
  return c ? { background: c, borderRadius: '50%' } : undefined;
};

export function CalcPanel({
  res,
  name,
  onHover,
  onQuote,
  others = [],
  discount,
  onDiscountStart,
  onDiscount,
  pos,
  chosen = null,
  onMark,
  audience = AUDIENCE,
}: {
  res: CalcResult;
  name: string;
  onHover: (h: Highlight) => void;
  onQuote: () => void;
  /** The sketch's other variants, to compare with. */
  others?: { name: string; res: CalcResult }[];
  /** The variant's discount as set, and setting it (none when the panel only shows it). */
  discount?: Discount;
  onDiscountStart?: () => void;
  onDiscount?: (d: Discount | undefined) => void;
  /** Position numbers of the variant: what each line prices in the plan. */
  pos?: Positions;
  /** What is chosen in the plan, in the kalkyle. */
  chosen?: Chosen | null;
  /** Marks in the plan what the line hovered or open prices. */
  onMark?: (marks: readonly Positioned[]) => void;
  audience?: Audience;
}) {
  const { catalog, pricing, rules } = useGrunnlag();
  const view = VIEWS[audience];
  const [vsName, setVs] = useState<string | null>(null);
  const other = view.compare ? others.find((o) => o.name === vsName) : undefined;
  const vs = other ? compare(res.groups, res.sum, { name: other.name, groups: other.res.groups, sum: other.res.sum }) : null;
  const [sort, setSort] = useState<CalcSort>('gruppe');
  const [filter, setFilter] = useState<CalcFilter>(null);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const toggle = (id: string) => setOpen((o) => new Set(o.has(id) ? [...o].filter((x) => x !== id) : [...o, id]));

  // Plan → kalkyle: a new choice opens its group and brings its first line into view
  const scroll = useRef<HTMLDivElement>(null);
  const chosenSig = chosen ? `${chosen.group}|${[...chosen.keys].join(',')}` : '';
  useEffect(() => {
    if (!chosen?.group) return;
    const g = chosen.group;
    setOpen((o) => (o.has(g) ? o : new Set([...o, g])));
    const raf = requestAnimationFrame(() => scroll.current?.querySelector('.cl.chosen, .cg.chosen')?.scrollIntoView({ block: 'nearest' }));
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosenSig]);
  const isChosen = (l: CalcLine) => !!chosen?.keys.has(articleKey(l, catalog));

  // Kalkyle → plan: the line hovered, else the one last opened, marks what it prices; a line nothing drawn has a number
  // on lights its layer, as before
  const [hoverLine, setHoverLine] = useState<CalcLine | null>(null);
  const [openLine, setOpenLine] = useState<CalcLine | null>(null);
  const active = hoverLine ?? openLine;
  useEffect(() => {
    const m = active && pos ? marksOf(active, pos, catalog) : [];
    onMark?.(m);
    if (active) onHover(m.length ? null : layerOf(active.group));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, pos, catalog]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => onMark?.([]), []);
  const lineEvents = {
    onEnter: (l: CalcLine) => setHoverLine(l),
    onOpen: (l: CalcLine, o: boolean) => setOpenLine((x) => (o ? l : x && articleKey(x, catalog) === articleKey(l, catalog) ? null : x)),
  };
  const lines = res.groups.flatMap((g) => g.lines);
  const count = { plassholder: lines.filter(filters.plassholder).length, utenKost: lines.filter(filters.utenKost).length };
  const shown = arrange(res.groups, sort, view.warnings ? filter : null);
  // Level 2: the Foga articles behind each main group, the same as on the picking list. Quantities only.
  const articles = res.bom.lines;
  return (
    <aside className="calc" aria-label="Veiledende kalkyle">
      <div className="calc-head">
        <h2 className="spacer">Kalkyle</h2>
        <span className="band-tag">{name}</span>
      </div>
      {(view.sort || view.warnings) && (
        <div className="calc-tools">
          {view.sort && <FlatChoice label="Sorter" options={SORTS} value={sort} onChange={setSort} />}
          {view.compare && others.length > 0 && (
            <div className="calc-chips" role="group" aria-label="Sammenlign med variant">
              {others.map((o) => (
                <button
                  key={o.name}
                  type="button"
                  className="calc-vs"
                  aria-pressed={o.name === vsName}
                  title={`Sammenlign med variant ${o.name}: + er dyrere enn ${o.name}`}
                  onClick={() => setVs(o.name === vsName ? null : o.name)}
                >
                  Mot {o.name}
                </button>
              ))}
            </div>
          )}
          {view.warnings && (
            <div className="calc-chips">
              <Chip
                n={count.plassholder}
                one="plassholderpris"
                many="plassholderpriser"
                on={filter === 'plassholder'}
                onClick={() => setFilter(filter === 'plassholder' ? null : 'plassholder')}
              />
              <Chip
                n={count.utenKost}
                one="linje uten kost"
                many="linjer uten kost"
                on={filter === 'utenKost'}
                onClick={() => setFilter(filter === 'utenKost' ? null : 'utenKost')}
              />
            </div>
          )}
        </div>
      )}
      <div
        className="calc-scroll"
        ref={scroll}
        onMouseLeave={() => {
          setHoverLine(null);
          onHover(null);
        }}
      >
        {shown.kind === 'groups' ? (
          shown.groups.map((g) => {
            // A filter opens every group it leaves, so what it found is in view
            const isOpen = !!filter || open.has(g.id);
            const target = view.cost ? dgTarget(res.groups.find((x) => x.id === g.id)!.lines, pricing.items) : null;
            return (
              <section key={g.id} className={`cg${isOpen ? ' open' : ''}${chosen?.group === g.id && !chosen.keys.size ? ' chosen' : ''}`}>
                <Head
                  open={isOpen}
                  onToggle={() => toggle(g.id)}
                  onHover={() => onHover(layerOf(g.id))}
                  dot={dotOf(g.id)}
                  name={g.name}
                  warn={target?.below ? `DG ${against(target).dg} % · mål ${against(target).target} %` : undefined}
                  sum={g.sum}
                  share={g.share}
                  diff={vs?.groups.get(g.id)}
                />
                {isOpen && (
                  <>
                    {g.lines.map((x, i) => (
                      <Line
                        key={x.line.artnr + x.line.name + i}
                        x={x}
                        cost={view.cost}
                        {...lineEvents}
                        chosen={isChosen(x.line)}
                        diff={vs?.lines.get(compareKey(x.line))}
                      />
                    ))}
                    {vs && !filter && <OnlyIn vs={vs} lines={vs.missingLines.get(g.id) ?? []} />}
                    {view.articles && !filter && <Articles lines={articles.filter((a) => mainGroupOf(a.group) === g.id)} />}
                  </>
                )}
              </section>
            );
          })
        ) : (
          <section className="cg flat">
            {shown.lines.map((x, i) => (
              <Line
                key={x.line.artnr + x.line.name + i}
                x={x}
                cost={view.cost}
                {...lineEvents}
                chosen={isChosen(x.line)}
                dot
                share
                diff={vs?.lines.get(compareKey(x.line))}
              />
            ))}
          </section>
        )}
        {vs &&
          !filter &&
          shown.kind === 'groups' &&
          vs.missingGroups.map((g) => (
            <section key={g.id} className="cg only">
              <Head open={false} onHover={() => onHover(layerOf(g.id))} dot={dotOf(g.id)} name={g.name} note={`bare i ${vs.name}`} sum={0} diff={-g.sum} />
            </section>
          ))}
        {(shown.kind === 'groups' ? !shown.groups.length : !shown.lines.length) && <p className="cg-note calc-empty">Ingen linjer ennå.</p>}
        {view.organiser && res.organiser.lines.length > 0 && !filter && (
          <Organiser res={res} open={open.has('arrangør')} onToggle={() => toggle('arrangør')} cost={view.cost} onHover={onHover} />
        )}
      </div>
      <div className="calc-foot">
        {view.discount === 'edit' && onDiscount ? (
          <DiscountField d={discount} kr={res.discount} onStart={onDiscountStart} onChange={onDiscount} />
        ) : (
          res.discount > 0 && (
            <div className="calc-discount">
              <span className="lbl">{discountName(discount)}</span>
              <span className="num">−{kr(res.discount)}</span>
            </div>
          )
        )}
        <div className="sum">
          <span className="lbl">Sum eks. mva.</span>
          <span className="v num">{kr(res.sum)}</span>
          <span className="u">kr</span>
        </div>
        <div className="inkl num">
          {view.cost ? (
            <Margin res={res} />
          ) : (
            `inkl. mva. ${kr(res.sum * (1 + rules.vat))} · ${kr(res.keyFigures.area ? res.sum / res.keyFigures.area : 0)} per m²`
          )}
        </div>
        {vs && (
          <div className="inkl num">
            Mot {vs.name}: <b>{signed(vs.sum)}</b> kr
          </div>
        )}
        {view.internal && <Internal res={res} />}
        <Button variant="primary" icon={FileText} onClick={onQuote}>
          Åpne tilbud
        </Button>
      </div>
    </aside>
  );
}

/** A warning that narrows the list to the lines it is about. Hidden when there is nothing to warn about. */
function Chip({ n, one, many, on, onClick }: { n: number; one: string; many: string; on: boolean; onClick: () => void }) {
  if (!n) return null;
  return (
    <button type="button" className="calc-chip" aria-pressed={on} title={on ? 'Vis alle linjer' : 'Vis bare disse linjene'} onClick={onClick}>
      {n} {n === 1 ? one : many}
    </button>
  );
}

/** A group's row: name, sum and its share of the stand's sum; under the name the DG only when it is below its target
 *  (`warn`), or a muted `note`. Without `onToggle` (a group only the compared variant has) it does not open. */
function Head({
  open,
  onToggle,
  onHover,
  dot,
  name,
  warn,
  note,
  sum,
  share,
  diff,
}: {
  open: boolean;
  onToggle?: () => void;
  onHover: () => void;
  dot?: object;
  name: string;
  warn?: string;
  note?: string;
  sum: number;
  share?: number;
  diff?: number;
}) {
  return (
    <button type="button" className="cg-head" aria-expanded={onToggle ? open : undefined} disabled={!onToggle} onClick={onToggle} onMouseEnter={onHover}>
      <span className="sq" style={dot} />
      <span className="name">{name}</span>
      {(warn ?? note) && <span className={warn ? 'dg low' : 'dg'}>{warn ?? note}</span>}
      {diff !== undefined && <span className="diff num">{signed(diff)}</span>}
      <span className="num">{kr(sum)}</span>
      {share !== undefined && <Share x={share} />}
    </button>
  );
}

const Share = ({ x }: { x: number }) => (
  <span className="share" aria-hidden>
    <i style={{ width: `${Math.max(0, Math.min(1, x)) * 100}%` }} />
  </span>
);

/** A kalkyle line on one row; tapped, the rest of it and (for those who see cost) «Slik er det regnet». */
function Line({
  x,
  cost,
  onEnter,
  onOpen,
  chosen,
  dot,
  share,
  diff,
}: {
  x: ShownLine;
  cost: boolean;
  onEnter?: (l: CalcLine) => void;
  onOpen?: (l: CalcLine, open: boolean) => void;
  chosen?: boolean;
  dot?: boolean;
  share?: boolean;
  diff?: number;
}) {
  const l = x.line;
  const [open, setOpen] = useState(false);
  const toggle = () => {
    onOpen?.(l, !open);
    setOpen(!open);
  };
  return (
    <>
      <div
        className={`cl tap${dot ? ' dotted' : ''}${chosen ? ' chosen' : ''}`}
        role="button"
        tabIndex={0}
        aria-expanded={open}
        title={l.name}
        onClick={toggle}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          e.preventDefault();
          toggle();
        }}
        onMouseEnter={() => onEnter?.(l)}
      >
        {dot && <span className="sq" style={dotOf(l.group)} />}
        <span className="n">
          {l.name}
          <span className="q num">
            {fmt(l.qty, l.unit === 'lm' ? 2 : 1)} {l.unit}
          </span>
          {l.placeholder && <span className="ph-dot" title="Plassholderpris" />}
        </span>
        <span className="s">
          {diff !== undefined && <span className="diff">{signed(diff)}</span>}
          {kr(l.sum)}
        </span>
        {share && <Share x={x.share} />}
      </div>
      {open && (
        <div className="cl-open">
          <span className="meta">
            {fmt(l.qty, l.unit === 'lm' ? 2 : 1)} {l.unit} × {kr(l.price)}
            {l.meta ? ` · ${l.meta}` : ''}
            {l.placeholder && <span className="ph"> · plassholderpris</span>}
            {l.terms ? ` · ${l.terms}` : ''}
          </span>
          {cost && (
            <span className="meta">
              {x.parts ? `${x.parts.length} deler` : l.strategy === 'sum' ? 'sum av artikler' : 'fast pris'}
              {l.cost === null ? <span className="ph"> · kost mangler</span> : ` · kost ${kr(l.cost)} · DG ${pct(l.dg ?? 0)}`}
            </span>
          )}
          {/* One quote line made of several kalkyle lines (a textile wall's frame and textile): each part on its own,
              with how it is calculated; otherwise how this line is */}
          {x.parts ? (
            <div className="cl-parts">
              {x.parts.map((part, i) => (
                <Line key={part.artnr + part.name + i} x={{ line: part, share: 0 }} cost={cost} />
              ))}
            </div>
          ) : (
            cost && <LineTrace l={l} />
          )}
        </div>
      )}
    </>
  );
}

/** Lines the compared variant has and this one does not, muted, with what they cost there. */
function OnlyIn({ vs, lines }: { vs: Comparison; lines: CalcLine[] }) {
  return lines.map((l, i) => (
    <div key={l.artnr + l.name + i} className="cl only">
      <span className="n">
        {l.name}
        <span className="q">bare i {vs.name}</span>
      </span>
      <span className="s">
        <span className="diff">{signed(-l.sum)}</span>
      </span>
    </div>
  ));
}

/** What the organiser is invoiced: one muted row outside the sum, its lines on a tap. */
function Organiser({
  res,
  open,
  onToggle,
  cost,
  onHover,
}: {
  res: CalcResult;
  open: boolean;
  onToggle: () => void;
  cost: boolean;
  onHover: (h: Highlight) => void;
}) {
  const k = res.keyFigures;
  const what = [k.organiserWallLm && `${fmt(k.organiserWallLm, 1)} lm vegg`, k.organiserBeamLm && `${fmt(k.organiserBeamLm, 1)} m takdrager`].filter(Boolean);
  return (
    <section className={`cg organiser${open ? ' open' : ''}`}>
      <Head open={open} onToggle={onToggle} onHover={() => onHover('walls')} name="Faktureres arrangør" sum={res.organiser.sum} />
      <p className="cg-note">Ikke i summen{what.length ? ` · ${what.join(' · ')}` : ''}</p>
      {open && (
        <>
          {res.organiser.lines.map((l, i) => (
            <Line key={l.artnr + i} x={{ line: l, share: 0 }} cost={cost} onEnter={() => onHover('walls')} />
          ))}
          <p className="cg-note">Ikke i plukkliste eller arbeidsordre. Arrangøren bestiller standvegger og takdrager samlet i OMS.</p>
        </>
      )}
    </section>
  );
}

/** Level 2 under an open main group: the articles the montør picks, by subgroup, quantities only. */
function Articles({ lines }: { lines: BomLine[] }) {
  const [open, setOpen] = useState(false);
  if (!lines.length) return null;
  const Icon = open ? ChevronDown : ChevronRight;
  return (
    <>
      <button type="button" className="cg-arts" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon size={12} /> {lines.length} artikler
      </button>
      {open &&
        groupItems(lines, (x) => x.group).flatMap(({ subgroups }) =>
          subgroups.map(({ subgroup, items }) => (
            <div key={subgroup.id}>
              <div className="cl art sub">{subgroup.name}</div>
              {items.map((x) => (
                <div key={x.name + x.detail} className="cl art">
                  <span className="n">
                    {x.name}
                    {x.ral ? ` · RAL ${x.ral}` : ''}
                  </span>
                  <span className="s">{x.qty} stk</span>
                </div>
              ))}
            </div>
          )),
        )}
    </>
  );
}
