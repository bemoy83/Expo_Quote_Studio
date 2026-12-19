// Under the kalkyle's sum: the margin for the seller, and the internal numbers folded away (CalcPanel.tsx).
import { basisFields, placeholders } from '../../../cost/fields';
import type { CalcResult } from '../../../calc/calc';
import { margins } from '../../../cost/model';
import { dgTarget, orderDrag } from '../../../pricing/target';
import { useGrunnlag } from '../../grunnlag';
import { hours, kr } from '../../format';
import { against, pct } from './figures';

/** Under the sum for the seller: DG (in amber when the stand is below its target), DB and the price with VAT. */
export function Margin({ res }: { res: CalcResult }) {
  // The stand's DG (order cost included) as before; the target compares only the lines that have one (pricing/target.ts),
  // so the warning says their DG beside the target
  const { pricing, rules } = useGrunnlag();
  const t = dgTarget(
    res.groups.flatMap((g) => g.lines),
    pricing.items,
    res.gross > 0 ? res.discount / res.gross : 0,
  );
  const below = !!t?.below;
  const lift = res.margin.order.some((o) => o.id === 'lift');
  const drag = orderDrag(
    res.margin.dg,
    res.margin.order.reduce((a, o) => a + o.cost, 0),
    res.margin.sum,
    t,
  );
  return (
    <>
      <span className={below ? 'dg low' : 'dg'} title={t ? `DG-mål ${pct(t.target)}, fra det linjene er bygget av (utleie, arbeid, salg)` : undefined}>
        DG {pct(res.margin.dg)}
        {below ? ` · under mål: ${against(t!).dg} av ${against(t!).target} %` : ''}
        {drag ? ` · ordrekost${lift ? ' og lift' : ''} ${kr(drag)} trekker DG ned` : ''}
      </span>
      {` · DB ${kr(res.margin.db)} · inkl. mva. ${kr(res.sum * (1 + rules.vat))}`}
    </>
  );
}

/** Everything internal, folded: kostgrunnlag, cost with the order cost, indirect cost, per m² and hours. Closed each time. */
export function Internal({ res }: { res: CalcResult }) {
  const { costBasis, pricing, rules } = useGrunnlag();
  const m = margins(res.margin.cost, res.margin.sum, costBasis.params);
  const order = res.margin.order.reduce((a, o) => a + o.cost, 0);
  const t = res.keyFigures.time;
  const example = costBasis.version === 'eksempel';
  const left = placeholders(basisFields(costBasis, rules)).total;
  return (
    <details className="calc-internal">
      <summary>Internt</summary>
      <div className="inkl num">
        {example ? 'Eksempelpriser' : `Kostgrunnlag ${costBasis.version}`} · {pricing.code}
        <br />
        Kost {kr(res.margin.cost)}
        {order > 0 && <span title={res.margin.order.map((o) => `${o.name} ${kr(o.cost)}`).join(' · ')}>, av det ordrekost {kr(order)}</span>}
        {res.margin.unknown > 0 && (
          <span className="ph">
            {' '}
            · {res.margin.unknown} {res.margin.unknown === 1 ? 'linje' : 'linjer'} uten kost
          </span>
        )}
        <br />
        Indirekte {pct(costBasis.params.indirect)} {kr(m.indirect)} · igjen {kr(m.afterIndirect)}
        {example && <span className="ph"> · eksempeltall</span>}
        {left > 0 && (
          <span className="ph" title="Tall i kostgrunnlaget som eieren (økonomi, drift, ledelse) ikke har satt ennå">
            {' '}
            · kost bygger på {left} plassholdere
          </span>
        )}
        <br />
        {kr(res.keyFigures.area ? res.sum / res.keyFigures.area : 0)} per m²
        {!!(t.montering || t.demontering) && ` · montering ${hours(t.montering ?? 0)} t, demontering ${hours(t.demontering ?? 0)} t`}
        {pricing.missing.length > 0 && (
          <>
            <br />
            <span className="ph">
              Uten kost i kostgrunnlaget:{' '}
              {pricing.missing.map((x) => (x.parts.length ? `${x.name} (mangler ${x.parts.join(', ')})` : `${x.name} (ingen oppskrift)`)).join(', ')}
            </span>
          </>
        )}
      </div>
    </details>
  );
}
