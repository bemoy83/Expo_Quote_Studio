// A compact, lossless text of a calc result for the fixture snapshots (fixtures.test.ts): the same values as the
// object, but one line per list element or field instead of one line per property, so the snapshot stays readable and
// small. Maps and sets are written as sorted entries. JSON drops `undefined` fields and writes NaN as null: a value that
// changes between those is the one thing this cannot see.

/** `x` with maps and sets as sorted arrays, so JSON can write it. */
function plain(x: unknown): unknown {
  if (x instanceof Map) return [...x.entries()].map(([k, v]) => [plain(k), plain(v)]).sort((a, b) => (JSON.stringify(a[0]) < JSON.stringify(b[0]) ? -1 : 1));
  if (x instanceof Set) return [...x].map(plain).sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1));
  if (Array.isArray(x)) return x.map(plain);
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, plain(v)]));
  return x;
}

/** An object as text: each field on its own line; a list one element per line under its name, a nested object's fields
 *  under its name the same way. */
export function project(x: object, indent = ''): string {
  const out: string[] = [];
  for (const [k, raw] of Object.entries(x)) {
    if (raw === undefined) continue;
    const v = plain(raw);
    if (Array.isArray(v)) {
      out.push(`${indent}${k} [${v.length}]`);
      for (const e of v) out.push(`${indent}  ${JSON.stringify(e)}`);
    } else if (v && typeof v === 'object' && !(raw instanceof Map) && !(raw instanceof Set)) {
      out.push(`${indent}${k}:`);
      out.push(project(v, `${indent}  `));
    } else out.push(`${indent}${k} ${JSON.stringify(v)}`);
  }
  return out.join('\n');
}
