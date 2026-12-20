// How each element is built from parts, as Bjørn confirmed them (docs/byggeregler.md). Background and sources: docs/foga-system.md.
// Byggeregler D1, D5, X9 (docs/byggeregler.md).
import type { InFrameParams } from '../rules/rules';
import { profileSize, type ProfileName } from './profiles';
import { SYSTEM } from './system';
import { nodeReach } from './nodes';

export interface WallRecipe {
  /** Post profile for every wall post (end, straight, corner, T, cross): the 94, a channel on every face so shelves
   *  and more can hang anywhere (foga/nodes.ts). Cut to the wall height without feet. */
  post: ProfileName;
  /** Feet per post: threaded insert + set screw, 50 mm from the floor, adjustable. Stored mounted: the post with feet is picked as one piece. */
  feet: { code: string; qty: number }[];
  /** What the adjustable foot takes on the floor, mm, under the post (Byggeregel F2: 40 × 40). */
  footprint: { along: number; across: number };
  /** Rails sit between two posts: length = cc − post width. */
  topRail: ProfileName;
  bottomRail: ProfileName;
  /** Coupling in each end of a top or bottom rail, into the post channel, as many as the rail's end takes
   *  (foga/couplings.ts endSeats). Stored mounted: rail + couplings is one piece. */
  railCoupling: string;
  /** Plate per walled module, ordered per RAL. Size is the order size (lysåpning 960 × 2420 + channel). */
  /** The standard wall plate (V5), mm: the whole one every plate is cut from (the range: domain/plateRange.ts). */
  plate: { code: string; w: number; h: number };
  /** Støtteplate under a post of a wall that stands free (no takdrager frame), across the wall, by the same rule as
   *  the free-standing textile wall (S2, X8). calc/wallSupports.ts. `pin` is mounted on the plate (M8) and
   *  threads into the post's centre channel: stored mounted, plate + pin is one piece. */
  support: { foot: FootPlate; pin: string; rule: SupportRule };
  /** A raised wall (Byggeregel V18): a piece of `post` in stock length joined onto each post with
   *  `joint` inside, the old top rail stays as the middle rail, and a new `topRail` (292, 80 high) with `coupling` at
   *  each end tops the upper felt. Stored mounted: the piece with its 609, and the rail with its couplings. `wire`: a
   *  ceiling wire is fixed in the top rail's channel with an eyebolt in a bevel nut 503 (Byggeregel S10). */
  raise: { joint: string; topRail: ProfileName; coupling: string; wire: { eyebolt: string; nut: string } };
}

/** Foot plate, size along and across the wall it holds, mm. */
export interface FootPlate {
  code: string;
  along: number;
  across: number;
}

/**
 * Textile frame (43TX), one product whatever it is mounted on (X1): the frame is the same, only the
 * mounting differs, on a system wall with 520 or free-standing on foot plates. A later mounting (a cube) or a deeper
 * frame for LED is a new mounting or a new recipe of the same shape. Byggeregler X1–X8 (docs/byggeregler.md).
 */
export interface TextileFrameRecipe {
  /** Frame profile: top and bottom rail, the sides on a wall, the uprights at free ends on foot plates. Cut mitred. */
  profile: ProfileName;
  /** In-channel connector in every frame corner, and where a rail meets a corner post (4 per frame on a wall). */
  corner: string;
  /** Joins a top or bottom rail in its length (X6). `thread`: one per rail and splice (609), the profile
   *  threaded onto it, so it needs room at a free end. `slide`: `perRail` in the channel (604), slid along from the
   *  splice, so it fits a frame held at both ends (a span between walls, corner posts), or a splice piece shorter than
   *  `threadMin` mm, too short for 609 (X6: then 604, one each side in the exposed channels). */
  splice: { thread: string; slide: { code: string; perRail: number }; threadMin: number };
  /** Longest top or bottom rail before it is spliced in its length (the frame stays one rectangle), mm. */
  maxRail: number;
  /** Byggeregel X9: 43TX lengths on the shelf, mm (picked only), derived from Flex c/c by `standardLengths`. Any other
   *  length is cut for the job (cost rule 2). A rail longer than `maxRail` is one of these and a splice piece, always
   *  cut (`minSplice` at least). */
  standard: readonly number[];
  /** Shortest splice piece, mm, not counting its mitres (X9: about 50). */
  minSplice: number;
  /** Upright brace, length H − 2 × frame profile, and its couplings: at most `rules.textile.inFrame.stag` mm apart (the
   *  textile pulls most in the middle), and one `spliceBrace` mm from each side of a splice, as a frame side while long
   *  motifs go up in sections (X8: 100–200 mm). Not at the feet. Stored mounted, brace + couplings. */
  brace: string;
  spliceBrace: number;
  /** A frame reaching over the wall it hangs on is held from the ceiling (Byggeregel X14): a wire per support, fixed
   *  in the top rail with a through-eyebolt (placeholder until the article is known). */
  wire: { eyebolt: string };
  braceCoupling: string;
  /** On a system wall: brackets fixing the frame to the wall post (one side in 43TX, the other in 94). Supplied with
   *  screw and 503. As many as foot plates by the same rule (X2), except that a frame on a wall always
   *  has two of its own: one bracket cannot hold it upright the way one wide foot plate holds a short frame; a 92LTX
   *  corner counts as one (X2). */
  /** On a wall: 520 to the posts, by the foot plate rule; `placeholder` where a standing 43TX covers the post (X19). */
  /** `shift`: how far, mm, a standing 43TX must stand past the post, from c/c with it, for 520 to reach its channel. */
  wall: { fixing: { code: string; support: SupportRule; shift: number }; placeholder: string };
  /** On a counter of Disker og podier (Byggeregel K24): at each point of the foot plate rule `perPoint`
   *  bridges, one across the bottom rails and one across the top rails, in the channels the counter's plates leave
   *  empty there. A bridge is `bridge.length` mm of `bridge.profile` lying back down across the two profiles, a hole
   *  `bridge.holes` mm in from each end over the 43TX's channel and the counter rail's, a `screw` into a `nut` in each.
   *  Picked whole, screws and nuts mounted. */
  counter: {
    fixing: { code: string; support: SupportRule; perPoint: number };
    bridge: { profile: string; length: number; holes: readonly [number, number]; screw: string; nut: string };
  };
  /** Free-standing on foot plates, textile on both faces (X5). */
  feet: {
    /** Shared upright where two runs meet at a right angle. It replaces both runs' uprights there, and is a support
     *  in both runs like a foot. */
    cornerPost: ProfileName;
    /** Byggeregel X23: the four-way post where textile walls meet without a 92LTX. */
    post: string;
    /** End cap under and over the corner post (876 900 92), mm thick: the post is cut this much shorter at each end.
     *  The caps are not picked (X7). */
    cornerPostCap: number;
    /** Foot plate under the frame, one per support. `smallFoot` on a frame shorter than `minLength(support)` (960). */
    foot: FootPlate;
    smallFoot: FootPlate;
    /** Feet: evenly spread, at least `min` supports (corner posts count) from `minFrom` mm and up, else one; the outer
     *  foot at most `maxEnd` in from a free end; supports at most `maxGap` apart, mm. */
    support: SupportRule;
  };
}

/** Evenly spread supports: at least `min` (supported ends count) from `minFrom` mm and up, else one; the outer one at
 *  most `maxEnd` in from a free end; at most `maxGap` apart, mm. */
export interface SupportRule {
  min: number;
  minFrom: number;
  maxEnd: number;
  maxGap: number;
  /** Byggeregel X8: a run free at both ends this much shorter than `minFrom` still counts as `minFrom` for `min` (a
   *  standard 1 m frame is 960), mm. Out from a corner (S4) `minFrom` stands as it is. */
  slack?: number;
  /** Byggeregel S3: two whole spans this long in a row (a fence's 2000) may stand without a plate on
   *  the post between, though more than `maxGap` apart: no post lies where the gap rule wants one. mm. */
  pair?: number;
}

/** From what length a run free at both ends gets `min` supports, mm (Byggeregel S3, X8). */
export const minLength = (s: SupportRule) => s.minFrom - (s.slack ?? 0);

export interface BeamRecipe {
  /** Takdrager profile; one piece per beam length (max 6 m, see rules.beam.max), cut between the posts. */
  profile: ProfileName;
  /** Couplings at each end into the post channel, one in each outer chamber of the 292 (foga/couplings.ts endSeats).
   *  Stored mounted: each beam length + its couplings is one piece. */
  coupling: string;
  /** Hook a beam end hangs on another beam or a wall's top rail 92 with (T9, calc/beams/beamHooks.ts): `profile`
   *  set as a T over the beam or rail, a `top` mm piece lying on it fixed with `screw` into a `nut` in its top channel,
   *  and a `leg` mm piece down its side per side a beam hangs from, its channel taking that beam's couplings. Picked
   *  whole, screw and nut mounted; no art.nr. and no cost of its own. */
  hook: { profile: ProfileName; top: number; leg: number; screw: string; nut: string };
  /** Lifting a beam over a textile wall (T13, calc/beams/beamLift.ts): a piece of `profile` `length` mm on top of
   *  every post the lifted beam rests on, with `post` down into the post, and at a hook point between a lifted beam and
   *  one that is not, the same piece with `hook` into the other beam. */
  lift: { profile: string; length: number; post: string; hook: string };
  /** The joint a half metre (a 500 length, cut 460) is put onto a whole length with (Byggeregel T18):
   *  a piece of `profile` `length` mm standing between the two, taking the couplings in both beams' ends as a post does;
   *  no post there. */
  half: { profile: string; length: number };
}

/** Opening module (door or curtain): above it a header (overstykke). The Foga door (292 frame, lock 410) is picked as one unit. */
export interface DoorRecipe {
  /** Door leaf height, gap below it to the post foot end and gap above it to the header, mm. */
  leaf: number;
  floorGap: number;
  topGap: number;
  /** Header bottom rail over a curtain: 92 instead of 91, its channel holds the curtain glider (Byggeregel D2). */
  curtainBottomRail: ProfileName;
  /** The leaf as drawn in 3D (Byggeregel D5): 292 frame (stiles full height, rails between), hinges 403 a little in
   *  from top and bottom, lock 410 at handle height, mm. */
  frame: ProfileName;
  hinge: { code: string; fromEnd: number };
  lock: { code: string; height: number };
}

/**
 * Shelf (hylle 6311), Byggeregler H1–H3 (docs/byggeregler.md): a board in one wall module on two brackets in the face
 * channels of its posts. The bracket at the end of a row is `end` (one flange), between two boards at the same height
 * `twin` (flanges both sides, carries both). Each bracket is cut `bracket` mm and fixed with `coupling` into the post.
 * The board is not Foga (bought elsewhere), mm.
 */
export interface ShelfRecipe {
  end: ProfileName;
  twin: ProfileName;
  bracket: number;
  coupling: string;
  board: { code: string; w: number; d: number; t: number };
  /** In an inner corner (Byggeregler H9–H12): the post's face channel there is taken by the other wall, so the corner
   *  end rests on `rail` (01) hung on the other wall's face with `hook` over its top rail. Alone: a `short` piece of
   *  `bracket` (91) in the rail, `single` mm out from the corner post's face to the rail's centre, under a `corner`
   *  board, `endPlay` between its end and the rail. A corner board rests at its back on a short 91 in a rail on its own
   *  wall, `single` mm out like the front one (H13): one rail there carries both, and the corner board is less deep to
   *  leave room for it. Two shelves meeting: a twin (91FF) in the rail at the corner board's front edge (`play`
   *  between), the corner board on the wall drawn first (H11), `twoThirds` on the other, `twoThirdsPlay` from the rail.
   *  `behind`: the board's back lies this far behind the post's face (H1, into its inner corner). The twin's flange top
   *  is `flange` above the bottom of its `body`. mm. */
  corner: {
    rail: ProfileName;
    hook: string;
    bracket: ProfileName;
    short: number;
    single: number;
    play: number;
    endPlay: number;
    twoThirdsPlay: number;
    behind: number;
    flange: number;
    body: number;
    boards: Record<'corner' | 'twoThirds', { name: string; w: number; d: number }>;
  };
}

/**
 * Counter (bardisk 6560), Byggeregler K1–K5 (docs/byggeregler.md): a box of Foga profiles with plates in its channels,
 * closed on the front and both ends, open at the back where the staff stand. `post` in every corner, full height, its
 * closed faces outward. `rail` all round at `middle` and `top` (bottom of the rail, mm from the floor), `bottomRail` on
 * the floor all round, also at the open back (K3). Rails sit between the posts: side − 2 × post. `coupling` in each rail end. `plate`
 * is the wall plate (V5) in the channels, split at the middle rail; `board` lies in the rail's notch, the top and
 * a shelf on the middle rail. The counter is one box of one size now; a brush
 * that draws counters of any length and with corners is a later step (K1), with the joints it needs. mm.
 */
export interface CounterRecipe {
  /** The profiles a node may be, in the order the counter wants them (K8): the first with a channel toward every
   *  rail it joins stands there (foga/nodes.ts), so the faces out stay smooth. */
  nodes: readonly ProfileName[];
  /** In the centre tube of each upright of a counter over a foot plate, without its set screw (K23): it lifts the
   *  counter `lift` mm on a black block `block` × `block` mm. */
  insert: { code: string; lift: number; block: number };
  rail: ProfileName;
  /** A rail inside the counter, between two parts: a 94, carrying a top and a shelf on both sides, no plate (K8). Its
   *  section is the profile library's (foga/profiles.ts). */
  innerRail: ProfileName;
  /** Nodes c/c along a run: whole metres, and a half to make up the length (K7), mm. */
  module: { whole: number; half: number };
  bottomRail: ProfileName;
  coupling: string;
  plate: string;
  board: { code: string; t: number };
  height: number;
  middle: number;
  top: number;
  /** Channel: its centre in from the outer face; its depth is the one Flex channel's (foga/profiles.ts). A plate (`plateThickness`) goes to the channel's bottom,
   *  `platePlay` shorter in all along and at its top end. A board lies in the notch, as deep as a channel, so its top
   *  is the notch less its thickness under the rail's top, and stops `boardPlay` short of the rail's body. */
  channel: { inset: number };
  plateThickness: number;
  platePlay: number;
  /** A sliding door of Disker og podier (K17): each leaf half the light opening, + `overlap` past the middle and + `track`
   *  into the channel at its end, mm. */
  door: { overlap: number; track: number };
  boardPlay: number;
  /** The counter in stock (6560): ready built, picked as one piece (K1). Outer size, mm, and the colour of its plates
   *  (K6): another wall colour means its plates are swapped. */
  stock: { length: number; depth: number; ral: string };
}

/**
 * Byggeregel X21: a door in a textile wall, all 43TX. The wall is split at the door into a frame on
 * each side (the jambs) and a header over the opening; the leaf hangs on one jamb. Measured on Bjørn's 1 × 1 lager.
 */
export interface TextileDoorRecipe {
  /** The leaf: a 43TX frame of fixed width, mm. */
  leaf: { w: number; h: number };
  /** Air under the leaf, between it and the header, and to the jamb at each side, mm. */
  air: { floor: number; header: number; side: number };
  /** Hinges on the jamb, `inset` mm in from the leaf's top and bottom. */
  hinge: { code: string; qty: number; inset: number };
  /** Each end of the header to its jamb: `perEnd` through-bolts in pre-drilled holes, each into a `nut` slid along the
   *  jamb's opposite channel (the bolt's art.nr is a placeholder until known). */
  joint: { bolt: string; nut: string; perEnd: number };
  /** The leaf as built is a ready set up to this frame height (2540): taller, the header is not standard. */
  standardTop: number;
}

/** Byggeregel X21: the door opening between the jambs, mm: the leaf and the air at both sides. */
export const doorOpening = (d: TextileDoorRecipe) => d.leaf.w + 2 * d.air.side;
/** Byggeregel X21: where the header starts above the floor, mm. */
export const headerBottom = (d: TextileDoorRecipe) => d.air.floor + d.leaf.h + d.air.header;

export interface Recipes {
  wall: WallRecipe;
  textileFrame: TextileFrameRecipe;
  textileDoor: TextileDoorRecipe;
  beam: BeamRecipe;
  door: DoorRecipe;
  shelf: ShelfRecipe;
  counter: CounterRecipe;
}

/** Same rule for a free-standing textile wall and a system wall that stands free (S2, X8). */
const SUPPORT: SupportRule = { min: 2, minFrom: 1000, maxEnd: 1000, maxGap: 3000 };

/** Byggeregel X2, X9: a 43TX frame for whole metres c/c stands the side deduction and the air shorter (960 is 1 m, 1960
 *  is 2 m … with today's 20 + 20). Read from the rules, so a changed air changes every standard size (X9:
 *  the rules never say two things). */
export const metreGap = (s: Pick<InFrameParams, 'side' | 'air'>) => s.side + s.air;

/** How far a frame end at a post, or a free end, stands in from its point, mm: half the side deduction and the air (X2, X8). */
export const frameInset = (s: Pick<InFrameParams, 'side' | 'air'>) => (s.side + s.air) / 2;

/** A wall post's width, mm (94: 40), from the profile library. */
const POST_W = profileSize(SYSTEM.post).w;

/**
 * Byggeregel X2, X9: the 43TX frame as the building system has it, mm: the side deduction (a post's centre to its face,
 * where a frame's side ends: 20), the air (20) and the frame profile's width (40). The standard recipe is built from
 * these, and the rules' frame values default to them (rules/rules.ts), so the two never say different things.
 */
export const FRAME_SYSTEM: Pick<InFrameParams, 'side' | 'air' | 'prof'> = {
  side: Math.round(nodeReach({ profile: SYSTEM.post, turns: 0 }, [1, 0]) * 10) / 10,
  air: 20,
  prof: profileSize(SYSTEM.frame).w,
};

/** Byggeregel X9: Flex c/c steps the 43TX standard lengths follow, mm. */
export const STANDARD_CC = { step: 500, max: 5000 };
const MAX_RAIL = 5000;
const FRAME_PROFILE = SYSTEM.frame;

/**
 * Byggeregel X9: standard textile walls on Flex follow Flex's standards. Every c/c step
 * gives the lengths: inside a span, c/c − `gap` (460, 960 … with today's rules: between two posts, two 194s or free
 * ends alike); the gross size, c/c + one profile (`profile`, 40 like 94 and 92: 540, 1040 … and the heights 2540, 3040
 * …); and, given `corner`, a frame on a wall into an inner corner, c/c − `corner` (920, 1920 …), at most `maxRail`.
 * Derived, never a list typed in.
 */
export function standardLengths(cc: { step: number; max: number }, gap: number, profile: number, maxRail: number, corner?: number): number[] {
  const out = new Set<number>();
  for (let c = cc.step; c <= cc.max; c += cc.step)
    for (const x of [c - gap, c + profile, ...(corner === undefined ? [] : [c - corner])]) if (x > 0 && x <= maxRail) out.add(x);
  return [...out].sort((a, b) => a - b);
}

/**
 * Byggeregel X9, X23: what a frame on a wall running into an inner corner stands short of a whole
 * c/c, mm: at its far end half the gap (as any frame end at a post), at the corner the other frame's centre line (half
 * a post and half a frame out from the wall, X2) and the 194's reach from it (X23). With today's rules 20 + 40 + 20 = 80.
 */
export function innerCornerGap(s: Pick<InFrameParams, 'side' | 'air' | 'prof'>): number {
  return metreGap(s) / 2 + Math.round(POST_W / 2 + s.prof / 2) + Math.round(nodeReach({ profile: '194', turns: 0 }, [1, 0]));
}

export const RECIPES: Recipes = {
  wall: {
    post: SYSTEM.post,
    feet: [
      { code: '700', qty: 1 },
      { code: 'M10x65', qty: 1 },
    ],
    footprint: { along: 40, across: 40 },
    topRail: SYSTEM.topRail,
    bottomRail: SYSTEM.bottomRail,
    railCoupling: '600',
    plate: { code: 'HDF', w: 976, h: 2440 },
    support: { foot: { code: '750', along: 80, across: 500 }, pin: '795', rule: { ...SUPPORT, pair: 2000 } },
    raise: { joint: '609', topRail: '292', coupling: '600', wire: { eyebolt: 'Øyebolt M5', nut: '503' } },
  },
  textileDoor: {
    leaf: { w: 950, h: 2090 },
    air: { floor: 20, header: 10, side: 5 },
    hinge: { code: '400', qty: 2, inset: 150 },
    joint: { bolt: 'bolt-m8-tbd', nut: '505', perEnd: 2 },
    standardTop: 2540,
  },
  textileFrame: {
    profile: FRAME_PROFILE,
    corner: '617',
    // threadMin: placeholder until Bjørn gives the shortest piece 609 fits
    splice: { thread: '609', slide: { code: '604', perRail: 2 }, threadMin: 300 },
    maxRail: MAX_RAIL,
    standard: standardLengths(STANDARD_CC, metreGap(FRAME_SYSTEM), FRAME_SYSTEM.prof, MAX_RAIL, innerCornerGap(FRAME_SYSTEM)),
    minSplice: 50,
    brace: '90',
    spliceBrace: 150,
    wire: { eyebolt: 'Gjennomgående øyebolt' },
    braceCoupling: '600',
    // Byggeregel X19: 520 is blocked where a standing 43TX lies over the post; a placeholder until solved
    // 520 needs the post's channel free: the frame's standing 43TX moved at least 25 past c/c with the post (X19:
    // an estimate, to be confirmed by a sketch)
    wall: { fixing: { code: '520', support: { ...SUPPORT, minFrom: 0 }, shift: 25 }, placeholder: 'kobling-tbd' },
    counter: {
      fixing: { code: 'bru-disk', support: { ...SUPPORT, minFrom: 0 }, perPoint: 2 },
      bridge: { profile: '01', length: 60, holes: [20, 10], screw: 'M5 × 10', nut: '503' },
    },
    feet: {
      cornerPost: SYSTEM.cornerPost,
      post: '194',
      cornerPostCap: 7,
      foot: { code: '740', along: 400, across: 400 },
      smallFoot: { code: '730', along: 250, across: 300 },
      // Byggeregel X8: «1 m» is the standard 1 m frame, 960 (1000 − 40 in the building system)
      support: { ...SUPPORT, slack: metreGap(FRAME_SYSTEM) },
    },
  },
  beam: {
    profile: SYSTEM.beam,
    coupling: '600',
    hook: { profile: '01', top: 20, leg: 80, screw: 'M5 maskinskrue', nut: '503' },
    lift: { profile: '94', length: 80, post: '609', hook: '600' },
    half: { profile: '92', length: 80 },
  },
  door: {
    leaf: 2000,
    floorGap: 20,
    topGap: 10,
    curtainBottomRail: '92',
    frame: '292',
    hinge: { code: '403', fromEnd: 150 },
    lock: { code: '410', height: 1000 },
  },
  // H2, H3: 91F at the ends, 91FF between, 290 mm, one 600 into the post; board 18 × 300 × 976 into the post's inner corner
  shelf: {
    end: '91F',
    twin: '91FF',
    bracket: 290,
    coupling: '600',
    board: { code: 'HYLLEPLATE', w: 976, d: 300, t: 18 },
    // H9–H12 (STL «enkel hylle» and «hjørnehyller» in a system corner): 01 with 01-kanal-krok, 91 × 80 or
    // 91FF; boards 960 × 290 («hjørne hylleplate», H13: its back rail stands behind it), 655 × 300 («2/3»)
    corner: {
      rail: '01',
      hook: '01-kanal-krok',
      bracket: '91',
      short: 80,
      single: 200,
      play: 1,
      endPlay: 4.5,
      twoThirdsPlay: 2,
      behind: 10,
      flange: 10.5,
      body: 30,
      boards: {
        // 290 deep: its back rail stands behind it (H13)
        corner: { name: 'Hjørne hylleplate', w: 960, d: 290 },
        twoThirds: { name: '2/3 hylleplate', w: 655, d: 300 },
      },
    },
  },
  // K1 (STL «6560 barinformasjonsdisk»): 92L corners, 93 top and middle, 92 at the bottom all round (also at the open back, K3), 600 in the
  // rail ends, wall plate 3 mm, Fibraplast 6 mm top and shelf, straight on the floor (no feet)
  counter: {
    nodes: ['92L', '93', '94'],
    insert: { code: '700', lift: 7, block: 20 },
    rail: '93',
    innerRail: '94',
    module: { whole: 1000, half: 500 },
    bottomRail: '92',
    coupling: '600',
    plate: 'HDF',
    board: { code: 'FIBRAPLAST6', t: 6 },
    height: 1040,
    middle: 750,
    top: 1000,
    channel: { inset: 10 },
    plateThickness: 3,
    platePlay: 4,
    door: { overlap: 10, track: 10 },
    boardPlay: 2,
    stock: { length: 1020, depth: 520, ral: '9010' },
  },
};

const ofRules = new WeakMap<InFrameParams, TextileFrameRecipe>();
/**
 * Byggeregel X2, X8, X9: the textile frame recipe for these frame rules (Kostgrunnlag › Regler). The standard lengths,
 * the whole-metre gap and the 1 m slack of the foot plate rule are derived from the side deduction, the air and the
 * frame profile, so changing one changes all of them (X9). `RECIPES.textileFrame` is the one for the
 * building system's own values (`FRAME_SYSTEM`), which the app's default rules have.
 */
export function textileFrameOf(s: InFrameParams): TextileFrameRecipe {
  const d = FRAME_SYSTEM;
  if (s.side === d.side && s.air === d.air && s.prof === d.prof) return RECIPES.textileFrame;
  const hit = ofRules.get(s);
  if (hit) return hit;
  const r = RECIPES.textileFrame;
  const gap = metreGap(s);
  const own: TextileFrameRecipe = {
    ...r,
    standard: standardLengths(STANDARD_CC, gap, s.prof, MAX_RAIL, innerCornerGap(s)),
    feet: { ...r.feet, support: { ...r.feet.support, slack: gap } },
  };
  ofRules.set(s, own);
  return own;
}
