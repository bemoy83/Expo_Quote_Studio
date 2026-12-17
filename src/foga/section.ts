// A Flex wall section (motor 2, Bjørn 7.12.2026): one module between two posts at a height, as built from the post's
// foot up. Every reader of how a wall stands (the plates, the picking list, the kalkyle, the elevation, 3D) takes its
// posts, rails and felts from here instead of working them out on its own. A standard wall: one post, bottom and top
// rail, one felt (V2–V5). A raised wall (V18, V20): the standard section with a 94 joined on, the old top rail becoming
// the middle rail, a 292 top rail and an upper felt. Heights in mm from the top of the post's foot (add the feet for
// the floor). A lower wall (lav vegg, Byggeregel V23): a shorter post with 92 at the bottom and the top, its plate as the counter's.
import { spanBetween } from './nodes';
import { plateInto, railHeight } from './profiles';
import { RECIPES, type Recipes } from './recipes';

/** A rail across the module, from y0 to y1. */
export interface SectionRail {
  profile: string;
  role: 'bottom' | 'middle' | 'top';
  y0: number;
  y1: number;
}

/** A felt: its light opening between two rails, and the plate cut for it (as tall as the opening plus what the plate
 *  goes into its rails). */
export interface SectionFelt {
  y0: number;
  y1: number;
  plate: number;
  /** Over the middle rail of a raised wall (V20). */
  upper: boolean;
}

export interface WallSection {
  /** From the post's foot to the top of the top rail. */
  height: number;
  /** The post pieces from the foot up: the post, and a 94 joined onto it on a raised wall. */
  posts: number[];
  rails: SectionRail[];
  felts: SectionFelt[];
}

/** Byggeregel V24 (Bjørn 7.12.2026): a plate we cut ourselves for the building system goes into its rails with a little
 *  play, as the counter's: the light opening + 16 (8 into each channel), where the uncut standard plate (2440) goes 20. */
export const cutInto = (r: Recipes = RECIPES) => 2 * plateInto(r.counter.platePlay);

/** Across a module `cc` mm c/c the plate is as wide as the light opening between the posts plus what it goes into
 *  their channels (V24, plan step 5): 1000 gives 960 + 16 = 976, a shorter module as much narrower. */
export const plateWidth = (cc: number, r: Recipes = RECIPES) => wallSpan(cc, r) + cutInto(r);

/** A wall's rail between two posts `cc` mm apart: the span between the faces of the two 94 (foga/nodes.ts), mm. */
export const wallSpan = (cc: number, r: Recipes = RECIPES) => spanBetween(cc, { profile: r.wall.post, turns: 0 });

/**
 * The section of a wall module `height` mm tall from the post's foot, on posts of `post` mm (the standard wall's,
 * 2490): the standard section, or raised by a 94 of `height − post` joined on (V18).
 */
export function wallSection(height: number, post: number, r: Recipes = RECIPES): WallSection {
  const bottom = railHeight(r.wall.bottomRail);
  const top = railHeight(r.wall.topRail);
  const rails: SectionRail[] = [{ profile: r.wall.bottomRail, role: 'bottom', y0: 0, y1: bottom }];
  const felts: SectionFelt[] = [{ y0: bottom, y1: post - top, plate: r.wall.plate.h, upper: false }];
  // Lav vegg (Bjørn 7.12.2026): a shorter post of the same stock lengths, 92 at the bottom and the top, and the plate
  // the counter has (Disker og podier): the light opening plus what it goes into each 92's channel
  if (height < post) {
    const low = railHeight(r.counter.bottomRail);
    return {
      height,
      posts: [height],
      rails: [
        { profile: r.counter.bottomRail, role: 'bottom', y0: 0, y1: low },
        { profile: r.counter.bottomRail, role: 'top', y0: height - low, y1: height },
      ],
      felts: [{ y0: low, y1: height - low, plate: height - 2 * low + cutInto(r), upper: false }],
    };
  }
  const len = height - post;
  if (len <= 0) return { height: post, posts: [post], rails: [...rails, { profile: r.wall.topRail, role: 'top', y0: post - top, y1: post }], felts };
  // Byggeregel V25 (Bjørn 7.12.2026): a 94 as long as the post stacks a whole standard wall on top: 91 over the joint,
  // 92 at the top and the uncut standard plate, as a wall on the floor (the 292 would not leave room for it)
  if (len >= post)
    return {
      height,
      posts: [post, len],
      rails: [
        ...rails,
        { profile: r.wall.topRail, role: 'middle', y0: post - top, y1: post },
        { profile: r.wall.bottomRail, role: 'middle', y0: post, y1: post + bottom },
        { profile: r.wall.topRail, role: 'top', y0: height - top, y1: height },
      ],
      felts: [...felts, { y0: post + bottom, y1: height - top, plate: r.wall.plate.h, upper: true }],
    };
  const up = railHeight(r.wall.raise.topRail);
  return {
    height,
    posts: [post, len],
    rails: [
      ...rails,
      { profile: r.wall.topRail, role: 'middle', y0: post - top, y1: post },
      { profile: r.wall.raise.topRail, role: 'top', y0: height - up, y1: height },
    ],
    felts: [...felts, { y0: post, y1: height - up, plate: len - up + cutInto(r), upper: true }],
  };
}

/** The rails a raise of `len` mm puts over the post (V18, V25): the 292 at the top, or 91 over the joint and 92 on top. */
export const raiseRails = (post: number, len: number, r: Recipes = RECIPES) => wallSection(post + len, post, r).rails.filter((x) => x.y0 >= post);

/** The upper felt of a module raised with a 94 of `len` mm on posts of `post` mm (V20). */
export const upperFeltOf = (post: number, len: number, r: Recipes = RECIPES) => wallSection(post + len, post, r).felts.find((f) => f.upper)!;

/**
 * The header (overstykke) over a door or curtain in a module on posts of `post` mm (Byggeregel D2): the top rail at
 * the top of the post as on the wall, its bottom rail (91, or 92 over a curtain for the glider) above the leaf and the
 * gaps round it, and the plate between them, cut by us (V24). Door and curtain take the same header plate (Bjørn
 * 8.12.2026): the curtain's 92 is taller than the door's 91, so it hangs that much lower.
 */
export function openingSection(post: number, curtain: boolean, r: Recipes = RECIPES): WallSection {
  const bottomRail = curtain ? r.door.curtainBottomRail : r.wall.bottomRail;
  const y0 = r.door.floorGap + r.door.leaf + r.door.topGap + railHeight(r.wall.bottomRail) - railHeight(bottomRail);
  const bottom = y0 + railHeight(bottomRail);
  const top = post - railHeight(r.wall.topRail);
  return {
    height: post,
    posts: [post],
    rails: [
      { profile: bottomRail, role: 'bottom', y0, y1: bottom },
      { profile: r.wall.topRail, role: 'top', y0: top, y1: post },
    ],
    felts: [{ y0: bottom, y1: top, plate: top - bottom + cutInto(r), upper: false }],
  };
}
