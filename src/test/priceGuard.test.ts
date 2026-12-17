// The real Foga price list and kostgrunnlag (purchase prices) are never published: not in the repo, not on Pages
// (Bjørn, locked). This test reads every file git tracks and fails on what looks like one. It cannot see a price that
// is merely the same as a real one; it stops the whole list or a real basis from being added by mistake.
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** More 8-digit art.nr than this in one file is a price list (the real Foga list has 268; the repo's most is 3). */
const MAX_ARTNR = 60;
/** Two column names of the real price list as Foga's CSV has them. Joined here so this file does not carry them itself
 *  (git tracks it too). */
const COLUMNS = [
  ['pris', 'sek'],
  ['bruten', 'forpakning'],
].map((w) => w.join('_'));
const LIST_HEADER = new RegExp(COLUMNS.join('|'), 'i');

/** Why `text` (the file `name`) looks like a real price list or kostgrunnlag, or null. */
export function priceLeak(name: string, text: string): string | null {
  if (LIST_HEADER.test(text)) return `${name}: har kolonnene til en prisliste`;
  const artnr = new Set(text.match(/(?<!\d)\d{8}(?!\d)/g) ?? []);
  if (artnr.size > MAX_ARTNR) return `${name}: ${artnr.size} artikkelnumre med 8 siffer, som i en prisliste`;
  if (name.endsWith('.json')) {
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      return null;
    }
    const d = data as { format?: unknown; kostversjon?: unknown };
    if (d?.format === 'kostgrunnlag' && d.kostversjon !== 'eksempel') return `${name}: et kostgrunnlag med kostversjon ${String(d.kostversjon)}`;
  }
  return null;
}

const SKIP = /(^|\/)package-lock\.json$|\.(png|jpe?g|gif|ico|woff2?)$/;

describe('no real prices in the repo', () => {
  it('no tracked file looks like the real price list or a real kostgrunnlag', () => {
    const files = execSync('git ls-files', { encoding: 'utf8' })
      .split('\n')
      .filter((f) => f && !SKIP.test(f));
    expect(files.length).toBeGreaterThan(100);
    const leaks = files.flatMap((f) => {
      let text: string;
      try {
        text = readFileSync(f, 'utf8');
      } catch {
        return [];
      }
      return priceLeak(f, text) ?? [];
    });
    expect(leaks).toEqual([]);
  });

  it('finds a price list by its columns or its many art.nr, and a basis by its kostversjon', () => {
    expect(priceLeak('x.csv', `gruppe;artnr;beskrivelse;forpakning;enhet;${COLUMNS[0]}\n`)).toMatch(/kolonnene/);
    const rows = Array.from({ length: 61 }, (_, i) => `${87300000 + i};Profil;1,0`).join('\n');
    expect(priceLeak('liste.txt', rows)).toMatch(/61 artikkelnumre/);
    expect(priceLeak('k.json', JSON.stringify({ format: 'kostgrunnlag', versjon: 2, kostversjon: '2026-11 A' }))).toMatch(/kostversjon 2026-11 A/);
  });

  it('lets the example through: example basis, a few art.nr, ordinary code', () => {
    expect(priceLeak('k.json', JSON.stringify({ format: 'kostgrunnlag', kostversjon: 'eksempel' }))).toBeNull();
    expect(priceLeak('a.ts', 'const a = "87300122"; const b = "87300222";')).toBeNull();
    expect(priceLeak('b.json', '{ "format": "standskisse" }')).toBeNull();
  });
});
