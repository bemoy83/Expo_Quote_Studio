// CSV for Excel in Norway: semicolon-separated, quoted where needed, with a BOM so it opens directly. Reading a table
// someone pasted or opened is in catalog/edits.ts (parseTable).
import { resolveGroup } from '../catalog/groups';
import type { CatalogRow } from '../catalog/edits';

const cell = (x: string | number) => {
  const s = String(x);
  return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCsvText(rows: (string | number)[][]): string {
  return '\ufeff' + rows.map((r) => r.map(cell).join(';')).join('\n');
}

const num = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');

/** The product list as CSV, for the «Last ned» on the product list page. */
export function toCSV(rows: CatalogRow[]): string {
  const out = [['Varenr', 'Navn', 'Kortnavn', 'Enhet', 'Gruppe', 'Undergruppe', 'Pris', 'Status']];
  for (const r of rows) {
    const g = resolveGroup(r.group);
    out.push([
      r.artnr,
      r.variant ? `${r.product} ${r.variant}` : r.product,
      r.short,
      r.unit,
      g.group.name,
      g.subgroup.name,
      r.article || r.engine ? '' : num(r.price),
      r.article ? 'Artikkel' : r.engine ? 'Kostmotor' : r.placeholder ? 'Plassholder' : 'Bekreftet',
    ]);
  }
  return toCsvText(out);
}
