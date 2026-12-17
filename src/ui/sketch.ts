// The sketch store in React (state/sketchStore.ts): App makes it and puts it in SketchContext; a component reads the
// sketch with useSketch(), changes it with useSketchDispatch(), and calculates a variant with useCalc(). Nothing about
// the sketch has to be passed down by hand.
import { createContext, useCallback, useContext, useSyncExternalStore } from 'react';
import type { CalcResult } from '../calc/calc';
import type { Variant } from '../domain/types';
import { standWallTerms } from '../domain/variant';
import type { SketchState } from '../state/history';
import type { SketchStore } from '../state/sketchStore';
import { calcOf } from './calcCache';
import { useGrunnlag } from './grunnlag';

export const SketchContext = createContext<SketchStore | null>(null);

const useStore = (): SketchStore => {
  const s = useContext(SketchContext);
  if (!s) throw new Error('useSketch utenfor SketchContext');
  return s;
};

/** The sketch, the variant being edited and the undo history; the component draws again when it changes. */
export const useSketch = (): SketchState => {
  const s = useStore();
  return useSyncExternalStore(s.subscribe, s.getState);
};

export const useSketchDispatch = () => useStore().dispatch;

/** A variant's calculation with the grunnlag in use and the project's stand-wall terms (kept per variant, calcCache.ts). */
export function useCalc(): (v: Variant) => CalcResult {
  const { grunnlag } = useGrunnlag();
  const terms = standWallTerms(useSketch().sketch.project);
  return useCallback((v: Variant) => calcOf(v, terms, grunnlag), [terms, grunnlag]);
}
