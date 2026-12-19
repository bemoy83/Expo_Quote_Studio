// All localStorage access goes through here. One key per kind of data.
// Nothing stored is lost unseen: text that cannot be read is kept under `<key>.reserve` before anything can write over
// it (`readKept`), and the app shows it until it is downloaded or thrown away (ui/shell/StorageNotice.tsx).
import { parseBasis, serializeBasis, type CostBasis } from '../cost/basis';
import { parse, serialize, type Sketch } from './file';
import { feil, type Feil } from '../domain/result';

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
  /** Where the app 17.12.2026 kept a kostgrunnlag or history it could not read; moved to the reserve (`adopt`). */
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
  // Text that could not be read nor kept aside is still only in this key: nothing writes over it until it is handled
  if (held.has(key)) return false;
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

/** Stored text that could not be read: which key, why, and the text itself (in its reserve, or only here when the
 *  browser would not keep a copy: then its key is held, nothing writes over it). */
export interface Unread {
  key: string;
  error: Feil;
  text: string;
}

export type Reading<T> = { ok: true; value: T } | { ok: false; error: Feil };

const RESERVE = '.reserve';
const reserveOf = (key: string) => key + RESERVE;
/** Unread text this page found, by key. */
const unread = new Map<string, Unread>();
/** Keys whose unread text is only in the key itself: never written until the text is handled. */
const held = new Set<string>();

/**
 * What is stored under `key`, read by `parse`; null when nothing is stored or it cannot be read. Text that cannot be
 * read is kept under `<key>.reserve` first. A reserve already there is never written over: the key is then held, as
 * when the browser would not keep the copy, so the text stays in the key until it is handled (`discardUnread`).
 */
export function readKept<T>(key: string, parse: (text: string) => Reading<T>): T | null {
  const text = read(key);
  if (!text) return null;
  const res = parse(text);
  if (res.ok) return res.value;
  keepAside(key, text, res.error);
  return null;
}

/** Keep `text`, read from `key`, aside as its reserve because it cannot be used as it is (whole or in part), and show it
 *  (unreadStored). A reserve already there is never written over: the key is then held, as when the copy fails. */
export function keepAside(key: string, text: string, error: Feil) {
  const kept = read(reserveOf(key));
  const copied = kept === text || (kept === null && write(reserveOf(key), text));
  if (!copied) held.add(key);
  unread.set(key, { key, error, text });
}

/** Stored text that could not be read, from this page or kept from an earlier one, oldest key first. */
export function unreadStored(): Unread[] {
  const out = new Map(unread);
  for (const key of Object.values(KEYS)) {
    const text = read(reserveOf(key));
    if (text !== null && !out.has(key)) out.set(key, { key, error: feil('lager-ulest'), text });
  }
  return [...out.values()];
}

/** The unread text of `key` is handled (downloaded and thrown away): its reserve goes, and the key is written again. */
export function discardUnread(key: string) {
  unread.delete(key);
  remove(reserveOf(key));
  held.delete(key);
}

/** The text stored under `key` as it is, unread: what the error page offers for download. */
export const storedText = (key: string): string | null => read(key);

/** The sketch stored in this browser, or null when there is none or it cannot be read (then kept, see readKept). One
 *  that opens without some of its own motifs (their image cannot be used) is kept aside whole as well, since the next
 *  save writes it without them. */
export function loadSketch(): Sketch | null {
  return readKept(KEYS.sketch, (text) => {
    const res = parse(text);
    if (!res.ok) return res;
    if (res.dropped?.length) keepAside(KEYS.sketch, text, feil('skisse-motiver-utelatt', { motiver: res.dropped.join(', ') }));
    return { ok: true, value: res.sketch };
  });
}

/** Keep the sketch in this browser. False when it was not kept: storage full or blocked, or the stored text is held. */
export const saveSketch = (s: Sketch) => write(KEYS.sketch, serialize(s));

/** Put the stored sketch aside (its reserve, shown by the banner) and store `next` in its place: the way out when the app
 *  cannot be drawn with the stored sketch. False, and nothing changed, when it could not be put aside (an older reserve
 *  is there), unless `downloaded`: the person has the sketch as a file, so it may go. */
export function startOver(next: Sketch, downloaded = false): boolean {
  const text = read(KEYS.sketch);
  if (text) {
    keepAside(KEYS.sketch, text, feil('skisse-satt-til-side'));
    if (held.has(KEYS.sketch)) {
      if (!downloaded) return false;
      held.delete(KEYS.sketch);
    }
  }
  return write(KEYS.sketch, serialize(next));
}

export function loadJson<T>(key: string, fallback: T): T {
  const text = read(key);
  if (!text) return fallback;
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

/** JSON stored under `key` that `ok` accepts, else `fallback`; text that is not JSON or not accepted is kept (readKept). */
export function loadJsonKept<T>(key: string, fallback: T, ok: (x: unknown) => x is T): T {
  const value = readKept<T>(key, (text) => {
    let x: unknown;
    try {
      x = JSON.parse(text);
    } catch {
      return { ok: false, error: feil('lager-ikke-json') };
    }
    return ok(x) ? { ok: true, value: x } : { ok: false, error: feil('lager-ukjent-format') };
  });
  return value ?? fallback;
}

export const saveJson = (key: string, value: unknown) => write(key, JSON.stringify(value));

/** Light or dark, or follow the system. index.html reads the same key before the first paint. */
export type Theme = 'system' | 'light' | 'dark';

export function loadTheme(): Theme {
  const t = read(KEYS.theme);
  return t === 'light' || t === 'dark' ? t : 'system';
}

export const saveTheme = (t: Theme) => write(KEYS.theme, t);

/** Text an app version from 17.12.2026 kept under a key of its own (`-ulest`) because it could not read it: moved once
 *  to the reserve of the key it came from, where the banner shows it like any other. Left where it is when that reserve
 *  already holds other text, so nothing is written over. */
function adopt(old: string, key: string) {
  const text = read(old);
  if (text === null) return;
  const kept = read(reserveOf(key));
  if (kept === text || (kept === null && write(reserveOf(key), text))) remove(old);
}

/** The kostgrunnlag kept in this browser, or null for the example. One that cannot be read is kept (readKept). */
export function loadCostBasis(): CostBasis | null {
  adopt(KEYS.costBasisUnread, KEYS.costBasis);
  return readKept(KEYS.costBasis, (text) => {
    const r = parseBasis(text);
    return r.ok ? { ok: true, value: r.basis } : { ok: false, error: feil('kostgrunnlag-ulest', { grunn: r.error }) };
  });
}

/** The stored kostgrunnlag history, the entries `valid` keeps; [] when there is none. When it is not JSON, or `valid`
 *  keeps fewer entries than it has, the text is kept (readKept) before anything writes over it. */
export function loadHistory<T>(valid: (x: unknown) => T[]): T[] {
  adopt(KEYS.costHistoryUnread, KEYS.costHistory);
  let out: T[] = [];
  readKept(KEYS.costHistory, (text) => {
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      return { ok: false, error: feil('lager-ikke-json') };
    }
    out = valid(data);
    const lost = Array.isArray(data) ? data.length - out.length : 1;
    return lost ? { ok: false, error: feil('historikk-versjoner-ulest', { antall: lost }) } : { ok: true, value: out };
  });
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
