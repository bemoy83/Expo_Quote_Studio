// docs/kodekart.md is the map a new developer reads first. This test fails when it names a file that is not there,
// so the map cannot drift from the code without someone noticing.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const MAP = 'docs/kodekart.md';
/** Every file in the repo outside node_modules, dist and .git, as relative paths. */
const FILES = (readdirSync('.', { recursive: true }) as string[]).map((f) => f.replaceAll('\\', '/')).filter((f) => !/^(node_modules|dist|\.git)\//.test(f));

/** Where a path in the map can be written from: the repo root, `src/`, `src/ui/` or `docs/`, or the end of a longer path
 *  (the map often names `layers/WallLayer.tsx` inside a row that says it is under `ui/editor/plan/`). */
function found(path: string): boolean {
  if (['', 'src/', 'src/ui/', 'docs/'].some((dir) => existsSync(dir + path))) return true;
  return FILES.some((f) => f.endsWith(`/${path}`));
}

/** File paths in backticks: something with a slash or a code extension, no wildcard. */
export function pathsIn(text: string): string[] {
  return [...new Set([...text.matchAll(/`([^`\s]+\.(?:tsx?|mjs|json|md|css))`/g)].map((m) => m[1]))].filter((p) => !p.includes('*'));
}

describe('kodekart', () => {
  it('names only files that exist', () => {
    const missing = pathsIn(readFileSync(MAP, 'utf8')).filter((p) => !found(p));
    expect(missing, `${MAP} viser til filer som ikke finnes`).toEqual([]);
  });

  it('finds the paths it checks', () => {
    expect(pathsIn('se `calc/calc.ts` og `ui/App.tsx`, ikke `src/**/*.test.ts`')).toEqual(['calc/calc.ts', 'ui/App.tsx']);
    expect(found('calc/calc.ts')).toBe(true);
    expect(found('calc/finnesikke.ts')).toBe(false);
  });
});
