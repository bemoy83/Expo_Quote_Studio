// Motor 3: every product drawn with a pen, by the pen's kind (types.ts).
import type { Motif } from '../../../domain/types';
import type { GripOn } from '../plan/grips';
import type { Brush, PenTool } from '../tools';
import { beam } from './beam';
import { floor } from './floor';
import { motif } from './motif';
import { object } from './object';
import { opening } from './opening';
import { podium } from './podium';
import { shelf } from './shelf';
import { textile } from './textile';
import { textileDoor } from './textileDoor';
import type { Hint, PenName, PenProduct, PenProducts } from './types';
import { wall } from './wall';

export const PRODUCTS: PenProducts = { wall, beam, floor, opening, object, podium, textile, textileDoor, motif, shelf };

/** The product description of the pen `b`. */
const of = <B extends Brush>(b: B) => PRODUCTS[b.kind] as unknown as PenProduct<B>;

export const productTool = (b: Brush): PenTool => of(b).tool;
export const productName = (b: Brush, motifs: Motif[]): PenName => of(b).name(b, motifs);
export const productHint = (b: Brush, carpet: boolean): Hint => of(b).hint(b, carpet);
export const productGrips = (b: Brush, on: GripOn): boolean => of(b).grips?.(on) ?? false;
