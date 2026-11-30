import { ChevronDown, ChevronRight, FileText } from 'lucide-react'
import { useState } from 'react'
import type { CalcResult } from '../../calc/calc'
import { groupItems, mainGroupOf } from '../../catalog/groups'
import type { BomLine } from '../../foga/engine'
import { LAYER_COLOR } from '../colors'
import { Button, FlatChoice } from '../controls'
import { margins } from '../../cost/model'
import { dgTarget } from '../../pricing/target'
import { costBasis, pricing, rules } from '../env'
import { LineTrace } from './Trace'
import { arrange, AUDIENCE, filters, SORTS, VIEWS, type Audience, type CalcFilter, type CalcSort, type ShownLine } from './view'
import { fmt, hours, kr } from '../format'
import type { Highlight } from '../tools'

// The kalkyle beside the sketch, condensed for the seller (Bjørn 30.11.2026, forslag A): one row per group with its share
// of the sum, groups closed until tapped, one row per line (a tap shows the rest and «Slik er det regnet»), warnings as
// filters at the top, the organiser's lines as one row outside the sum, and the internal numbers folded under the sum.
// What each user sees, and the order of the lines, come from view.ts.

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
}
const layerOf = (id: string): Highlight => (id in LAYER ? LAYER[id] : id.includes('.') ? layerOf(id.split('.')[0]) : 'objects')

const DOT: Partial<Record<string, string>> = LAYER_COLOR
const dotOf = (id: string) => {
  const layer = layerOf(id)
  const c = layer ? DOT[layer] : undefined
  return c ? { background: c, borderRadius: '50%' } : undefined
}

const pct = (x: number) => `${Math.round(x * 100)} %`

export function CalcPanel({
  res,
  name,
  onHover,
  onQuote,
  audience = AUDIENCE,
}: {
  res: CalcResult
  name: string
  onHover: (h: Highlight) => void
  onQuote: () => void
  audience?: Audience
}) {
  const view = VIEWS[audience]
  const [sort, setSort] = useState<CalcSort>('gruppe')
  const [filter, setFilter] = useState<CalcFilter>(null)
  const [open, setOpen] = useState<Set<string>>(new Set())
  const toggle = (id: string) => setOpen((o) => new Set(o.has(id) ? [...o].filter((x) => x !== id) : [...o, id]))
  const lines = res.groups.flatMap((g) => g.lines)
  const count = { plassholder: lines.filter(filters.plassholder).length, utenKost: lines.filter(filters.utenKost).length }
  const shown = arrange(res.groups, sort, view.warnings ? filter : null)
  // Level 2: the Foga articles behind each main group, the same as on the picking list. Quantities only.
  const articles = res.bom.lines
  return (
    <aside className="calc" aria-label="Veiledende kalkyle">
      <div className="calc-head">
        <h2 className="spacer">Kalkyle</h2>
        <span className="band-tag">{name}</span>
      </div>
      {(view.sort || view.warnings) && (
        <div className="calc-tools">
          {view.sort && <FlatChoice label="Sorter" options={SORTS} value={sort} onChange={setSort} />}
          {view.warnings && (
            <div className="calc-chips">
              <Chip n={count.plassholder} one="plassholderpris" many="plassholderpriser" on={filter === 'plassholder'} onClick={() => setFilter(filter === 'plassholder' ? null : 'plassholder')} />
              <Chip n={count.utenKost} one="linje uten kost" many="linjer uten kost" on={filter === 'utenKost'} onClick={() => setFilter(filter === 'utenKost' ? null : 'utenKost')} />
            </div>
          )}
        </div>
      )}
      <div className="calc-scroll" onMouseLeave={() => onHover(null)}>
        {shown.kind === 'groups'
          ? shown.groups.map((g) => {
              // A filter opens every group it leaves, so what it found is in view
              const isOpen = !!filter || open.has(g.id)
              const target = view.cost ? dgTarget(res.groups.find((x) => x.id === g.id)!.lines, pricing.items) : null
              return (
                <section key={g.id} className={`cg${isOpen ? ' open' : ''}`}>
                  <Head
                    open={isOpen}
                    onToggle={() => toggle(g.id)}
                    onHover={() => onHover(layerOf(g.id))}
                    dot={dotOf(g.id)}
                    name={g.name}
                    dg={target?.below ? `DG ${pct(target.dg)} · mål ${pct(target.target)}` : undefined}
                    sum={g.sum}
                    share={g.share}
                  />
                  {isOpen && (
                    <>
                      {g.lines.map((x, i) => (
                        <Line key={x.line.artnr + x.line.name + i} x={x} cost={view.cost} onHover={onHover} />
                      ))}
                      {view.articles && !filter && <Articles lines={articles.filter((a) => mainGroupOf(a.group) === g.id)} />}
                    </>
                  )}
                </section>
              )
            })
          : (
            <section className="cg flat">
              {shown.lines.map((x, i) => (
                <Line key={x.line.artnr + x.line.name + i} x={x} cost={view.cost} onHover={onHover} dot share />
              ))}
            </section>
          )}
        {(shown.kind === 'groups' ? !shown.groups.length : !shown.lines.length) && <p className="cg-note calc-empty">Ingen linjer ennå.</p>}
        {view.organiser && res.organiser.lines.length > 0 && !filter && <Organiser res={res} open={open.has('arrangør')} onToggle={() => toggle('arrangør')} cost={view.cost} onHover={onHover} />}
      </div>
      <div className="calc-foot">
        <div className="sum">
          <span className="lbl">Sum eks. mva.</span>
          <span className="v num">{kr(res.sum)}</span>
          <span className="u">kr</span>
        </div>
        <div className="inkl num">{view.cost ? <Margin res={res} /> : `inkl. mva. ${kr(res.sum * (1 + rules.vat))} · ${kr(res.keyFigures.area ? res.sum / res.keyFigures.area : 0)} per m²`}</div>
        {view.internal && <Internal res={res} />}
        <Button variant="primary" icon={FileText} onClick={onQuote}>
          Åpne tilbud
        </Button>
      </div>
    </aside>
  )
}

/** A warning that narrows the list to the lines it is about. Hidden when there is nothing to warn about. */
function Chip({ n, one, many, on, onClick }: { n: number; one: string; many: string; on: boolean; onClick: () => void }) {
  if (!n) return null
  return (
    <button type="button" className="calc-chip" aria-pressed={on} title={on ? 'Vis alle linjer' : 'Vis bare disse linjene'} onClick={onClick}>
      {n} {n === 1 ? one : many}
    </button>
  )
}

/** A group's row: name, sum and its share of the stand's sum; the DG only when it is below its target. */
function Head({ open, onToggle, onHover, dot, name, dg, sum, share }: { open: boolean; onToggle: () => void; onHover: () => void; dot?: object; name: string; dg?: string; sum: number; share?: number }) {
  return (
    <button type="button" className="cg-head" aria-expanded={open} onClick={onToggle} onMouseEnter={onHover}>
      <span className="sq" style={dot} />
      <span className="name">{name}</span>
      {dg && <span className="dg low">{dg}</span>}
      <span className="num">{kr(sum)}</span>
      {share !== undefined && <Share x={share} />}
    </button>
  )
}

const Share = ({ x }: { x: number }) => (
  <span className="share" aria-hidden>
    <i style={{ width: `${Math.max(0, Math.min(1, x)) * 100}%` }} />
  </span>
)

/** A kalkyle line on one row; tapped, the rest of it and (for those who see cost) «Slik er det regnet». */
function Line({ x, cost, onHover, dot, share }: { x: ShownLine; cost: boolean; onHover: (h: Highlight) => void; dot?: boolean; share?: boolean }) {
  const l = x.line
  const [open, setOpen] = useState(false)
  const toggle = () => setOpen((o) => !o)
  return (
    <>
      <div
        className={`cl tap${dot ? ' dotted' : ''}`}
        role="button"
        tabIndex={0}
        aria-expanded={open}
        title={l.name}
        onClick={toggle}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' && e.key !== ' ') return
          e.preventDefault()
          toggle()
        }}
        onMouseEnter={() => onHover(layerOf(l.group))}
      >
        {dot && <span className="sq" style={dotOf(l.group)} />}
        <span className="n">
          {l.name}
          <span className="q num">
            {fmt(l.qty, l.unit === 'lm' ? 2 : 1)} {l.unit}
          </span>
          {l.placeholder && <span className="ph-dot" title="Plassholderpris" />}
        </span>
        <span className="s">{kr(l.sum)}</span>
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
              {l.strategy === 'sum' ? 'sum av artikler' : 'fast pris'}
              {l.cost === null ? <span className="ph"> · kost mangler</span> : ` · kost ${kr(l.cost)} · DG ${pct(l.dg ?? 0)}`}
            </span>
          )}
          {cost && <LineTrace l={l} />}
        </div>
      )}
    </>
  )
}

/** What the organiser is invoiced: one muted row outside the sum, its lines on a tap. */
function Organiser({ res, open, onToggle, cost, onHover }: { res: CalcResult; open: boolean; onToggle: () => void; cost: boolean; onHover: (h: Highlight) => void }) {
  const k = res.keyFigures
  const what = [k.organiserWallLm && `${fmt(k.organiserWallLm, 1)} lm vegg`, k.organiserBeamLm && `${fmt(k.organiserBeamLm, 1)} m takdrager`].filter(Boolean)
  return (
    <section className={`cg organiser${open ? ' open' : ''}`}>
      <Head open={open} onToggle={onToggle} onHover={() => onHover('walls')} name="Faktureres arrangør" sum={res.organiser.sum} />
      <p className="cg-note">Ikke i summen{what.length ? ` · ${what.join(' · ')}` : ''}</p>
      {open && (
        <>
          {res.organiser.lines.map((l, i) => (
            <Line key={l.artnr + i} x={{ line: l, share: 0 }} cost={cost} onHover={onHover} />
          ))}
          <p className="cg-note">Ikke i plukkliste eller arbeidsordre. Arrangøren bestiller standvegger og takdrager samlet i OMS.</p>
        </>
      )}
    </section>
  )
}

/** Under the sum for the seller: DG (in amber when the stand is below its target), DB and the price with VAT. */
function Margin({ res }: { res: CalcResult }) {
  // The stand's DG (order cost included) as before; the target compares only the lines that have one (pricing/target.ts),
  // so the warning says their DG beside the target
  const t = dgTarget(
    res.groups.flatMap((g) => g.lines),
    pricing.items,
  )
  const below = !!t?.below
  return (
    <>
      <span className={below ? 'dg low' : 'dg'} title={t ? `DG-mål ${pct(t.target)}, fra det linjene er bygget av (utleie, arbeid, salg)` : undefined}>
        DG {pct(res.margin.dg)}
        {below ? ` · under mål: ${pct(t!.dg).replace(' %', '')} av ${pct(t!.target)}` : ''}
      </span>
      {` · DB ${kr(res.margin.db)} · inkl. mva. ${kr(res.sum * (1 + rules.vat))}`}
    </>
  )
}

/** Everything internal, folded: kostgrunnlag, cost with the order cost, indirect cost, per m² and hours. Closed each time. */
function Internal({ res }: { res: CalcResult }) {
  const m = margins(res.margin.cost, res.margin.sum, costBasis.params)
  const order = res.margin.order.reduce((a, o) => a + o.cost, 0)
  const t = res.keyFigures.time
  const example = costBasis.version === 'eksempel'
  return (
    <details className="calc-internal">
      <summary>Internt</summary>
      <div className="inkl num">
        {example ? 'Eksempelpriser' : `Kostgrunnlag ${costBasis.version}`} · {pricing.code}
        <br />
        Kost {kr(res.margin.cost)}
        {order > 0 && <span title={res.margin.order.map((o) => `${o.name} ${kr(o.cost)}`).join(' · ')}>, av det ordrekost {kr(order)}</span>}
        {res.margin.unknown > 0 && <span className="ph"> · {res.margin.unknown} {res.margin.unknown === 1 ? 'linje' : 'linjer'} uten kost</span>}
        <br />
        Indirekte {pct(costBasis.params.indirect)} {kr(m.indirect)} · igjen {kr(m.afterIndirect)}
        {example && <span className="ph"> · eksempeltall</span>}
        <br />
        {kr(res.keyFigures.area ? res.sum / res.keyFigures.area : 0)} per m²
        {!!(t.montering || t.demontering) && ` · montering ${hours(t.montering ?? 0)} t, demontering ${hours(t.demontering ?? 0)} t`}
        {pricing.missing.length > 0 && (
          <>
            <br />
            <span className="ph">
              Uten kost i kostgrunnlaget: {pricing.missing.map((x) => (x.parts.length ? `${x.name} (mangler ${x.parts.join(', ')})` : `${x.name} (ingen oppskrift)`)).join(', ')}
            </span>
          </>
        )}
      </div>
    </details>
  )
}

/** Level 2 under an open main group: the articles the montør picks, by subgroup, quantities only. */
function Articles({ lines }: { lines: BomLine[] }) {
  const [open, setOpen] = useState(false)
  if (!lines.length) return null
  const Icon = open ? ChevronDown : ChevronRight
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
  )
}

