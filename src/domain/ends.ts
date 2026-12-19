// The two ends of a run, shared by everything drawn as a straight run: a system wall, a textile wall, a beam, a door.
// Flex and textile behave the same and differ only in the spans between their nodes (docs/beslutninger and «messe-LEGO» in docs/vegger.md), so they name
// their ends with the same types. Types only.
import type { Point } from './types';

/** An end of a straight run: its `from` or its `to`. */
export type End = 'from' | 'to';

/** One value for each end of a run. */
export type PerEnd<T> = { from: T; to: T };

/** A straight run from → to, plan m. */
export type Segment = PerEnd<Point>;
