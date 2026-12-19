// Stored data is never lost unseen (persistence/storage.ts, readKept): text that cannot be read is kept aside, an older
// reserve is never written over, and a key whose text could not be kept is not written until it is handled.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newSketch, serialize } from './file';
import { EXAMPLE_BASIS, parseBasis } from '../cost/basis';
import { feilTekst } from '../ui/feilTekster';

/** A localStorage that keeps strings in a map, and can be told to refuse writes (full or blocked). */
function fakeStorage() {
  const m = new Map<string, string>();
  const s = {
    full: false,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (s.full) throw new Error('QuotaExceededError');
      m.set(k, v);
    },
    removeItem: (k: string) => void m.delete(k),
    map: m,
  };
  return s;
}

let store: ReturnType<typeof fakeStorage>;
/** storage.ts as a fresh page load sees it (its memory of unread keys starts empty). */
const load = async () => {
  vi.resetModules();
  return import('./storage');
};

beforeEach(() => {
  store = fakeStorage();
  vi.stubGlobal('localStorage', store);
});
afterEach(() => vi.unstubAllGlobals());

const SKETCH = 'expo-quote-studio.sketch';
const CATALOG = 'expo-quote-studio.catalog';

describe('stored sketch that cannot be read', () => {
  it('a readable sketch opens and nothing is reported', async () => {
    store.map.set(SKETCH, serialize(newSketch()));
    const s = await load();
    expect(s.loadSketch()).not.toBeNull();
    expect(s.unreadStored()).toEqual([]);
  });
  it('broken text is kept as reserve and reported; saving afterwards does not lose it', async () => {
    store.map.set(SKETCH, '{ ikke json');
    const s = await load();
    expect(s.loadSketch()).toBeNull();
    expect(store.map.get(SKETCH + '.reserve')).toBe('{ ikke json');
    expect(s.unreadStored()).toMatchObject([{ key: SKETCH, text: '{ ikke json' }]);
    // The app starts on the example and saves it: the stored text may go, the reserve stays
    expect(s.saveSketch(newSketch())).toBe(true);
    expect(store.map.get(SKETCH + '.reserve')).toBe('{ ikke json');
  });
  it('a sketch from a version that no longer opens is kept with its reason', async () => {
    store.map.set(SKETCH, JSON.stringify({ ...JSON.parse(serialize(newSketch())), versjon: 8 }));
    const s = await load();
    expect(s.loadSketch()).toBeNull();
    expect(feilTekst(s.unreadStored()[0].error)).toMatch(/eldre versjon \(8\)/);
  });
  it('the reserve is shown on the next page load too, until it is thrown away', async () => {
    store.map.set(SKETCH, '{ ikke json');
    (await load()).loadSketch();
    store.map.set(SKETCH, serialize(newSketch()));
    const s = await load();
    expect(s.loadSketch()).not.toBeNull();
    expect(s.unreadStored()).toMatchObject([{ key: SKETCH, text: '{ ikke json' }]);
    s.discardUnread(SKETCH);
    expect(s.unreadStored()).toEqual([]);
    expect(store.map.has(SKETCH + '.reserve')).toBe(false);
  });
  it('an older reserve is never written over: the new text stays in its key, held, until handled', async () => {
    store.map.set(SKETCH + '.reserve', 'eldre');
    store.map.set(SKETCH, 'nyere');
    const s = await load();
    expect(s.loadSketch()).toBeNull();
    expect(store.map.get(SKETCH + '.reserve')).toBe('eldre');
    expect(s.saveSketch(newSketch())).toBe(false);
    expect(store.map.get(SKETCH)).toBe('nyere');
    expect(s.unreadStored()).toMatchObject([{ key: SKETCH, text: 'nyere' }]);
    s.discardUnread(SKETCH);
    expect(s.saveSketch(newSketch())).toBe(true);
  });
  it('when the browser will not keep the copy, the key is held and not written over', async () => {
    store.map.set(SKETCH, '{ ikke json');
    store.full = true;
    const s = await load();
    expect(s.loadSketch()).toBeNull();
    store.full = false;
    expect(s.saveSketch(newSketch())).toBe(false);
    expect(store.map.get(SKETCH)).toBe('{ ikke json');
    expect(s.unreadStored()).toMatchObject([{ key: SKETCH, text: '{ ikke json' }]);
  });
  it('a sketch that opens without an own motif is kept aside whole before the next save', async () => {
    const svgLogo = { id: 'm1', name: 'Logo', ratio: 1, src: 'data:image/svg+xml;utf8,<svg/>' };
    const text = JSON.stringify({ ...JSON.parse(serialize(newSketch())), egneMotiver: [svgLogo] });
    store.map.set(SKETCH, text);
    const s = await load();
    expect(s.loadSketch()?.motifs).toEqual([]);
    expect(store.map.get(SKETCH + '.reserve')).toBe(text);
    expect(feilTekst(s.unreadStored()[0].error)).toMatch(/Logo/);
    expect(s.saveSketch(newSketch())).toBe(true);
    expect(store.map.get(SKETCH + '.reserve')).toBe(text);
  });
  it('starting over puts the stored sketch aside first', async () => {
    store.map.set(SKETCH, 'krasjer');
    const s = await load();
    expect(s.startOver(newSketch())).toBe(true);
    expect(store.map.get(SKETCH + '.reserve')).toBe('krasjer');
    expect(store.map.get(SKETCH)).toBe(serialize(newSketch()));
  });
  it('starting over changes nothing when an older reserve is in the way', async () => {
    store.map.set(SKETCH + '.reserve', 'eldre');
    store.map.set(SKETCH, 'krasjer');
    const s = await load();
    expect(s.startOver(newSketch())).toBe(false);
    expect(store.map.get(SKETCH)).toBe('krasjer');
    expect(store.map.get(SKETCH + '.reserve')).toBe('eldre');
    // Once the sketch is downloaded it may go; the older reserve stays
    expect(s.startOver(newSketch(), true)).toBe(true);
    expect(store.map.get(SKETCH)).toBe(serialize(newSketch()));
    expect(store.map.get(SKETCH + '.reserve')).toBe('eldre');
  });
  it('a full browser makes saveSketch false (the banner offers the file)', async () => {
    const s = await load();
    store.full = true;
    expect(s.saveSketch(newSketch())).toBe(false);
  });
});

describe('other kept keys', () => {
  const isEdits = (x: unknown): x is { version: 1 } => (x as { version?: number } | null)?.version === 1;
  it('product changes of an unknown version are kept as reserve, and the default used', async () => {
    store.map.set(CATALOG, JSON.stringify({ version: 2, variants: {}, added: [] }));
    const s = await load();
    expect(s.loadJsonKept(CATALOG, null, isEdits)).toBeNull();
    expect(store.map.get(CATALOG + '.reserve')).toContain('"version":2');
    expect(s.unreadStored()[0]).toMatchObject({ key: CATALOG, error: { kode: 'lager-ukjent-format' } });
  });
  it('text that is not JSON is kept as reserve', async () => {
    store.map.set(CATALOG, 'ødelagt');
    const s = await load();
    expect(s.loadJsonKept(CATALOG, null, isEdits)).toBeNull();
    expect(s.unreadStored()[0]).toMatchObject({ key: CATALOG, error: { kode: 'lager-ikke-json' }, text: 'ødelagt' });
  });
  it('accepted JSON reads as before, and nothing stored is no problem', async () => {
    store.map.set(CATALOG, JSON.stringify({ version: 1 }));
    const s = await load();
    expect(s.loadJsonKept(CATALOG, null, isEdits)).toEqual({ version: 1 });
    expect(s.loadJsonKept('expo-quote-studio.inframe', {}, (x): x is object => typeof x === 'object')).toEqual({});
    expect(s.unreadStored()).toEqual([]);
  });
});

describe('the stored kostgrunnlag and its history (with #452)', () => {
  const BASIS = 'expo-quote-studio.kostgrunnlag';
  const HISTORY = 'expo-quote-studio.kostgrunnlag-historikk';
  const old = JSON.stringify({ format: 'kostgrunnlag', versjon: 1, kostversjon: '2026-11 A', dato: '2026-11-07' });

  it('one that cannot be read is kept with its reason, and a later save does not lose it', async () => {
    store.map.set(BASIS, old);
    const s = await load();
    expect(s.loadCostBasis()).toBeNull();
    expect(s.unreadStored()).toMatchObject([{ key: BASIS, text: old }]);
    expect(feilTekst(s.unreadStored()[0].error)).toMatch(/filversjon/);
    const b = parseBasis(JSON.stringify({ format: 'kostgrunnlag', versjon: 2, kostversjon: '2026-12 A', dato: '2026-12-17' }));
    if (!b.ok) throw new Error(b.error);
    expect(s.saveCostBasis(b.basis)).toBe(true);
    expect(s.loadCostBasis()?.version).toBe('2026-12 A');
    expect(store.map.get(BASIS + '.reserve')).toBe(old);
  });

  it('nothing stored, or a good one: nothing to report', async () => {
    const s = await load();
    expect(s.loadCostBasis()).toBeNull();
    s.saveCostBasis({ ...EXAMPLE_BASIS, version: '2026-12 A', fromExample: [...EXAMPLE_BASIS.fromExample] });
    expect(s.loadCostBasis()?.version).toBe('2026-12 A');
    expect(s.unreadStored()).toEqual([]);
  });

  it('what the app kept under «-ulest» on 17.12 moves to the reserve once, and is shown like the rest', async () => {
    store.map.set('expo-quote-studio.kostgrunnlag-ulest', old);
    store.map.set('expo-quote-studio.kostgrunnlag-historikk-ulest', '{nope');
    const s = await load();
    expect(s.loadCostBasis()).toBeNull();
    s.loadHistory(() => []);
    expect(store.map.has('expo-quote-studio.kostgrunnlag-ulest')).toBe(false);
    expect(store.map.has('expo-quote-studio.kostgrunnlag-historikk-ulest')).toBe(false);
    expect(store.map.get(BASIS + '.reserve')).toBe(old);
    expect(store.map.get(HISTORY + '.reserve')).toBe('{nope');
    expect(s.unreadStored().map((u) => u.key)).toEqual([BASIS, HISTORY]);
  });

  it('a history with entries that cannot be read keeps the rest and the whole text', async () => {
    const valid = (x: unknown) => (Array.isArray(x) ? x.filter((e): e is { ok: true } => (e as { ok?: boolean })?.ok === true) : []);
    const text = JSON.stringify([{ ok: true }, { ok: false }]);
    store.map.set(HISTORY, text);
    const s = await load();
    expect(s.loadHistory(valid)).toEqual([{ ok: true }]);
    expect(store.map.get(HISTORY + '.reserve')).toBe(text);
    expect(s.unreadStored()[0]).toMatchObject({ key: HISTORY, error: { kode: 'historikk-versjoner-ulest', antall: 1 } });
    expect(feilTekst(s.unreadStored()[0].error)).toBe('1 av versjonene kunne ikke leses');
    store.map.clear();
    store.map.set(HISTORY, JSON.stringify([{ ok: true }]));
    const s2 = await load();
    expect(s2.loadHistory(valid)).toHaveLength(1);
    expect(s2.unreadStored()).toEqual([]);
  });
});
