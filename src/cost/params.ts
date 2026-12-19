// The numbers the cost engine runs on. One place, so they can be checked and changed without touching the rules.
// Marked per number: Bjørn = confirmed by Bjørn; forslag = a starting value until OMS has history. Kostmodell:
// docs/kostmodell.md.
import type { PartKind } from '../foga/parts';
import type { Currency } from './prices';

/** Yearly change from the year before, e.g. 2023: 0,10 = 10 % up from 2022. */
export type IndexSeries = Readonly<Record<number, number>>;

export interface CostParams {
  /** NOK per unit of the currency. Forslag: SEK 1,00 is a placeholder, not a real rate. */
  rates: Readonly<Record<Currency, number>>;
  /** Freight and duty on top of the purchase price, as a share of it (docs/kostmodell.md, Tallene): maybe 1 700 kr per order
   *  from Foga, not checked; 0 until it is. */
  freightShare: number;
  /** Purchase prices move with this from the list's date. Bjørn's own index (his calculator), as a start. */
  materialIndex: IndexSeries;
  /** The montør's hourly cost moves with this from `labour.baseYear`. */
  labourIndex: IndexSeries;
  /** Owned equipment that is rented out: a cost a year (wear, interest, upkeep, storage) shared over the times it goes
   *  out that year, as rental pricing does it (docs/kostmodell.md). Storage and upkeep left at 0 stay in `indirect`. */
  owned: {
    /** Lifetime, use, residual value, upkeep and storage per article group (Foga part kind). Plassholdere until økonomi
     *  and drift set them (docs/kostmodell.md, Tallene). Uses per year = metres (or pieces) out per year / metres in stock. */
    groups: Readonly<Record<PartKind, OwnedGroup>>;
    /** Interest a year on the money tied up: on the average of purchase and residual value, since the value falls to
     *  the residual over the lifetime (selvkostforskriften: the average book value). Plassholder. */
    interest: number;
    /** Share of the purchase price lost or broken beyond repair on one job. Wear is the lifetime. Forslag. */
    lossPerUse: number;
  };
  /** A profile cut to a length outside the range (byggeregel X9). */
  cut: {
    /** Share of the cut piece expected to be used again. Forslag. */
    reuse: number;
    /** Offcut and wrong cuts, a share of the material. Forslag. */
    waste: number;
    /** Person-minutes to measure, cut and deburr one cut. Forslag. */
    minutes: number;
  };
  /** Bought for the job (printed textile, foil, tape): waste, a share of the material. Forslag. */
  boughtWaste: number;
  /** The montør's hourly cost: built from the wage when `wage` is set (wage × (1 + holiday pay) × (1 + employer tax) +
   *  wage × (pension + other)), else `baseRate` as it is. Divided by the billable share (docs/kostmodell.md). */
  labour: {
    /** Kr per hour incl. social costs, used while `wage` is 0: 391,40, 2022 level (docs/kostmodell.md, Tallene). Plassholder. */
    baseRate: number;
    /** The montør's wage per hour, without holiday pay or social costs, at `baseYear`. 0 = not set: `baseRate` is used. */
    wage: number;
    /** Holiday pay on the wage. Ferieloven: 10,2 % (4 weeks and a day), 12 % (5 weeks). */
    holidayPay: number;
    /** Arbeidsgiveravgift on wage and holiday pay. Skatteetaten 2026: 14,1 % in sone 1. */
    employerTax: number;
    /** Occupational pension on the wage. OTP: at least 2 %. */
    pension: number;
    /** Other personnel costs on the wage (insurance, sick pay, work clothes). */
    otherCosts: number;
    baseYear: number;
    /** Share of paid hours that can be billed. 1 = the rate already covers it. Forslag. */
    billableShare: number;
    /** Overtime surcharge on the hours that fall on overtime, on the wage: 100 % (docs/kostmodell.md, Tallene). */
    overtimeSurcharge: number;
    /** Share of `baseRate` that is wage; the surcharge is not paid on the rest (social costs). Forslag. */
    wageShare: number;
  };
  /** Indirect cost (admin, premises, storage, vans, management) as one share of direct cost, shown as its own line in
   *  the kalkyle, where DG is counted on direct cost (docs/kostmodell.md, Direkte og indirekte kost). What the engine prices carries it in the price
   *  (cost × (1 + indirect) / (1 − DG target)); OMS prices are used as they are. Eksempeltall. */
  indirect: number;
  /** DG target per kind of price item: rented equipment, work, and what is sold. From Bjørn's calculator, as DG: markup
   *  300 % = 75 %, 125 % = 56 %, 30 % = 23 %. Eksempeltall until set per group. */
  dg: Readonly<Record<DgGroup, number>>;
  /** Engangsteppe (roll carpet): internal cost, used only to rank the ways to lay a fill and to show the waste in kr.
   *  Never in the sum: the customer pays laid m². The work is at the montør's hourly cost, the same as for Foga, textile
   *  and furniture (the same montør lays it, docs/kostmodell.md). Forslag. */
  carpet: CarpetParams;
  height: {
    /** Above this, mm, a 5-step ladder does not reach and a lift is needed (docs/kostmodell.md, rule 6: over 3 m; a wall
     *  to 3040 or 3080 counts as 3 m). */
    limit: number;
    /** The lift's hours: montering and demontering minutes of what reaches above the limit × this (docs/kostmodell.md, rule 6). Forslag. */
    factor: number;
    /** Lift rental per hour, kr: sakselift 4304 timeleie uten fører (docs/kostmodell.md, Tallene). */
    liftPerHour: number;
  };
}

export interface CarpetParams {
  /** kr per m² taken from the roll. */
  material: number;
  /** kr per lm tape. */
  tapeMaterial: number;
  /** Minutes per m² laid, per lm cut, per lm seam and per lm tape. */
  minLay: number;
  minCut: number;
  minSeam: number;
  minTape: number;
}

/** The carpet rates with the montør's hourly cost for the basis year (pricing/data.ts `pricingFrom`). */
export interface CarpetRates extends CarpetParams {
  /** kr per hour of work. */
  hour: number;
}

export interface OwnedGroup {
  /** Years before it is replaced. */
  lifetimeYears: number;
  /** Times it goes out a year. */
  usesPerYear: number;
  /** Value left when it is scrapped or sold, a share of the purchase price. */
  residual: number;
  /** Upkeep and insurance a year, a share of the purchase price. */
  upkeep: number;
  /** Storage a year (rent for the space it takes), a share of the purchase price. */
  storage: number;
}

/** What a price item is, for its DG target. */
export type DgGroup = 'utleie' | 'arbeid' | 'salg';

const index = (from: number, to: number, rate: number) => Object.fromEntries(Array.from({ length: to - from + 1 }, (_, i) => [from + i, rate]));

/** Bjørn's index from his calculator: 2023 +10 %, 2024 +6,7 %, 2025 and 2026 +6 %, then +5 % a year. Material. */
const MATERIAL_INDEX: IndexSeries = { 2023: 0.1, 2024: 0.067, 2025: 0.06, 2026: 0.06, ...index(2027, 2035, 0.05) };
/** Wages move on their own (tariff). Same numbers as material until real ones are set. Eksempeltall. */
const LABOUR_INDEX: IndexSeries = { 2023: 0.1, 2024: 0.067, 2025: 0.06, 2026: 0.06, ...index(2027, 2035, 0.05) };

/** Calibrated 7.11.2026 against three stands Bjørn priced (what is sold today: 765 kr per m wall), with the real
 *  Foga list and the times in pricing/data.ts: profiles and plates 14 uses in their lifetime, couplings, feet and
 *  accessories 25. His calculator had 4 and 10, which made a wall about three times today's price. Textile frame
 *  profiles 4, calibrated against the catalog's textile walls. Replaced every second year (docs/kostmodell.md, Tallene).
 *  docs/kostmodell.md. */
/** Residual value, upkeep and storage not set: 0, so they stay in indirect cost and the cost is as before. */
const NOT_SET = { residual: 0, upkeep: 0, storage: 0 };

const OWNED_GROUPS: Record<PartKind, OwnedGroup> = {
  profile: { lifetimeYears: 2, usesPerYear: 7, ...NOT_SET },
  // Textile frame profiles (43TX, 92LTX, 90): 4 uses, as in Bjørn's calculator (slitasjefaktor 4 for 43TX and 90). Cut
  // to size for the job, so fewer reuses than the wall's standard lengths. Example number, to be checked against the
  // stock (docs/kostmodell.md, Tallene)
  frame: { lifetimeYears: 2, usesPerYear: 2, ...NOT_SET },
  plate: { lifetimeYears: 2, usesPerYear: 7, ...NOT_SET },
  coupling: { lifetimeYears: 2, usesPerYear: 12.5, ...NOT_SET },
  foot: { lifetimeYears: 2, usesPerYear: 12.5, ...NOT_SET },
  accessory: { lifetimeYears: 2, usesPerYear: 12.5, ...NOT_SET },
};

export const DEFAULT_COST_PARAMS: CostParams = {
  rates: { NOK: 1, SEK: 1 },
  freightShare: 0,
  materialIndex: MATERIAL_INDEX,
  labourIndex: LABOUR_INDEX,
  owned: { groups: OWNED_GROUPS, interest: 0.05, lossPerUse: 0.01 },
  cut: { reuse: 0.25, waste: 0.1, minutes: 5 },
  boughtWaste: 0.05,
  labour: {
    baseRate: 391.4,
    wage: 0,
    holidayPay: 0.12,
    employerTax: 0.141,
    pension: 0.02,
    otherCosts: 0,
    baseYear: 2022,
    billableShare: 1,
    overtimeSurcharge: 1,
    wageShare: 0.8,
  },
  indirect: 0.1,
  dg: { utleie: 3 / 4, arbeid: 1.25 / 2.25, salg: 0.3 / 1.3 },
  carpet: { material: 38, tapeMaterial: 3, minLay: 1.5, minCut: 0.5, minSeam: 1.5, minTape: 0.6 },
  height: { limit: 3080, factor: 1.25, liftPerHour: 967 },
};

/** Per-order costs, counted once per quote (docs/kostmodell.md, Ordrekost): start-up for printed textile, admin/picking at 10 minutes
 *  for two (Bjørn's calculator), and walking to and from the stand for one montør, 10 minutes each way, at montering
 *  (on the work order) and at demontering (in the cost only). */
export const ORDER_COSTS = [
  // Bjørn's calculator (7.11.2026): Megaprint start 400 kr (2022), 10 min × 2 men each for admin and delivery
  { id: 'startkost-trykk', name: 'Startkost trykk', cost: 400, baseYear: 2022, when: 'trykk' },
  { id: 'administrasjon', name: 'Administrasjon og vareplukk', personMinutes: 20 },
  { id: 'gange-montering', name: 'Gange til og fra montering', personMinutes: 20, workOrder: true },
  { id: 'gange-demontering', name: 'Gange til og fra demontering', personMinutes: 20 },
] as const;
