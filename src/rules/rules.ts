// Build rules as data. Approved by the owner 30.10.2026 (F2). Change values here, never in calc code. The rules
// themselves, numbered, are in docs/byggeregler.md.
// Lengths in metres unless the field says mm.
import { nodeReach, spanBetween } from '../foga/nodes';
import { profileSize, railDepth, railHeight } from '../foga/profiles';
import { SYSTEM } from '../foga/system';

export interface InFrameParams {
  /** Deduction for wall or beam on both sides, total mm (2 × 10). */
  side: number;
  /** Mounting clearance in the width, mm. */
  air: number;
  /** System wall height without feet, mm. */
  wallH: number;
  /** Adjustable feet, mm. */
  feet: number;
  /** Bleed per side at full size, mm. WorkMan spec 20, internally often 14. */
  bleed: number;
  /** Scale the customer delivers the print file in, %. */
  scale: number;
  /** Frame profile width, subtracted from brace length, mm. */
  prof: number;
  /** Max distance between upright braces, mm. Bjørn 7.11.2026: 2000, the textile pulls most in the middle (X2). */
  stag: number;
}


export interface Rules {
  approved: string;
  wall: {
    /** The wall product's span between two posts (plan step 5, Bjørn 8.12.2026), m: a module is at most `max` c/c (the
     *  whole module, V1), and a shorter one comes in `step`s down to `min`. Another product of the same profiles (a
     *  fence) has its own. */
    span: { max: number; min: number; step: number };
    height: number;
    feet: number;
    post: number;
    profile: { length: number; top: number; bottom: number; thickness: number };
    /** Wall plate size, mm. */
    plate: { width: number; height: number };
    /** Raised wall (Byggeregel V18): the stock lengths of 94 the drawer offers to join onto the posts, mm. The top is
     *  then 2540 + the length. Bjørn 27.11.2026: the sales steps 3–5 m, not confirmed before building. `wireAbove`: with
     *  takdrager, a raised wall whose top is higher than this (mm) gets ceiling wires (Byggeregel S9). */
    raise: { lengths: number[]; wireAbove: number };
  };
  /** Gjerde (Bjørn 8.12.2026): the same system wall as lav vegg, with spans up to `span.max` c/c (one plate across, so
   *  only as tall as a plate of that width can be cut: one side at most a whole plate's 976), on posts of `post` mm.
   *  Drawn with its own pen. */
  fence: { span: { max: number; min: number; step: number }; post: number };
  /** `max`: longest beam length (byggeregel T2); `supportSpan`: a free stand-wall span this long gets a støttedrager (T7);
   *  `maxTop`: the highest a lifted beam's top goes, m (T19). A textile frame may reach `maxTop − height` under it; a
   *  taller one takes the beam away. A new value needs no code. */
  beam: { max: number; height: number; thickness: number; supportSpan: number; maxTop: number };
  /** `grid`: free-standing textile walls are drawn and sized on this grid (the elevation grid). `minLength`: the
   *  shortest frame of any textile wall, on a wall or on foot plates (Byggeregel X17), m; `minHeight` the lowest.
   *  `maxHeight`: the tallest a textile wall may be drawn, m (Byggeregel X14); the frame's splices, braces and wires
   *  are worked out from its height, so a new value needs no code. */
  textile: { depth: number; minLength: number; minHeight: number; grid: number; maxHeight: number; inFrame: InFrameParams };
  /** Byggeregel N1: over the standard wall top, closer than `distance` (m) to a parallel stand boundary with a neighbour,
   *  needs the neighbour's approval and a neutral side toward them. */
  neighbour: { distance: number };
  /** Door leaf: `swing` = leaf width = swing radius, `height` = clear height (the header panel fills the rest), m. */
  door: { swing: number; height: number };
  /** `cell`: the floor grid (byggeregel G1); `rollEnd`: extra roll length at each end of a lane (G3). */
  floor: { cell: number; rollEnd: number };
  /**
   * Shelf (hylle 6311) in one wall module, height = top of the board above the floor (byggeregler H1, H4, H5): `min`
   * and `max` that height, `high` the soft limit above which goods show over the stand wall (allowed with a warning),
   * `step` it snaps to, `heights` the quick picks, `gap` the least clear height between two shelves above each other,
   * `start` a new shelf's height, `board` thickness, depth and width.
   */
  shelf: {
    min: number;
    max: number;
    high: number;
    step: number;
    heights: number[];
    gap: number;
    start: number;
    board: { thickness: number; depth: number; width: number };
  };
  /** A quote holds `validDays` from it is sent, but never later than `beforeMount` days before montering. */
  quote: { validDays: number; beforeMount: number };
  /** VAT used for the inkl. mva. figure. Prices are always eks. mva. */
  vat: number;
}

/** Measures of the profiles, from the library (plan step 7b): never written down here. mm. */
const mm = (n: number) => Math.round(n * 10) / 10;
const POST = { profile: SYSTEM.post, turns: 0 } as const;
const POST_LEN = 2490;
const SPAN = 1000;
/** From a post's centre to its face, where a rail or a frame's side ends (94: 20). */
const POST_REACH = mm(nodeReach(POST, [1, 0]));
const TOP = railHeight(SYSTEM.topRail);
const BOTTOM = railHeight(SYSTEM.bottomRail);
const LIGHT = { w: mm(spanBetween(SPAN, POST)), h: POST_LEN - TOP - BOTTOM };
const FRAME = profileSize(SYSTEM.frame).w;

export const RULES: Rules = {
  approved: '30.10.2026',
  wall: {
    span: { max: SPAN / 1000, min: 0.25, step: 0.25 },
    height: POST_LEN / 1000,
    feet: 0.05,
    post: profileSize(SYSTEM.post).w / 1000,
    profile: { length: LIGHT.w / 1000, top: TOP / 1000, bottom: BOTTOM / 1000, thickness: railDepth(SYSTEM.topRail) / 1000 },
    plate: { width: LIGHT.w, height: LIGHT.h },
    raise: { lengths: [540, 1040, 1540, 2040, 2490], wireAbove: 3080 },
  },
  fence: { span: { max: 2, min: 0.25, step: 0.25 }, post: 1040 },
  // Bjørn 28.11.2026: a whole 3040 post on a 40 mm foot; beams are as a rule not lifted higher
  beam: { max: 6, height: railHeight(SYSTEM.beam) / 1000, thickness: railDepth(SYSTEM.beam) / 1000, supportSpan: 6, maxTop: 3.08 },
  textile: {
    depth: FRAME / 1000,
    // Bjørn 28.11.2026: one shortest frame for every textile wall, from the build system, not where it stands (X17)
    minLength: 0.25,
    // Bjørn 5.12.2026: the lowest frame follows the build system, 290 as the lowest counter (X17, K24), for every textile wall
    minHeight: 0.29,
    grid: 0.25,
    // Bjørn 5.12.2026: 5040, the next standard height over 4540 (5000 c/c + 40), so Fin's 500 steps reach it (X14)
    maxHeight: 5.04,
    // Bjørn 16.12.2026: air 20, so side + air is 40 and a frame end at a post or free stands in 20, as at a 194: one
    // family of standard lengths, c/c − 40 like Flex (X9), less cut and waste
    inFrame: { side: POST_REACH, air: 20, wallH: POST_LEN, feet: 50, bleed: 20, scale: 10, prof: FRAME, stag: 3000 },
  },
  // Bjørn 28.11.2026: the hall's rule, 1000 mm from a parallel stand boundary
  neighbour: { distance: 1 },
  door: { swing: 0.95, height: 2.0 },
  floor: { cell: 0.5, rollEnd: 0.1 },
  // Bjørn 8.11.2026: 100 to 2000 mm from the floor (the neighbour must not see goods over the wall), 100 mm clear between
  shelf: { min: 0.1, max: 2.4, high: 2.1, step: 0.05, heights: [0.5, 0.9, 1.3, 1.7, 2.1], gap: 0.1, start: 1.3, board: { thickness: 0.018, depth: 0.3, width: 0.976 } },
  quote: { validDays: 30, beforeMount: 14 },
  vat: 0.25,
};

/**
 * From the post centre to the hinge, m. The leaf is hung on the inner face of the post and fills the clear
 * opening (cc − post), so it is centred and swings clear of the post and the wall it sits in.
 */
export const doorInset = (r: Rules) => (r.wall.span.max - r.door.swing) / 2;

/** Full wall height including feet (2540 mm). */
export const wallHeight = (r: Rules) => r.wall.height + r.wall.feet;
/** A standard wall's post without its foot, mm: 2490. */
export const standardPost = (r: Rules = RULES) => Math.round(r.wall.height * 1000);
/** Top of a standard wall, mm from the floor: 2540. */
export const standardTop = (r: Rules = RULES) => Math.round(wallHeight(r) * 1000);
/** Top of a wall raised with a 94 of `len` mm joined on (Byggeregler V18, V19), mm from the floor: 2540 + len. */
export const raiseTop = (len: number, r: Rules = RULES) => standardTop(r) + len;
/** The top of a wall, mm from the floor, raised (V18) or standard: the one rule every reader goes through (one height per
 *  wall, Bjørn 7.12.2026). */
/** A wall's top, mm from the floor: its own, else its product's (a fence on its post and foot, Bjørn 8.12.2026), else
 *  the standard. */
export const wallTop = (w: { top?: number; product?: 'fence' }, r: Rules = RULES) => w.top ?? (w.product === 'fence' ? r.fence.post + wallFeet(r) : standardTop(r));
/** How much of a 94 is joined onto a wall's posts (Byggeregel V18), mm: its top over the standard, 0 when not raised. */
export const raiseLen = (w: { top?: number; product?: 'fence' }, r: Rules = RULES) => Math.max(0, wallTop(w, r) - standardTop(r));
/** A wall's feet, mm: 50. */
export const wallFeet = (r: Rules = RULES) => Math.round(r.wall.feet * 1000);
/** Lav vegg (Bjørn 7.12.2026): the posts a lower wall stands on, mm, the same stock lengths of 94 as a raise, shorter than
 *  the standard post; its top is the post on its foot. */
export const lowPosts = (r: Rules = RULES) => r.wall.raise.lengths.filter((l) => l < standardPost(r));
/** Whether a wall is lower than the standard (lav vegg). */
export const isLow = (w: { top?: number; product?: 'fence' }, r: Rules = RULES) => wallTop(w, r) < standardTop(r);
/** The post a lav vegg stands on, mm (its top less the foot), or undefined for a wall of standard height or taller. */
export const lowPost = (w: { top?: number; product?: 'fence' }, r: Rules = RULES) => (isLow(w, r) ? wallTop(w, r) - wallFeet(r) : undefined);
/** Top of a wall's lowest storey (the felt under any raise), m from the floor: a lav vegg's top, else the standard. */
export const storeyTop = (w: { top?: number; product?: 'fence' }, r: Rules = RULES) => Math.min(wallTop(w, r), standardTop(r)) / 1000;
/** The heights a wall can have, lowest first: lav vegg on each of `lowPosts`, the standard, then each raise of V19. Its
 *  top, mm, and the raise that gives it (0: none). */
export const wallTops = (r: Rules = RULES) => [
  ...lowPosts(r).map((post) => ({ len: 0, top: post + wallFeet(r) })),
  ...[0, ...r.wall.raise.lengths].map((len) => ({ len, top: len ? raiseTop(len, r) : standardTop(r) })),
];

/** Only the assumptions set on Kostgrunnlag › Regler: the rest follow the app's current defaults, so a new default reaches a
 *  browser that has stored assumptions (it did not before: the whole set was stored and frozen). A value that is not a
 *  finite number of 0 or more is left out, so the default holds. */
export function ownInFrame(p: Partial<InFrameParams> | null): Partial<InFrameParams> {
  const def = RULES.textile.inFrame;
  if (!p || typeof p !== 'object') return {};
  return Object.fromEntries(
    (Object.keys(def) as (keyof InFrameParams)[])
      .filter((k) => typeof p[k] === 'number' && Number.isFinite(p[k]) && p[k] >= 0 && p[k] !== def[k])
      .map((k) => [k, p[k]]),
  );
}
