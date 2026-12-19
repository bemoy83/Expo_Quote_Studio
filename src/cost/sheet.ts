// The kostgrunnlag as a spreadsheet for whoever owns the numbers (økonomi sets them: docs/kostmodell.md, Tallene): one
// row per number with its owner, value, status, source and what a public source recommends. Filled in and read back,
// the rows become changes on the Kostgrunnlag page and are saved as a new version the same way as an edit there.
// Semicolons and decimal commas, so Excel in Norwegian opens it as columns. docs/kostmodell.md.
import { FIELD_STATUSES, readStatus, type FieldNote } from './basis';
import type { Field } from './fields';
import { parseNumber } from './history';
import { EPS } from '../domain/geom';

const HEAD = ['Sti', 'Eier', 'Gruppe', 'Tall', 'Enhet', 'Verdi', 'Status', 'Kilde', 'Satt av', 'Dato', 'Anbefalt', 'Lenke'] as const;

/** A share is written as percent (12 for 12 %), as on the page. */
const shown = (f: Pick<Field, 'unit'>, v: number) => (f.unit === '%' ? v * 100 : v);
const num = (v: number) => String(Math.round(v * 1e6) / 1e6).replace('.', ',');

function cell(x: string): string {
  return /[;"\n\r]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x;
}

/** The numbers as a spreadsheet (CSV, `;`), with a byte-order mark so Excel reads æøå. */
export function toSheet(fields: readonly Field[]): string {
  const rows = fields.map((f) => [
    f.path,
    f.owner,
    f.group,
    f.label,
    f.unit,
    num(shown(f, f.value)),
    f.status,
    f.source,
    f.by ?? '',
    f.date,
    f.recommendation ? `${f.recommendation.value !== undefined ? `${num(shown(f, f.recommendation.value))} ${f.unit}: ` : ''}${f.recommendation.text}` : '',
    f.recommendation?.url ?? '',
  ]);
  return `\uFEFF${[HEAD as readonly string[], ...rows].map((r) => r.map(cell).join(';')).join('\r\n')}\r\n`;
}

/** CSV rows: `;`, `,` or tab between cells (the separator the header row uses), quotes around cells that need them. */
function readRows(text: string): string[][] {
  const t = text.replace(/^\uFEFF/, '');
  const first = t.split(/\r?\n/, 1)[0] ?? '';
  const sep = first.includes(';') ? ';' : first.includes('\t') ? '\t' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let c = '';
  let quoted = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (quoted) {
      if (ch === '"' && t[i + 1] === '"') {
        c += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else c += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      row.push(c);
      c = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && t[i + 1] === '\n') i++;
      row.push(c);
      rows.push(row);
      row = [];
      c = '';
    } else c += ch;
  }
  if (c || row.length) rows.push([...row, c]);
  return rows.filter((r) => r.some((x) => x.trim()));
}

export interface SheetChange {
  field: Field;
  value: number;
  note: FieldNote;
}

/**
 * A filled-in sheet read back: one change per row whose value, status, source or name differs from the number's now.
 * A row needs Sti and Verdi; Status, Kilde and Satt av are kept where given. A changed value without a status is
 * «fastsatt». Paths the basis does not have and values that are not numbers are named, not guessed.
 */
export function readSheet(text: string, fields: readonly Field[], date: string): { changes: SheetChange[]; unknown: string[]; bad: string[]; rows: number } {
  const [head, ...body] = readRows(text);
  const col = (name: (typeof HEAD)[number]) => (head ?? []).findIndex((h) => h.trim().toLowerCase() === name.toLowerCase());
  const at = { path: col('Sti'), value: col('Verdi'), status: col('Status'), source: col('Kilde'), by: col('Satt av') };
  if (at.path < 0 || at.value < 0) return { changes: [], unknown: [], bad: ['Regnearket mangler kolonnene Sti og Verdi.'], rows: 0 };
  const byPath = new Map(fields.map((f) => [f.path, f]));
  const changes: SheetChange[] = [];
  const unknown: string[] = [];
  const bad: string[] = [];
  for (const r of body) {
    const path = (r[at.path] ?? '').trim();
    if (!path) continue;
    const f = byPath.get(path);
    if (!f) {
      unknown.push(path);
      continue;
    }
    const n = parseNumber(r[at.value] ?? '');
    if (n === null) {
      bad.push(`${path}: «${r[at.value] ?? ''}» er ikke et tall`);
      continue;
    }
    const value = f.unit === '%' ? n / 100 : n;
    const rawStatus = at.status >= 0 ? (r[at.status] ?? '').trim() : '';
    const status = rawStatus ? readStatus(rawStatus) : undefined;
    if (rawStatus && !status) {
      bad.push(`${path}: status «${rawStatus}» (bruk ${FIELD_STATUSES.join(', ')})`);
      continue;
    }
    const source = at.source >= 0 ? (r[at.source] ?? '').trim() : '';
    const by = at.by >= 0 ? (r[at.by] ?? '').trim() : '';
    // The sheet holds six decimals: a value it gives back as written is the same number
    const sameValue = Math.abs(value - f.value) <= EPS * Math.max(1, Math.abs(f.value));
    if (sameValue && (!status || status === f.status) && (!source || source === f.source) && by === (f.by ?? '')) continue;
    changes.push({
      field: f,
      value: sameValue ? f.value : value,
      note: { status: status ?? (sameValue ? f.status : 'fastsatt'), ...(source ? { kilde: source } : {}), ...(by ? { av: by } : {}), dato: date },
    });
  }
  return { changes, unknown, bad, rows: body.length };
}
