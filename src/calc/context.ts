// What every block of quote lines shares (calc.ts runs the blocks in calc/lines/ and calc/textile/lines.ts): the
// catalog and prices, `line()` that prices one line, and what is built: wall modules, posts, takdrager, foot plates,
// textile production and the Foga structure, split by who pays.
// Byggeregler B1, B2 (docs/byggeregler.md).
import { resolveGroup } from '../catalog/groups';
import { displayName, indexCatalog, placeContext, type CatalogIndex } from '../catalog/lookup';
import type { Catalog } from '../catalog/types';
import { pointKey } from '../domain/grid';
import { hiddenPlates } from '../domain/print';
import { shelfBrackets } from '../domain/shelves/brackets';
import { builtCounterParts, counterInserts } from '../domain/counters';
import type { Point, StandWallTerms, Variant } from '../domain/types';
import { beamWalls, builtModules, lowPostsIn, wallKind, wallPosts, wallPoints, type BuiltModule, type WallKind } from '../domain/walls';
import { bomSizes, beamSpecs, structureOf } from './bom/fromVariant';
import type { BomSizes } from '../foga/structure';
import { openingSection, plateWidth, wallSection, wallSpan, type WallSection } from '../foga/section';
import { plateUses } from './plates';
import type { FogaStructure } from '../foga/structure';
import { catalogOwn, ITEM, type PricingData } from '../pricing/data';
import { priceLine, type Use } from '../pricing/model';
import type { Rules } from '../rules/rules';
import { backToBack } from '../domain/neighbour';
import { liftBeams, liftCount, withJoins, type BeamLift } from './beams/beamLift';
import { beamHooks, hookCount, type BeamHook } from './beams/beamHooks';
import { variantBeams } from './beams/beams';
import type { BeamLayout } from './beams/beamSegments';
import type { InnerBeamLayout } from './beams/innerBeams';
import { production, type Production } from './textile/production';
import { textileFootRects } from './textile/free';
import type { CounterProfile } from '../foga/counter';
import type { SupportBeamLayout } from './beams/supportBeams';
import type { CalcLine } from './types';
import type { Grunnlag } from './grunnlag';
import type { WallSupport } from './wallSupports';
import { floorOf, type Floor } from './footPlates';
import { wallHolds } from './wallWires';
import { asBuilt } from '../domain/textile/asBuilt';

export interface CalcContext {
  v: Variant;
  rules: Rules;
  pricing: PricingData;
  standWalls: StandWallTerms;
  idx: CatalogIndex;
  sys: Catalog['system'];
  sizes: BomSizes;
  /**
   * One quote line. `uses` is what the line is built from (all of it, not per unit), each at its OMS price: a product
   * priced as a sum gets its price from them. Otherwise the variant's own price (from the OMS); `own` overrides it.
   */
  line: (artnr: string, qty: number, extra?: Partial<CalcLine>, uses?: Use[] | null, own?: number) => CalcLine;
  /** Marks a line built from Foga parts: the picking list shows the parts instead. */
  built: { foga: true };
  mods: BuiltModule[];
  kindOf: (m: BuiltModule) => WallKind;
  /** Wall modules that are wall, not opening. */
  walled: BuiltModule[];
  /** The organiser's stand walls (when it pays them) and the rest, the exhibitor's. */
  theirs: BuiltModule[];
  ours: BuiltModule[];
  theirPoints: Map<string, Point>;
  ourPoints: Map<string, Point>;
  /** Every post on the sketch: wall posts, then the posts only the standard takdrager need, then the drawn ones'. */
  allPosts: Map<string, Point>;
  beams: { standard: BeamLayout; inner: InnerBeamLayout; all: BeamLayout; support: SupportBeamLayout; hooks: BeamHook[] };
  /** Takdrager lifted over textile walls, and the posts and hook points that takes (calc/beams/beamLift.ts). */
  lift: BeamLift;
  standardPosts: number;
  innerPosts: number;
  beamPosts: number;
  /** The organiser pays the standard takdrager (they follow its stand walls). */
  organiserBeams: boolean;
  /** Plate colours the exhibitor swaps into the organiser's stand walls, one per module. */
  swaps: string[];
  /** Ceiling wires on raised walls (Byggeregler S9, S10), one per post they hang from. */
  wires: WallSupport[];
  /** Raised modules with a second upper plate back to back toward a neighbour, and its RAL (Byggeregel V20). */
  back: ReadonlyMap<BuiltModule, string>;
  /** Foot plates under walls that stand free, and all of them (with those under drawn takdrager's own posts). */
  freeWallFeet: WallSupport[];
  wallFeet: WallSupport[];
  /** Inserts 700 under the counters over a foot plate, by counter id (Byggeregel K23). */
  inserts: ReadonlyMap<string, readonly CounterProfile[]>;
  /** What lies on the floor: support plates, adjustable feet and textile walls' foot plates (Byggeregel F2). */
  floor: Floor;
  /** Every foot plate on the plan, m: 750 under walls and takdrager posts, 740/730 under textile walls (K23). */
  plates: { x0: number; y0: number; x1: number; y1: number }[];
  prod: Production;
  /** Foga structure of what the exhibitor orders. */
  foga: FogaStructure;
  /** A wall module's share of the posts of its builder. */
  share: (nPosts: number, nMods: number) => number;
  ourShare: number;
  /** What `n` modules `cc` mm c/c of a section are built of (plan step 6, one builder for every wall height and the
   *  header): its rails between the posts, the plate of each felt, and the cutting of both in a shorter module. */
  /** `whole`: the product's whole span, mm (a fence's 2000, V26); a shorter module has its rails cut. */
  sectionUses: (s: Pick<WallSection, 'rails' | 'felts'>, cc: number, n: number, whole?: number) => Use[];
  /** The header over `n` doors or curtains with its share of the posts and putting each up (D2). */
  openingUses: (n: number, curtain: boolean) => Use[];
  /** Plates, rails, posts and handling of these walled modules, a shorter one (Byggeregel V1) with its rails and plate
   *  cut, and the cutting. */
  wallUses: (mods: readonly { cc: number }[], postShare?: number) => Use[];
  lmOf: (b: BeamLayout) => number;
}

/** The whole modules the parts were split from, in the organiser's colour. Parts come in order from a. */
function splitWholes(parts: readonly BuiltModule[], ral: string): BuiltModule[] {
  const byWhole = new Map<string, BuiltModule[]>();
  for (const m of parts) byWhole.set(m.whole!, [...(byWhole.get(m.whole!) ?? []), m]);
  return [...byWhole].map(([key, ps]) => {
    const { whole: _, ...first } = ps[0];
    return { ...first, key, b: ps[ps.length - 1].b, cc: Math.round(ps.reduce((a, m) => a + m.cc, 0) * 1000) / 1000, plate: ral };
  });
}

const r1 = (n: number) => Math.round(n * 10) / 10;
/** Metres to the centimetre: a wall of 1,75 m is 1,75 (Byggeregel V1); other units to a tenth. */
const r2 = (n: number) => Math.round(n * 100) / 100;

export function calcContext(sketch: Variant, g: Grunnlag, standWalls: StandWallTerms): CalcContext {
  const { rules, catalog, pricing } = g;
  // Byggeregel X2, X19: the stand as built, its frames on walls where the project's rules put them
  const v = asBuilt(sketch, rules);
  const idx = indexCatalog(catalog);
  const sizes = bomSizes(rules);
  const items = pricing.items;

  const line: CalcContext['line'] = (artnr, qty, { strategy: want, ...extra } = {}, uses = null, own) => {
    const hit = idx.byArtnr.get(artnr);
    const unit = hit?.product.unit;
    const q = unit === 'stk' ? qty : unit === 'lm' ? r2(qty) : r1(qty);
    const o = hit ? catalogOwn(pricing, hit.product, hit.variant) : {};
    const cost = o.cost;
    const t = o.time;
    const p = priceLine(
      q,
      want ?? hit?.product.pricing ?? 'fast',
      { price: own ?? hit?.variant.price ?? 0, ...(cost !== undefined && own === undefined ? { cost } : {}), ...(t ? { time: t } : {}) },
      uses,
      items,
    );
    return {
      name: hit ? displayName(hit) : artnr,
      qty: q,
      unit: hit?.product.unit ?? 'stk',
      price: p.price,
      // Whole kroner per line (a textile m² price × 0,1 m² gives øre), so the quote's lines add up to its sum
      sum: Math.round(q * p.price),
      artnr,
      // A summed price is from OMS item prices, not a placeholder (the example price list is flagged in the kalkyle)
      placeholder: !hit || (p.strategy === 'fast' && !!hit.variant.placeholder),
      group: resolveGroup(hit?.product.group).subgroup.id,
      cost: p.cost,
      dg: p.dg,
      strategy: p.strategy,
      transfer: p.transfer,
      ...(p.transfer === 'blandet' ? { terms: pricing.terms[hit?.product.id ?? ''] ?? 'Delvis leie, delvis kjøp' } : {}),
      time: p.time,
      // What it is built of, for «Slik er det regnet» in the kalkyle
      ...(uses?.length ? { uses: uses.filter((u) => u.qty > 0) } : {}),
      payer: 'utstiller',
      ...extra,
    };
  };

  // Walls and frame. Stand walls the organiser pays are built and billed by the organiser: they are left out of the
  // exhibitor's structure, and only their colour, when it is not the organiser's, is the exhibitor's plate swap.
  const mods = builtModules(v);
  const points = wallPoints(mods);
  // Takdrager are laid against the walls they can stand on: a lav vegg holds none (V23)
  const tall = beamWalls(mods);
  const laid = variantBeams(v, tall.mods, tall.points, rules.beam);
  const lift = liftBeams(v, rules, laid.all, tall.points, tall.mods);
  // A lifted beam passing another level is one whole length (Byggeregel T16)
  const standard = withJoins(laid.standard, lift);
  const inner = withJoins(laid.inner, lift);
  const all = withJoins(laid.all, lift);
  const support = withJoins(laid.support, lift);
  const hooks = beamHooks(all, tall.points, lift);
  const wallsById = new Map(v.walls.map((w) => [w.id, w]));
  const kindOf = (m: BuiltModule): WallKind => {
    const w = wallsById.get(m.wallId);
    return w ? wallKind(w) : 'inner';
  };
  const organiserPays = standWalls.payer === 'arrangør';
  // A stand wall never carries a door (D1), so every module of one is the organiser's when they pay
  const standOf = (m: BuiltModule) => organiserPays && kindOf(m) === 'stand';
  // A stand wall module split by a wall meeting it between its posts (Byggeregel V10, V11): the organiser keeps and bills the
  // whole module it was, the exhibitor pays the split, its parts and the post between them (Bjørn 14.11.2026)
  const theirs = [
    ...mods.filter((m) => standOf(m) && !m.whole),
    ...splitWholes(
      mods.filter((m) => standOf(m) && m.whole),
      standWalls.ral,
    ),
  ];
  const theirSet = new Set(theirs);
  const ours = mods.filter((m) => !theirSet.has(m));
  const theirPoints = wallPoints(theirs);
  const ourPoints = new Map([...wallPoints(ours)].filter(([k]) => !theirPoints.has(k)));
  // Every post on the sketch: wall posts, then the posts only the standard takdrager need, then the drawn ones'
  const allPosts = new Map(points);
  const ownPosts = (b: BeamLayout) => {
    let n = 0;
    for (const [k, p] of b.posts) {
      if (allPosts.has(k)) continue;
      allPosts.set(k, p);
      n++;
    }
    return n;
  };
  const standardPosts = ownPosts(standard);
  const innerPosts = ownPosts(inner);
  const beamPosts = standardPosts + innerPosts;
  // A plate printed over is the organiser's plate with the print on it: no swap, whatever colour it once had
  const hidden = hiddenPlates(v);
  const swaps = theirs.filter((m) => m.plate !== standWalls.ral && !hidden.has(m.key)).map((m) => m.plate);
  // Takdrager follow the stand walls (docs/vegger.md). Every beam the app lays out today is a standard beam, derived from
  // and supporting the stand walls, so the organiser pays them, with their own posts, when it pays the stand walls. Open
  // area without stand walls (island) gets no beams from the organiser: the exhibitor pays them in full. Beams the
  // customer draws (innvendige takdragere) are always the exhibitor's.
  const organiserBeams = theirs.length > 0 && standard.segments.length > 0;
  const ourBeams: BeamLayout = organiserBeams ? inner : all;
  const walled = mods.filter((m) => !m.opening);
  // A wall stands free without the takdrager frame: foot plates on its posts. With beams the stand walls are in the
  // frame. The plates are the customer's choice (no beams), so the exhibitor's even under the organiser's walls.
  // A drawn takdrager's own posts stand on plates too, across the beam, unless a beam drawn the other way meets them.
  // A raised wall on foot plates, or over 3080, gets wires in their place (Byggeregel S9)
  const { feet: freeWallFeet, wires } = wallHolds(v, mods, all, standard, rules);
  const wallFeet = [...freeWallFeet, ...inner.feet];
  const prod = production(v, rules, '');
  // Byggeregel V20: an upper plate in the customer's colour facing a neighbour gets the organiser's plate behind it
  const back = backToBack(v, rules, mods, standWalls.ral);
  // K23: a counter over a foot plate stands on inserts 700
  // (under walls and takdrager posts, S2 and T12, and under free-standing textile walls, X8)
  const floor = floorOf(wallFeet, allPosts.values(), textileFootRects(v, prod.free));
  const plates = [...floor.supports, ...floor.textile];
  const inserts = counterInserts(v, placeContext(rules, catalog), plates);
  // Foga structure of what the exhibitor orders: posts, walled modules, headers and beam lengths are counted from it
  const foga = structureOf({
    mods: ours,
    posts: ourPoints.size + (organiserBeams ? innerPosts : beamPosts),
    beams: ourBeams,
    hooks: hookCount(organiserBeams ? hooks.filter((h) => h.inner) : hooks),
    lift: liftCount(lift),
    production: prod,
    swaps,
    wallFeet: wallFeet.length + prod.doors.reduce((a, d) => a + d.own.length, 0),
    bareAt: wallFeet.filter((f) => ourPoints.has(pointKey(f.at))).map((f) => f.at),
    barePosts: inner.feet.length,
    curtain: (a) => idx.byArtnr.get(a)?.product.opening === 'curtain',
    shelves: shelfBrackets(v, rules),
    counters: builtCounterParts(v),
    counterInserts: [...inserts.values()].reduce((a, n) => a + n.length, 0),
    all: mods,
    wires: wires.length,
    back,
  });
  // Wall posts are shared between modules: each module (door and curtain included) carries an equal share of the
  // posts of its builder
  const share = (nPosts: number, nMods: number) => (nMods ? nPosts / nMods : 0);
  // Lav vegg stands on its own shorter posts (lowLines): they are not shared with the standard modules
  const lowPoints = lowPostsIn(wallPosts(ours, all.posts.values()));
  const ourShare = share(ourPoints.size - lowPoints.filter((p) => ourPoints.has(pointKey(p.at))).length, ours.filter((m) => m.low === undefined).length);
  // The standard module's section, from the post's foot (foga/section.ts)
  const standardSection = wallSection(sizes.postLength, sizes.postLength);
  const sectionUses = (s: Pick<WallSection, 'rails' | 'felts'>, cc: number, n: number, whole = sizes.cc): Use[] => {
    const short = cc < whole;
    return [
      ...[...countBy(s.rails.toReversed().map((x) => x.profile))].map(([code, k]): Use => ({ id: ITEM.rail(code, wallSpan(cc)), qty: k * n })),
      // Each felt's plate by its size (calc/plates.ts)
      ...s.felts.flatMap((f) => plateUses(plateWidth(cc), f.plate, n)),
      // A shorter module (V1): every rail cut; its plate is a size of the range, never cut on the job
      ...(short ? [{ id: ITEM.railCut, qty: s.rails.length * n }] : []),
    ];
  };
  const openingUses = (n: number, curtain: boolean): Use[] => [
    ...sectionUses(openingSection(sizes.postLength, curtain), sizes.cc, n),
    { id: ITEM.post(), qty: n * ourShare },
    { id: ITEM.module, qty: n },
  ];
  const wallUses = (list: readonly { cc: number }[], postShare = ourShare): Use[] => [
    ...[...countBy(list.map((m) => String(Math.round(m.cc * 1000))))].flatMap(([k, n]) => sectionUses(standardSection, Number(k), n)),
    { id: ITEM.post(), qty: list.length * postShare },
    { id: ITEM.module, qty: list.length },
  ];

  return {
    v,
    rules,
    pricing,
    standWalls,
    idx,
    sys: catalog.system,
    sizes,
    line,
    built: { foga: true },
    mods,
    kindOf,
    walled,
    theirs,
    ours,
    theirPoints,
    ourPoints,
    allPosts,
    beams: { standard, inner, all, support, hooks },
    lift,
    standardPosts,
    innerPosts,
    beamPosts,
    organiserBeams,
    swaps,
    wires,
    back,
    freeWallFeet,
    wallFeet,
    inserts,
    floor,
    plates,
    prod,
    foga,
    share,
    ourShare,
    sectionUses,
    openingUses,
    wallUses,
    lmOf: (b) => beamSpecs(b).reduce((a, x) => a + x.lengthMm, 0) / 1000,
  };
}

/** «1 lengde», «3 lengder». */
export const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function countBy(items: string[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const i of items) m.set(i, (m.get(i) ?? 0) + 1);
  return m;
}

/** A line goes to the organiser instead of the exhibitor. */
export const toOrganiser = (l: CalcLine): CalcLine => ({ ...l, payer: 'arrangør' });
