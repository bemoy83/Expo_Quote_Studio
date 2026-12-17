// Which page is open, as a store: the top bar switches it, and a path from «Slik er det regnet» («parametere.labour»,
// «tider.stolpe-94») opens Kostgrunnlag on the rows it names. One way in, so nothing listens for window events.
import { useSyncExternalStore } from 'react';

export type Page = 'skisse' | 'tilbud' | 'arbeidsordre' | 'produkter' | 'kostgrunnlag';

export interface Nav {
  page: Page;
  /** The kostgrunnlag path the page opened on; `n` makes the same path a new request. */
  basisFocus: { path: string; n: number } | null;
}

let nav: Nav = { page: 'skisse', basisFocus: null };
const listeners = new Set<() => void>();
const set = (next: Nav) => {
  nav = next;
  listeners.forEach((fn) => fn());
};
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

export const useNav = (): Nav => useSyncExternalStore(subscribe, () => nav);

export const setPage = (page: Page) => {
  if (page !== nav.page) set({ ...nav, page });
};

/** Open Kostgrunnlag on the rows `path` names. */
export const showInBasis = (path: string) => set({ page: 'kostgrunnlag', basisFocus: { path, n: (nav.basisFocus?.n ?? 0) + 1 } });
