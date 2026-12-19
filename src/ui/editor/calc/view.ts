// What the kalkyle panel shows, and in what order (docs/prismodell.md §5). Two things the panel reads from here, so a new
// user or a new order is a row in a table, not a branch in the component:
// - who looks at it (`Audience`): the seller today; the customer later, who never sees cost, DG or the organiser's lines.
//   There are no users yet: the app shows `AUDIENCE`.
// - how the lines are listed (`CalcSort`): by product group (the panel's own order), by name, or by what drives the
//   price (largest share of the sum first).
// Pure, with tests (view.test.ts).
import { quoteLines } from '../../../calc/quoteLines';
import type { CalcGroup, CalcLine } from '../../../calc/types';

export type Audience = 'selger' | 'kunde';

/** What one audience sees. Each flag hides a part of the panel; nothing is greyed out. */
export interface CalcView {
  /** Cost, DB and DG, and «Slik er det regnet» under a line. */
  cost: boolean;
  /** The «Internt» fold under the sum: kostgrunnlag, order cost, indirect cost, hours. */
  internal: boolean;
  /** Level 2: the articles the montør picks, under an open group. */
  articles: boolean;
  /** What the organiser is invoiced (stand walls and their takdrager), outside the stand's sum. */
  organiser: boolean;
  /** Placeholder prices and lines without cost marked, with a filter. */
  warnings: boolean;
  /** Choice of order (group, name, price). */
  sort: boolean;
  /** The stand's discount: set it, or only see it. */
  discount: 'edit' | 'show';
  /** Comparison with another variant of the sketch. */
  compare: boolean;
}

export const VIEWS: Record<Audience, CalcView> = {
  selger: { cost: true, internal: true, articles: true, organiser: true, warnings: true, sort: true, discount: 'edit', compare: true },
  kunde: { cost: false, internal: false, articles: false, organiser: false, warnings: false, sort: true, discount: 'show', compare: true },
};

/** Who the app shows the panel to now. Users are not built yet (docs/prismodell.md §5). */
export const AUDIENCE: Audience = 'selger';

export type CalcSort = 'gruppe' | 'navn' | 'pris';

export const SORTS: { value: CalcSort; label: string; title: string }[] = [
  { value: 'gruppe', label: 'Gruppe', title: 'Varegruppe · i samme rekkefølge som panelet og tilbudet' },
  { value: 'navn', label: 'Navn', title: 'Navn · alfabetisk' },
  { value: 'pris', label: 'Pris', title: 'Prisdrivende · størst andel av summen først' },
];

/** Lines narrowed to what needs checking. */
export type CalcFilter = 'plassholder' | 'utenKost' | null;

export const filters: Record<Exclude<CalcFilter, null>, (l: CalcLine) => boolean> = {
  plassholder: (l) => l.placeholder,
  utenKost: (l) => l.cost === null,
};

export interface ShownLine {
  /** The line as the quote shows it: lines that are one quote line (a textile wall's frame and textile) merged. */
  line: CalcLine;
  /** Share of the stand's sum, 0–1. */
  share: number;
  /** The kalkyle lines it is made of, when more than one (calc/quoteLines.ts). */
  parts?: CalcLine[];
}

/** A group's lines as the quote shows them, each with the kalkyle lines it is made of (docs/prismodell.md §5: a textile's
 *  frame and its textile belong together). */
export function quoteRows(lines: readonly CalcLine[]): { line: CalcLine; parts?: CalcLine[] }[] {
  const byKey = new Map<string, CalcLine[]>();
  for (const l of lines) if (l.quote) byKey.set(l.quote.key, [...(byKey.get(l.quote.key) ?? []), l]);
  return quoteLines([...lines]).map((line) => {
    const parts = line.quote ? byKey.get(line.quote.key) : undefined;
    return parts && parts.length > 1 ? { line, parts } : { line };
  });
}

export interface ShownGroup {
  id: string;
  name: string;
  sum: number;
  share: number;
  lines: ShownLine[];
}

/** The panel's list: groups with their lines, or one flat list of lines. */
export type Arranged = { kind: 'groups'; groups: ShownGroup[] } | { kind: 'lines'; lines: ShownLine[] };

const nb = new Intl.Collator('nb', { sensitivity: 'base', numeric: true });

/**
 * The kalkyle's lines in the order asked for. Shares are of the stand's whole sum, also when a filter narrows the list,
 * so a line keeps its share when it is the only one shown. A group a filter leaves empty is left out.
 */
export function arrange(groups: readonly CalcGroup[], sort: CalcSort, filter: CalcFilter = null): Arranged {
  const total = groups.reduce((a, g) => a + g.sum, 0);
  const share = (x: number) => (total > 0 ? x / total : 0);
  const keep = filter ? filters[filter] : () => true;
  const shown = (g: CalcGroup): ShownLine[] =>
    quoteRows(g.lines)
      .filter((r) => keep(r.line))
      .map((r) => ({ ...r, share: share(r.line.sum) }));
  if (sort === 'gruppe')
    return {
      kind: 'groups',
      groups: groups.map((g) => ({ id: g.id, name: g.name, sum: g.sum, share: share(g.sum), lines: shown(g) })).filter((g) => g.lines.length > 0),
    };
  const lines = groups.flatMap(shown);
  lines.sort(
    sort === 'navn'
      ? (a, b) => nb.compare(a.line.name, b.line.name) || b.line.sum - a.line.sum
      : (a, b) => b.line.sum - a.line.sum || nb.compare(a.line.name, b.line.name),
  );
  return { kind: 'lines', lines };
}

/** A line is the same line in two variants when it is the same quote line (a textile wall of one size), else the same
 *  product under the same name (not the article of calc/positions.ts, which joins a door's lines by colour). */
export const compareKey = (l: Pick<CalcLine, 'artnr' | 'name' | 'quote'>) => (l.quote ? `quote|${l.quote.key}` : `${l.artnr}|${l.name}`);

/** What this variant costs against another: per group, per line, and the lines only the other has, by group. Positive =
 *  this one is dearer. */
export interface Comparison {
  name: string;
  sum: number;
  groups: Map<string, number>;
  lines: Map<string, number>;
  /** Groups only the other variant has, with what they cost there. */
  missingGroups: { id: string; name: string; sum: number }[];
  /** Lines only the other variant has, by group id. */
  missingLines: Map<string, CalcLine[]>;
}

export function compare(groups: readonly CalcGroup[], sum: number, other: { name: string; groups: readonly CalcGroup[]; sum: number }): Comparison {
  const sumBy = (gs: readonly CalcGroup[]) => {
    const m = new Map<string, number>();
    for (const l of gs.flatMap((g) => g.lines)) m.set(compareKey(l), (m.get(compareKey(l)) ?? 0) + l.sum);
    return m;
  };
  // Lines only the other has, as the quote shows them
  const rows = (g: CalcGroup) => quoteRows(g.lines).map((r) => r.line);
  const mine = sumBy(groups);
  const theirs = sumBy(other.groups);
  const lines = new Map<string, number>();
  for (const [k, x] of mine) lines.set(k, x - (theirs.get(k) ?? 0));
  const ids = new Set(groups.map((g) => g.id));
  const missingLines = new Map<string, CalcLine[]>();
  for (const g of other.groups) {
    const gone = rows(g).filter((l) => !mine.has(compareKey(l)));
    if (gone.length && ids.has(g.id)) missingLines.set(g.id, gone);
  }
  return {
    name: other.name,
    sum: sum - other.sum,
    groups: new Map(groups.map((g) => [g.id, g.sum - (other.groups.find((o) => o.id === g.id)?.sum ?? 0)])),
    lines,
    missingGroups: other.groups.filter((g) => !ids.has(g.id)).map((g) => ({ id: g.id, name: g.name, sum: g.sum })),
    missingLines,
  };
}
