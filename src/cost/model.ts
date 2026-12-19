// The cost engine: what a thing costs us directly, in NOK eks. mva., for the year asked for. Six kinds of direct cost,
// one rule each (docs/kostmodell.md):
//   1 Owned and rented out    cost a year / uses per year + purchase × loss per use, where cost a year =
//                             (purchase − residual) / lifetime + interest × (purchase + residual) / 2
//                             + (upkeep + storage) × purchase
//   2 Special cut             material in the cut length × (1 + waste) × (1 − reuse) + cutting time
//   3 Bought for the job      purchase × (1 + waste)
//   4 Labour                  person-minutes × hourly cost / 60, overtime surcharge on the wage part of its share
//   5 Per order               fixed, once per quote
//   6 Height                  work above the limit takes × factor, and a lift per hour for that time, once per order
// Indirect cost (admin, premises, storage, vans) is one share of direct cost, its own line, never inside the rules.
// Price for what the engine prices: direct cost × (1 + indirect) / (1 − DG target) (src/cost/items.ts). Cost and price
// follow the same index, so DG holds when a discount is given. The app owns this engine; the OMS only hands over fixed
// per-piece prices (docs/prismodell.md §4). Rule 2 is here and tested, not yet used by the calc.
import { FOGA_PARTS, type PartKind } from '../foga/parts';
import type { CostParams, IndexSeries } from './params';
import { supplierItem, type SupplierList } from './prices';
import { EPS_EXACT } from '../domain/geom';

/** Growth from the end of `from` to `to`: the product of every year's change after `from` up to and incl. `to`.
 *  A year missing from the series counts as no change. */
export function indexFactor(series: IndexSeries, from: number, to: number): number {
  let f = 1;
  for (let y = from + 1; y <= to; y++) f *= 1 + (series[y] ?? 0);
  for (let y = from; y > to; y--) f /= 1 + (series[y] ?? 0);
  return f;
}

const yearOf = (date: string) => Number(date.slice(0, 4));

/**
 * What one unit costs to buy today (`year`): the supplier's price (broken pack when asked), in NOK, moved by the
 * material index from the list's date, plus freight. Undefined when the list does not have the article.
 */
export function purchaseCost(list: SupplierList, artnr: string, year: number, p: CostParams, opts: { broken?: boolean } = {}): number | undefined {
  const it = supplierItem(list, artnr);
  if (!it) return undefined;
  const price = opts.broken ? it.broken : it.price;
  return price * p.rates[list.currency] * indexFactor(p.materialIndex, yearOf(list.date), year) * (1 + p.freightShare);
}

/** 1 Owned equipment, cost of it a year: wear down to the residual value over the lifetime, interest on the average
 *  tied up (purchase and residual), upkeep and insurance, and storage (rental pricing; selvkostforskriften for the
 *  interest). With residual, upkeep and storage 0 it is the purchase over the lifetime and interest on half of it. */
export function ownedPerYear(purchase: number, kind: PartKind, p: CostParams): number {
  const g = p.owned.groups[kind];
  const residual = purchase * g.residual;
  return (purchase - residual) / g.lifetimeYears + ((purchase + residual) / 2) * p.owned.interest + (g.upkeep + g.storage) * purchase;
}

/** 1 Owned equipment, cost of one use: its cost a year over the times it goes out that year, and what is lost on the
 *  job. */
export function ownedPerUse(purchase: number, kind: PartKind, p: CostParams): number {
  return ownedPerYear(purchase, kind, p) / p.owned.groups[kind].usesPerYear + purchase * p.owned.lossPerUse;
}

/** 4 Labour: the montør's hourly cost at `labour.baseYear`, before the billable share. Built from the wage when it is
 *  set (holiday pay, employer tax on wage and holiday pay, pension and other costs on the wage), else `baseRate`. */
export function loadedRate(p: CostParams): number {
  const l = p.labour;
  if (!(l.wage > 0)) return l.baseRate;
  return l.wage * (1 + l.holidayPay) * (1 + l.employerTax) + l.wage * (l.pension + l.otherCosts);
}

/** 4 Labour: the hourly cost in `year`, before overtime: the loaded rate moved by the labour index, over the share of
 *  paid hours that can be billed. */
export function hourlyCost(year: number, p: CostParams): number {
  return (loadedRate(p) * indexFactor(p.labourIndex, p.labour.baseYear, year)) / p.labour.billableShare;
}

/** 4 Labour: person-minutes (2 montører × 3 min = 6), with `overtime` the share of them that falls on overtime. The
 *  surcharge is paid on the wage, not on the social costs. */
export function labourCost(personMinutes: number, year: number, p: CostParams, overtime = 0): number {
  const l = p.labour;
  return (personMinutes / 60) * hourlyCost(year, p) * (1 + overtime * l.overtimeSurcharge * l.wageShare);
}

/** 2 A profile cut to a length outside the range, per metre of it: the cut piece, less what is expected to be used
 *  again. The cut itself is labour (`cut.minutes` per cut). */
export const cutMaterial = (purchasePerM: number, p: CostParams) => purchasePerM * (1 + p.cut.waste) * (1 - p.cut.reuse);

/** 2 A profile cut to a length outside the range: the cut piece, less what is expected to be used again, and the cut. */
export function specialCutCost(purchasePerM: number, lengthM: number, year: number, p: CostParams): number {
  return cutMaterial(purchasePerM, p) * lengthM + labourCost(p.cut.minutes, year, p);
}

/** 3 Bought for the job. */
export const boughtCost = (purchase: number, p: CostParams) => purchase * (1 + p.boughtWaste);

/** 5 Per order: fixed costs counted once per quote, each as kroner and/or person-minutes. */
export interface OrderCost {
  id: string;
  name: string;
  /** Kr at `baseYear`, moved by the material index. */
  cost?: number;
  baseYear?: number;
  personMinutes?: number;
  /** Only on an order that has this: `trykk` = printed textile. Else on every order. */
  when?: 'trykk';
  /** Shown on the work order as montering time (its person-minutes); else in the cost only. */
  workOrder?: boolean;
}

export function orderCost(items: readonly OrderCost[], year: number, p: CostParams, overtime = 0): number {
  return items.reduce(
    (a, x) => a + (x.cost ?? 0) * indexFactor(p.materialIndex, x.baseYear ?? year, year) + labourCost(x.personMinutes ?? 0, year, p, overtime),
    0,
  );
}

/** 6 Height: a lift is needed when anything reaches above the limit. */
export const needsLift = (topMm: number, h: CostParams['height']) => topMm > h.limit;

/** 6 Height: montering and demontering above the limit take `factor` times as long (docs/kostmodell.md, rule 6). */
export const heightExtra = (minutes: number, h: CostParams['height']) => minutes * (h.factor - 1);

/** 6 Height: the lift's hours for an order: the minutes of the work above the limit, already slowed by the factor (the
 *  lift stands as long as the montør works from it), rounded up to whole hours once per order (docs/kostmodell.md, rule 6). */
export const liftHours = (minutes: number) => (minutes > 0 ? Math.ceil(minutes / 60 - EPS_EXACT) : 0);

/** Indirect cost on top of a direct cost: its own line in the kalkyle. */
export const indirectCost = (direct: number, p: CostParams) => direct * p.indirect;

/** The kalkyle for a price: DB and DG on direct cost, then indirect cost and what is left after it. */
export function margins(direct: number, price: number, p: CostParams) {
  const db = price - direct;
  const indirect = indirectCost(direct, p);
  return { direct, price, db, dg: price ? db / price : 0, indirect, afterIndirect: db - indirect };
}

/** Suggested price from direct cost and a DG target (0,6 = 60 %). */
export function priceAtDg(cost: number, dg: number): number {
  if (dg >= 1) throw new Error(`DG target must be below 100 %, got ${dg}`);
  return cost / (1 - dg);
}

/** Markup (300 % = 3) as the DG it gives. */
export const dgOfMarkup = (markup: number) => markup / (1 + markup);

/**
 * Cost of one use of a Foga part we own, per its unit in the list (m or stk), by Foga code ("43TX", "617"). Undefined
 * when the part is not in the list (92LL).
 */
export function fogaPartPerUse(code: string, year: number, p: CostParams, list: SupplierList): number | undefined {
  const part = FOGA_PARTS.find((x) => x.code === code);
  if (!part) return undefined;
  const buy = purchaseCost(list, part.artnr, year, p);
  return buy === undefined ? undefined : ownedPerUse(buy, part.kind, p);
}
