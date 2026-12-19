// Motor 3 («Færrest mulig filer per produkt», docs/kodekart.md): what the drawing surface needs to know about a product
// drawn with a pen, in one file per pen (this folder). The lists that told products apart with a branch each (the dock
// tool, the pen's name, the hint, which grips the pen shows) read this instead. A new pen: one file here and one line in
// index.ts.
import type { Motif } from '../../../domain/types';
import type { GripOn } from '../plan/grips';
import type { Brush, PenTool } from '../tools';

/** What a click or drag does now: one short line for the eye, the whole help on hover. */
export interface Hint {
  text: string;
  more: string;
}

export const hint = (text: string, more = text): Hint => ({ text, more });

/** The head of every quick pill (penName.ts): the product in hand and one line under it. */
export interface PenName {
  name: string;
  meta?: string;
}

export interface PenProduct<B extends Brush> {
  /** The dock tool that draws it. */
  tool: PenTool;
  /** Its name and meta line in the pill's head. */
  name: (b: B, motifs: Motif[]) => PenName;
  /** The hint while it is in hand; `carpet`: the floor pen lays engangsteppe. */
  hint: (b: B, carpet: boolean) => Hint;
  /** The grips of what is chosen that this pen shows (plan/grips.ts gripWith); none when omitted. */
  grips?: (on: GripOn) => boolean;
}

export type PenProducts = { [K in Brush['kind']]: PenProduct<Extract<Brush, { kind: K }>> };
