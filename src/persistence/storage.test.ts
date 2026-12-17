import { beforeEach, describe, expect, it } from 'vitest';
import { KEYS, loadCostBasis, loadHistory, saveCostBasis } from './storage';
import { EXAMPLE_BASIS, parseBasis } from '../cost/basis';

const mem = new Map<string, string>();
beforeEach(() => {
  mem.clear();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  };
});

describe('a stored kostgrunnlag that cannot be read', () => {
  it('is kept under its own key with the reason, and a later save does not lose it', () => {
    const old = JSON.stringify({ format: 'kostgrunnlag', versjon: 1, kostversjon: '2026-11 A', dato: '2026-11-07' });
    mem.set(KEYS.costBasis, old);
    const r = loadCostBasis();
    expect(r.basis).toBeNull();
    expect(r.unread?.text).toBe(old);
    expect(r.unread?.error).toMatch(/filversjon/);
    const b = parseBasis(JSON.stringify({ format: 'kostgrunnlag', versjon: 2, kostversjon: '2026-12 A', dato: '2026-12-17' }));
    if (!b.ok) throw new Error(b.error);
    saveCostBasis(b.basis);
    const again = loadCostBasis();
    expect(again.basis?.version).toBe('2026-12 A');
    expect(again.unread?.text).toBe(old);
  });

  it('nothing stored, or a good one: no warning', () => {
    expect(loadCostBasis()).toEqual({ basis: null, unread: null });
    saveCostBasis({ ...EXAMPLE_BASIS, version: '2026-12 A', fromExample: [...EXAMPLE_BASIS.fromExample] });
    expect(loadCostBasis().unread).toBeNull();
  });
});

describe('the stored history', () => {
  const valid = (x: unknown) => (Array.isArray(x) ? x.filter((e): e is { ok: true } => (e as { ok?: boolean })?.ok === true) : []);
  it('keeps the text when entries are dropped or it is not JSON', () => {
    mem.set(KEYS.costHistory, JSON.stringify([{ ok: true }, { ok: false }]));
    expect(loadHistory(valid)).toEqual([{ ok: true }]);
    expect(mem.get(KEYS.costHistoryUnread)).toBe(JSON.stringify([{ ok: true }, { ok: false }]));
    mem.clear();
    mem.set(KEYS.costHistory, '{nope');
    expect(loadHistory(valid)).toEqual([]);
    expect(mem.get(KEYS.costHistoryUnread)).toBe('{nope');
  });
  it('a whole history leaves nothing behind', () => {
    mem.set(KEYS.costHistory, JSON.stringify([{ ok: true }]));
    expect(loadHistory(valid)).toHaveLength(1);
    expect(mem.has(KEYS.costHistoryUnread)).toBe(false);
  });
});
