// The sketch and its undo history as a store: the pure reducer (history.ts) behind getState, dispatch and subscribe, so
// React reads it with useSyncExternalStore (ui/sketch.tsx) and nothing is passed down by hand. No React here.
import type { Sketch } from '../persistence/file';
import { initState, reduce, type SketchAction, type SketchState } from './history';

export interface SketchStore {
  getState: () => SketchState;
  dispatch: (a: SketchAction) => void;
  subscribe: (fn: () => void) => () => void;
}

/** A store starting at `sketch`. Each action makes a new state (or keeps it, when nothing changed: no one is told). */
export function createSketchStore(sketch: Sketch): SketchStore {
  let state = initState(sketch);
  const listeners = new Set<() => void>();
  return {
    getState: () => state,
    dispatch: (a) => {
      const next = reduce(state, a);
      if (next === state) return;
      state = next;
      listeners.forEach((fn) => fn());
    },
    subscribe: (fn) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
  };
}
