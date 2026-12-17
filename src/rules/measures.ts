// The system measures: what the Foga parts are and what a sketch is drawn and stored in. A wall's modules, its height
// steps and a frame's depth come from here, so a sketch reads the same whatever rules it is calculated with. They are
// not choices a grunnlag can make (calc/grunnlag.ts refuses rules that differ from them): change one here, and every
// stored sketch with it. The rules (rules.ts) carry the same values for the calc, taken from here.
// Lengths in metres unless the field says mm.
import { profileSize } from '../foga/profiles';
import { SYSTEM } from '../foga/system';

/** A standard wall's post without its foot, mm (Flex 94). */
export const POST_LEN = 2490;

export const MEASURES = {
  wall: {
    /** A module is at most `max` c/c (the whole module, V1), a shorter one in `step`s down to `min` (plan step 5). */
    span: { max: 1, min: 0.25, step: 0.25 },
    height: POST_LEN / 1000,
    feet: 0.05,
    /** The post's width (94). */
    post: profileSize(SYSTEM.post).w / 1000,
    /** The stock lengths of 94 joined onto a raised wall's posts (V18), and a lav vegg's own posts (V23), mm. */
    raise: [540, 1040, 1540, 2040, 2490] as readonly number[],
  },
  /** Gjerde (V26): spans up to 2 m on posts of 1040. */
  fence: { span: { max: 2, min: 0.25, step: 0.25 }, post: 1040 },
  /** A textile frame's depth (the 43TX profile). */
  textile: { depth: profileSize(SYSTEM.frame).w / 1000 },
  /** `cell`: the floor grid (G1); `rollEnd`: extra roll length at each end of a lane (G3), cut off on site. */
  floor: { cell: 0.5, rollEnd: 0.1 },
} as const;

export type Span = { readonly max: number; readonly min: number; readonly step: number };

/** Full wall height including feet (2540 mm), m. */
export const wallHeight = () => MEASURES.wall.height + MEASURES.wall.feet;
/** A standard wall's post without its foot, mm: 2490. */
export const standardPost = () => Math.round(MEASURES.wall.height * 1000);
/** Top of a standard wall, mm from the floor: 2540. */
export const standardTop = () => Math.round(wallHeight() * 1000);
/** Top of a wall raised with a 94 of `len` mm joined on (Byggeregler V18, V19), mm from the floor: 2540 + len. */
export const raiseTop = (len: number) => standardTop() + len;
/** A wall's feet, mm: 50. */
export const wallFeet = () => Math.round(MEASURES.wall.feet * 1000);
/** A wall's top, mm from the floor: its own, else its product's (a fence on its post and foot, Bjørn 8.12.2026), else
 *  the standard. The one rule every reader goes through (one height per wall, Bjørn 7.12.2026). */
export const wallTop = (w: { top?: number; product?: 'fence' }) => w.top ?? (w.product === 'fence' ? MEASURES.fence.post + wallFeet() : standardTop());
/** How much of a 94 is joined onto a wall's posts (Byggeregel V18), mm: its top over the standard, 0 when not raised. */
export const raiseLen = (w: { top?: number; product?: 'fence' }) => Math.max(0, wallTop(w) - standardTop());
/** Lav vegg (Bjørn 7.12.2026): the posts a lower wall stands on, mm, the same stock lengths of 94 as a raise, shorter than
 *  the standard post; its top is the post on its foot. */
export const lowPosts = () => MEASURES.wall.raise.filter((l) => l < standardPost());
/** Whether a wall is lower than the standard (lav vegg). */
export const isLow = (w: { top?: number; product?: 'fence' }) => wallTop(w) < standardTop();
/** The post a lav vegg stands on, mm (its top less the foot), or undefined for a wall of standard height or taller. */
export const lowPost = (w: { top?: number; product?: 'fence' }) => (isLow(w) ? wallTop(w) - wallFeet() : undefined);
/** Top of a wall's lowest storey (the felt under any raise), m from the floor: a lav vegg's top, else the standard. */
export const storeyTop = (w: { top?: number; product?: 'fence' }) => Math.min(wallTop(w), standardTop()) / 1000;
/** The heights a wall can have, lowest first: lav vegg on each of `lowPosts`, the standard, then each raise of V19. Its
 *  top, mm, and the raise that gives it (0: none). */
export const wallTops = () => [
  ...lowPosts().map((post) => ({ len: 0, top: post + wallFeet() })),
  ...[0, ...MEASURES.wall.raise].map((len) => ({ len, top: len ? raiseTop(len) : standardTop() })),
];
