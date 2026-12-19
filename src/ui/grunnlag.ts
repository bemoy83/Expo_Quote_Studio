// The grunnlag the app works with (calc/grunnlag.ts), as one store: the rules, the product list and the kostgrunnlag in
// use, what is derived from them (the catalog index and the place context), the product changes and the kostgrunnlag's
// history. Every change makes a new snapshot with a new grunnlag; nothing in a snapshot is changed in place, so a cache
// kept per grunnlag (calcCache.ts) never gives an old answer. Components read it with useGrunnlag() and re-render on a
// change; other code reads current() when it runs. Loaded from and saved to the browser (persistence/storage.ts).
import { useSyncExternalStore } from 'react';
import { DEFAULT_CATALOG } from '../catalog/defaultCatalog';
import { applyEdits, NO_EDITS, readEdits, type CatalogEdits } from '../catalog/edits';
import { displayName, indexCatalog, placeContext, type CatalogIndex } from '../catalog/lookup';
import { builtProduct } from '../catalog/podium';
import type { Product } from '../catalog/types';
import { grunnlag as makeGrunnlag, type Grunnlag } from '../calc/grunnlag';
import { standsOn, type StandsOn } from '../calc/standsOn';
import { EXAMPLE_BASIS, parseBasis, serializeBasis, type CostBasis } from '../cost/basis';
import { readHistory, withEntry, type HistoryEntry } from '../cost/history';
import type { Floor } from '../calc/footPlates';
import type { PlanRect } from '../domain/counters';
import { doorFloors, type FloorBoxes } from '../domain/doors';
import { objectBoxes, type PlaceContext } from '../domain/objects';
import { soldAs } from '../domain/podiumStock';
import { feil } from '../domain/result';
import type { PlacedObject, Variant } from '../domain/types';
import { keepAside, KEYS, loadCostBasis, loadHistory, loadJsonKept, readKept, saveCostBasis, saveJson, storedText } from '../persistence/storage';
import { pricingFrom } from '../pricing/data';
import { ownInFrame, RULES, type InFrameParams, type Rules } from '../rules/rules';

/** One state of the store: the grunnlag and what the app derives from it. */
export interface Here {
  grunnlag: Grunnlag;
  /** The parts of `grunnlag`, named for short. */
  rules: Rules;
  catalog: Grunnlag['catalog'];
  costBasis: CostBasis;
  pricing: Grunnlag['pricing'];
  /** The catalog looked up by art.nr and wall colour. */
  idx: CatalogIndex;
  /** Where furniture may stand: with the posts of takdrager standing free (Byggeregel K10, Bjørn 16.11.2026) and the foot
   *  plates furniture keeps off (F2), as the calc builds them with this grunnlag. */
  place: PlaceContext;
  /** What a variant's counters stand among with this grunnlag (calc/standsOn.ts). */
  standsOn: (v: Variant) => StandsOn;
  /** The product changes the catalog is made from. */
  edits: CatalogEdits;
  /** Saved versions of the kostgrunnlag, newest first (cost/history.ts). */
  costHistory: readonly HistoryEntry[];
}

export const DEFAULT_IN_FRAME = RULES.textile.inFrame;

const withInFrame = (p: Partial<InFrameParams>): Rules => ({ ...RULES, textile: { ...RULES.textile, inFrame: { ...RULES.textile.inFrame, ...p } } });
const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** The product changes kept in this browser, checked (readEdits). Changes that cannot be read, whole or in part, are kept
 *  aside as they were stored, not written over (persistence/storage.ts), and the rest is used. */
function loadEdits(): CatalogEdits {
  const text = storedText(KEYS.catalog);
  const read = readKept(KEYS.catalog, (t) => {
    let x: unknown;
    try {
      x = JSON.parse(t);
    } catch {
      return { ok: false, error: feil('lager-ikke-json') };
    }
    const r = readEdits(x, DEFAULT_CATALOG);
    return r ? { ok: true, value: r } : { ok: false, error: feil('lager-ukjent-format') };
  });
  if (!read) return NO_EDITS;
  if (read.dropped && text) keepAside(KEYS.catalog, text, feil('katalog-endringer-ubrukelige', { antall: read.dropped }));
  return read.edits;
}

/** The snapshot for a grunnlag. `before`: the one it replaces, whose derived parts are kept where their inputs are the same. */
function here(g: Grunnlag, edits: CatalogEdits, costHistory: readonly HistoryEntry[], before?: Here): Here {
  const idx = before && before.catalog === g.catalog ? before.idx : indexCatalog(g.catalog);
  const on = (v: Variant) => standsOn(v, g);
  const place = { ...placeContext(g.rules, g.catalog), posts: (v: Variant) => on(v).posts, plates: (v: Variant) => on(v).plates };
  return { grunnlag: g, rules: g.rules, catalog: g.catalog, costBasis: g.costBasis, pricing: g.pricing, idx, place, standsOn: on, edits, costHistory };
}

function load(): Here {
  const edits = loadEdits();
  const rules = withInFrame(ownInFrame(loadJsonKept<Partial<InFrameParams>>(KEYS.inFrame, {}, isRecord)));
  // The kostgrunnlag: a file loaded in this browser, else the example. One that cannot be read is kept and shown in the
  // banner (persistence/storage.ts, ui/shell/StorageNotice.tsx).
  const costBasis = loadCostBasis() ?? EXAMPLE_BASIS;
  const g = makeGrunnlag({ rules, catalog: applyEdits(DEFAULT_CATALOG, edits), costBasis }, pricingFrom(costBasis, rules));
  return here(g, edits, loadHistory(readHistory));
}

let state: Here = load();
const listeners = new Set<() => void>();

/** The store's state now. For code that runs on an event or in a calculation; a component uses useGrunnlag(). */
export const current = (): Here => state;
export const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
/** The grunnlag in use, re-rendering the component when it changes. */
export const useGrunnlag = (): Here => useSyncExternalStore(subscribe, current);

function set(next: Here) {
  state = next;
  listeners.forEach((fn) => fn());
}
const withParts = (p: Partial<{ rules: Rules; catalog: Grunnlag['catalog']; costBasis: CostBasis }>, edits = state.edits, history = state.costHistory) => {
  const g = state.grunnlag;
  const parts = { rules: p.rules ?? g.rules, catalog: p.catalog ?? g.catalog, costBasis: p.costBasis ?? g.costBasis };
  set(
    here(
      makeGrunnlag(parts, parts.costBasis === g.costBasis && parts.rules === g.rules ? g.pricing : pricingFrom(parts.costBasis, parts.rules)),
      edits,
      history,
      state,
    ),
  );
};

/** Use and keep the product changes `e`. */
export function setCatalogEdits(e: CatalogEdits) {
  saveJson(KEYS.catalog, e);
  withParts({ catalog: applyEdits(DEFAULT_CATALOG, e) }, e);
}

/** Use and keep the production assumptions for a textile frame (Kostgrunnlag › Regler). */
export function setInFrame(p: InFrameParams) {
  saveJson(KEYS.inFrame, ownInFrame(p));
  withParts({ rules: withInFrame(p) });
}

/** Load a kostgrunnlag, or null to go back to the example. False when the browser would not keep it; it is still used
 *  until the page is reloaded. */
export function setCostBasis(b: CostBasis | null): boolean {
  const kept = saveCostBasis(b);
  withParts({ costBasis: b ?? EXAMPLE_BASIS });
  return kept;
}

const keepEntry = (e: HistoryEntry) => {
  const costHistory = withEntry([...state.costHistory], e);
  saveJson(KEYS.costHistory, costHistory);
  return costHistory;
};

/** Use `b`, made from the basis in use by the changes in `entry`, and keep the entry. False as for setCostBasis. */
export function saveBasisVersion(b: CostBasis, entry: HistoryEntry): boolean {
  const history = keepEntry(entry);
  const kept = saveCostBasis(b);
  withParts({ costBasis: b }, state.edits, history);
  return kept;
}

/** Back to the basis the newest saved version replaced; kept in the history as a version of its own. An error text
 *  when there is none, or it cannot be read. */
export function revertBasis(at: string): string | null {
  const last = state.costHistory[0];
  if (!last) return 'Ingen tidligere versjon';
  const read = last.before === null ? null : parseBasis(last.before);
  if (read && !read.ok) return read.error;
  const back = read ? read.basis : null;
  const now = state.costBasis;
  const history = keepEntry({
    at,
    version: back?.version ?? 'eksempel',
    from: now.version,
    comment: `Tilbake til ${back ? back.version : 'eksempeltall'}`,
    changes: [],
    before: now === EXAMPLE_BASIS ? null : serializeBasis(now),
  });
  saveCostBasis(back);
  withParts({ costBasis: back ?? EXAMPLE_BASIS }, state.edits, history);
  return null;
}

// Lookups in the grunnlag in use, read when they are called

export const productOf = (artnr: string): Product | undefined => current().idx.byArtnr.get(artnr)?.product;

export const plateColor = (ral: string) => current().idx.wallByRal.get(ral)?.variant.color ?? '#ddd';
export const plateName = (ral: string) => current().idx.wallByRal.get(ral)?.variant.name ?? `RAL ${ral}`;

/** Wall colours: the variants of the wall product (level 1). */
export const wallPlates = () => {
  const { catalog } = current();
  return catalog.products.find((p) => p.id === catalog.system.wall)?.variants ?? [];
};

/** Disker og podier (Byggeregel K13): the product built on site for a function (`disker`, `podier`). */
export const builtOf = (func: string) => builtProduct(current().catalog.products, func);
export const isCounter = (artnr: string) => current().place.isCounter(artnr);

/** Furniture, counters and the doors' own free floor as boxes: none may stand in a door's free floor (Byggeregel D7). */
export const floorBoxes: FloorBoxes = (v) => {
  const { place } = current();
  return [...v.objects.flatMap((o) => objectBoxes(place, o)), ...doorFloors(v, place.swings)];
};

export const openingProducts = () => current().catalog.products.filter((p) => p.opening);

/** What an art.nr is called: its name in the product list, the same as the calc and the quote (`displayName`): «Bardisk»,
 *  «Podie 50 × 50 75 cm» (Bjørn 14.11.2026: every name comes from the product list). */
export const artnrName = (artnr: string) => {
  const r = current().idx.byArtnr.get(artnr);
  return r ? displayName(r) : artnr;
};

/** The name of a counter of Disker og podier: the standard item it is (K22), else the product it is built as on site,
 *  «Disk» or «Podie» (K13). */
export const counterName = (o: Pick<PlacedObject, 'product' | 'sections'>) => artnrName(soldAs(o));

/** Every foot plate of a variant (Byggeregel K23). */
export const footPlatesOf = (v: Variant): readonly PlanRect[] => current().standsOn(v).plates;

/** What lies on the floor of a variant, as the calc lays it out (Byggeregel F2). */
export const floorOfVariant = (v: Variant): Floor => current().standsOn(v).floor;
