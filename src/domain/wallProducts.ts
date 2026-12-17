// The products drawn as a system wall (Byggeregel V26, Bjørn 8.12.2026): the wall and the fence (gjerde) are the same build, posts, rails
// and plates (foga/section.ts); a product only says how far its spans reach and what it stands on. Stored on the wall
// (`Wall.product`), so a fence gets the wall's pen, grips, joints and shared posts as they are.
import { RECIPES } from '../foga/recipes';
import { plateWidth, wallSection } from '../foga/section';
import { isLow, lowPosts, MEASURES, standardPost, wallTop, type Span } from '../rules/measures';
import type { Wall } from './types';

export const isFence = (w: Pick<Wall, 'product'>) => w.product === 'fence';

/** An inner wall's name in the pill and the drawer: «Gjerde» (its height hidden for now), «Lav vegg 1090», «Innervegg». */
export const innerWallName = (w: Pick<Wall, 'top' | 'product'>) => (isFence(w) ? 'Gjerde' : isLow(w) ? `Lav vegg ${wallTop(w)}` : 'Innervegg');

/** The span between two posts the wall's product allows, m (`max` c/c, shorter in `step`s down to `min`). */
export const spanOf = (w: Pick<Wall, 'product'>): Span => (isFence(w) ? MEASURES.fence.span : MEASURES.wall.span);

/** Every module length a span allows, mm, the whole first. */
export const spanSteps = (s: Span): number[] =>
  Array.from({ length: Math.round((s.max - s.min) / s.step) + 1 }, (_, i) => Math.round((s.max - i * s.step) * 1000));

/** Every module length any product builds, mm, longest first. */
export const allSpans = (): number[] => [...new Set([MEASURES.fence.span, MEASURES.wall.span].flatMap(spanSteps))].sort((a, b) => b - a);

/** The posts a fence can stand on, mm (Bjørn 8.12.2026: the engine builds every step): the lav vegg posts whose felt
 *  plate, across a whole fence span, can still be cut from a whole plate (one side at most its 976). */
export const fencePosts = (): number[] =>
  lowPosts().filter(
    (post) => Math.min(plateWidth(Math.round(MEASURES.fence.span.max * 1000)), wallSection(post, standardPost()).felts[0].plate) <= RECIPES.wall.plate.w,
  );
