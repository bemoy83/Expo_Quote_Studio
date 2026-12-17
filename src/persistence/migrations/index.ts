// The migration chain of the sketch file: one step per version, each reading a variant as that version stored it and
// giving it as the next version stores it. A file from any version from MIN_VERSION up runs through the steps after one
// another, so an old file keeps opening when the version goes up (a new version only adds its own step here).
import type { Variant } from '../../domain/types';
import { textileDoorsOf, type V9 } from './v9';
import { roomsOf, type V10 } from './v10';
import { kindsOf, type V11 } from './v11';

/** The oldest version that still opens. Version 8 and older are refused (Bjørn 6.12.2026: no code for older sketches). */
export const MIN_VERSION = 9;

/** Step `n` reads a variant of version n and gives it as version n + 1. */
export const STEPS: Record<number, (x: unknown) => unknown> = {
  9: (x) => textileDoorsOf(x as V9),
  10: (x) => roomsOf(x as V10),
  11: (x) => kindsOf(x as V11),
};

/** A variant stored in version `from`, as version `to` stores it. */
export function migrate(x: unknown, from: number, to: number): Variant {
  let out = x;
  for (let n = from; n < to; n++) {
    const step = STEPS[n];
    if (!step) throw new Error(`Mangler migrering fra versjon ${n}`);
    out = step(out);
  }
  return out as Variant;
}
