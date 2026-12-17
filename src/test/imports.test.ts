// No circular imports between source files, and every import goes down the layers (docs/arkitektur.md). A cycle works
// as long as only functions cross it, and breaks the day one of the files computes a constant from the other at load
// time, so this keeps the graph a tree of layers. Type-only imports (`import type`) are left out: they vanish at build
// time and cannot break anything. An import that brings both types and values counts as a value import.
import { describe, expect, it } from 'vitest';

const SRC = import.meta.glob<string>(['../**/*.ts', '../**/*.tsx', '!../**/*.test.ts', '!../**/*.test.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
});
/** Source files by path under src/ (`calc/beams/beams.ts`). */
// The glob names the files beside this one `./x`, the rest `../dir/x`
const files = new Map(Object.entries(SRC).map(([k, text]) => [k.startsWith('./') ? `test/${k.slice(2)}` : k.replace(/^\.\.\//, ''), text]));

/**
 * The layers, lowest first: a file may import from its own layer and those under it, never from one above. Foga's
 * system data and geometry at the bottom, the screen at the top; the app's entry (main.tsx) and the test helpers stand
 * over everything. Why this order: docs/arkitektur.md.
 */
export const LAYERS = ['foga', 'rules', 'domain', 'catalog', 'cost', 'pricing', 'calc', 'persistence', 'state', 'ui'] as const;
const TOP = new Set(['main.tsx', 'test']);

/** The layer of a file, by its top folder: an index in LAYERS, LAYERS.length for the entry and test helpers, or null
 *  for a folder that has no layer. */
export function layerOf(file: string): number | null {
  const top = file.split('/')[0];
  if (TOP.has(top)) return LAYERS.length;
  const i = (LAYERS as readonly string[]).indexOf(top);
  return i < 0 ? null : i;
}

/**
 * Imports that go up the layers today, each to be moved away (docs/arkitektur.md, «Kjente brudd»). The list may only
 * shrink: a new import up fails, and so does a line here that no longer happens, so it is taken out when it is fixed.
 */
export const ALLOWED_UP = [
  'catalog/edits.ts → persistence/csv.ts',
  'domain/faces.ts → catalog/defaultCatalog.ts',
  'domain/textile/asBuilt.ts → calc/textile/inFrame.ts',
  'domain/textile/fixings.ts → calc/supports.ts',
  'domain/textile/fixings.ts → calc/textile/common.ts',
  'domain/variant.ts → pricing/data.ts',
  'foga/engine.ts → catalog/groups.ts',
  'foga/engine.ts → domain/plateRange.ts',
  'foga/fromVariant.ts → calc/beams/beamHooks.ts',
  'foga/fromVariant.ts → calc/beams/beamLift.ts',
  'foga/fromVariant.ts → calc/beams/beams.ts',
  'foga/fromVariant.ts → calc/textile/production.ts',
  'foga/fromVariant.ts → domain/counters.ts',
  'foga/fromVariant.ts → domain/grid.ts',
  'foga/fromVariant.ts → domain/shelves/brackets.ts',
  'foga/fromVariant.ts → domain/walls.ts',
  'foga/recipes.ts → rules/rules.ts',
];

/** Every import from a lower layer to a higher one, as `from → to`, sorted. */
export function upward(graph: Map<string, string[]>): string[] {
  const out: string[] = [];
  for (const [f, to] of graph) for (const t of to) if ((layerOf(t) ?? 0) > (layerOf(f) ?? 0)) out.push(`${f} → ${t}`);
  return out.sort();
}

/** Normalised path of `spec` imported from `from`, or null when it is a package. */
function resolve(from: string, spec: string): string | null {
  if (!spec.startsWith('.')) return null;
  const parts = from.split('/').slice(0, -1);
  for (const p of spec.split('/')) {
    if (p === '..') parts.pop();
    else if (p !== '.') parts.push(p);
  }
  const base = parts.join('/');
  return [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find((f) => files.has(f)) ?? null;
}

/** The files a file imports at run time. */
export function runtimeImports(file: string, text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/^(?:import|export)\s+(type\s+)?(?:[^'";]*?\sfrom\s+)?['"]([^'"]+)['"]/gm)) {
    if (m[1]) continue;
    const to = resolve(file, m[2]);
    if (to) out.push(to);
  }
  return out;
}

/** Every import cycle, each as the files around it. */
export function cycles(graph: Map<string, string[]>): string[][] {
  const found: string[][] = [];
  const state = new Map<string, 'open' | 'done'>();
  const stack: string[] = [];
  const visit = (f: string) => {
    state.set(f, 'open');
    stack.push(f);
    for (const to of graph.get(f) ?? []) {
      if (state.get(to) === 'open') found.push([...stack.slice(stack.indexOf(to)), to]);
      else if (!state.has(to)) visit(to);
    }
    stack.pop();
    state.set(f, 'done');
  };
  for (const f of [...graph.keys()].sort()) if (!state.has(f)) visit(f);
  return found;
}

describe('imports', () => {
  const graph = new Map([...files].map(([f, text]) => [f, runtimeImports(f, text)]));

  it('reads the imports of the source files', () => {
    expect(graph.get('calc/beams/beams.ts')).toContain('calc/beams/beamSegments.ts');
    expect(graph.get('domain/walls.ts')).toContain('domain/wallNeeds.ts');
  });

  it('finds a cycle when there is one', () => {
    expect(cycles(new Map([['a', ['b']], ['b', ['c']], ['c', ['a']]]))).toEqual([['a', 'b', 'c', 'a']]);
  });

  it('every top folder has a layer', () => {
    expect([...files.keys()].filter((f) => layerOf(f) === null)).toEqual([]);
  });

  it('knows the layer of a file', () => {
    expect(layerOf('foga/system.ts')).toBe(0);
    expect(layerOf('calc/beams/beams.ts')).toBe(LAYERS.indexOf('calc'));
    expect(layerOf('main.tsx')).toBe(LAYERS.length);
    expect(layerOf('test/examples.ts')).toBe(LAYERS.length);
    expect(layerOf('nowhere/x.ts')).toBeNull();
  });

  it('imports only down the layers, except the known imports up, and that list only shrinks', () => {
    // Also keeps the cost engine free of the price model: pricing/ reads cost/, never the other way
    expect(upward(graph)).toEqual([...ALLOWED_UP].sort());
  });

  it('has no circular imports', () => {
    expect(cycles(graph).map((c) => c.join(' → '))).toEqual([]);
  });
});
