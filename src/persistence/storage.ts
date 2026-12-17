// All localStorage access goes through here. One key per kind of data.
import { parseBasis, serializeBasis, type CostBasis } from '../cost/basis';
import { parse, serialize, type Sketch } from './file';

export const KEYS = {
  sketch: 'expo-quote-studio.sketch',
  catalog: 'expo-quote-studio.catalog',
  inFrame: 'expo-quote-studio.inframe',
  layout: 'expo-quote-studio.layout',
  theme: 'expo-quote-studio.theme',
  /** The kostgrunnlag loaded from a file. Only in this browser; never sent anywhere. */
  costBasis: 'expo-quote-studio.kostgrunnlag',
  /** Saved versions of the kostgrunnlag, with the basis each replaced. Only in this browser, like the basis. */
  costHistory: 'expo-quote-studio.kostgrunnlag-historikk',
  /** A kostgrunnlag or history this app version could not read, kept as it was so nothing is lost (17.12.2026). */
  costBasisUnread: 'expo-quote-studio.kostgrunnlag-ulest',
  costHistoryUnread: 'expo-quote-studio.kostgrunnlag-historikk-ulest',
} as const;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function remove(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // nothing stored, or storage blocked: either way it is gone
  }
}

export function loadSketch(): Sketch | null {
  const text = read(KEYS.sketch);
  if (!text) return null;
  const res = parse(text);
  return res.ok ? res.sketch : null;
}

export const saveSketch = (s: Sketch) => write(KEYS.sketch, serialize(s));

export function loadJson<T>(key: string, fallback: T): T {
  const text = read(key);
  if (!text) return fallback;
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

export const saveJson = (key: string, value: unknown) => write(key, JSON.stringify(value));

/** Light or dark, or follow the system. index.html reads the same key before the first paint. */
export type Theme = 'system' | 'light' | 'dark';

export function loadTheme(): Theme {
  const t = read(KEYS.theme);
  return t === 'light' || t === 'dark' ? t : 'system';
}

export const saveTheme = (t: Theme) => write(KEYS.theme, t);

/** What could not be read: the stored text as it was, and why. */
export interface Unread {
  text: string;
  error: string;
}

/** Keep `text` under `key` unless the same text is already there: the first copy is never written over by a later one. */
function keep(key: string, text: string) {
  if (read(key) === null) write(key, text);
}

/**
 * The kostgrunnlag kept in this browser, or null for the example. A stored basis this version cannot read is not
 * dropped in silence: its text is kept under its own key (the next save would otherwise write over it) and returned
 * with the reason, so the page can say so and offer it for download.
 */
export function loadCostBasis(): { basis: CostBasis | null; unread: Unread | null } {
  const text = read(KEYS.costBasis);
  if (text) {
    const r = parseBasis(text);
    if (r.ok) return { basis: r.basis, unread: loadUnreadBasis() };
    keep(KEYS.costBasisUnread, text);
  }
  return { basis: null, unread: loadUnreadBasis() };
}

/** A kostgrunnlag kept because it could not be read, with why it cannot be read now. */
function loadUnreadBasis(): Unread | null {
  const text = read(KEYS.costBasisUnread);
  if (!text) return null;
  const r = parseBasis(text);
  return { text, error: r.ok ? 'Den kan leses nå; last den ned og inn igjen.' : r.error };
}

/** Forget a kostgrunnlag kept because it could not be read. */
export const dropUnreadBasis = () => remove(KEYS.costBasisUnread);

/** The stored kostgrunnlag history as JSON, or [] when there is none. When it is not JSON, or `valid` keeps fewer
 *  entries than it has, the text is kept under its own key before anything writes over it. */
export function loadHistory<T>(valid: (x: unknown) => T[]): T[] {
  const text = read(KEYS.costHistory);
  if (!text) return [];
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    keep(KEYS.costHistoryUnread, text);
    return [];
  }
  const out = valid(data);
  if (!Array.isArray(data) || out.length < data.length) keep(KEYS.costHistoryUnread, text);
  return out;
}

/** Keep a kostgrunnlag in this browser, or null to go back to the example. False when the browser would not store it. */
export function saveCostBasis(b: CostBasis | null): boolean {
  if (!b) {
    remove(KEYS.costBasis);
    return true;
  }
  return write(KEYS.costBasis, serializeBasis(b));
}
