// What is to be built, in Foga terms and mm. Neutral: no plan geometry, no prices, no loose goods.
// fromVariant.ts derives it from the stand sketch; the engine turns it into a parts list.
import type { CounterParts } from './counter';

/** One wall module between two posts (cc 1000). */
export interface ModuleSpec {
  /** RAL of the plate (the header plate above an opening). */
  plate: string;
  /** A door or curtain: the module gets a header instead of a full wall. */
  opening: boolean;
  /** The opening is a curtain: its header has 92 at the bottom for the glider (Byggeregel D2). */
  curtain?: boolean;
  /** Length c/c, mm, of a module other than the whole 1000: a shorter one (250, 500 or 750, Byggeregel V1) or a fence's
   *  longer (V26, up to 2000); omitted for a whole one. */
  cc?: number;
  /** Lav vegg (Bjørn 7.12.2026): the shorter post it stands on, mm; 92 at the bottom and the top (foga/section.ts). */
  low?: number;
  /** Gjerde (V26): a fence's module, named so on the picking list. */
  fence?: true;
}

/** The upper felt of a raised module (Byggeregel V18): its 292 top rail and its plate. */
export interface RaiseSpec {
  /** RAL of the upper plate: the wall's own colour. */
  plate: string;
  /** The 94 joined onto its posts, mm (stock length). */
  len: number;
  /** Length c/c, mm, of a shorter module; omitted for a whole one. */
  cc?: number;
  /** A second upper plate back to back with it, in this RAL, toward a neighbour (Byggeregel V20). */
  back?: string;
}

/** One length of takdrager, post centre to post centre. */
export interface BeamSpec {
  /** Post centre to post centre (or to the joint), mm. */
  lengthMm: number;
  /** The half metre at the end of a length, joined onto the whole length before it with a standing 92 (Byggeregel T18). */
  joined?: true;
}

/**
 * What one textile frame is built of, counted once (calc/textile/common.ts): the picking list (engine.ts) and the
 * kalkyle (calc/textile/lines.ts) both read it. A corner post shared by two free-standing frames is not here
 * (calc/textile/production.ts counts them).
 */
export interface FrameParts {
  /** Frame profile pieces by cut length: top and bottom rails, the sides or the uprights at free ends, mm. */
  cuts: readonly (readonly [length: number, qty: number])[];
  /** The pieces among `cuts` with a butt end, at a rail splice or a 92LTX corner post; the rest are mitred (Bjørn 8.11.2026):
   *  length, butt ends per piece (1 or 2), qty. */
  butt?: readonly (readonly [length: number, ends: number, qty: number])[];
  /** The splice pieces among `cuts` (Byggeregel X9): always cut for the job, also where the length is a standard one,
   *  since a standard length cannot be spliced onto another. Length, qty. */
  spliced?: readonly (readonly [length: number, qty: number])[];
  /** Upright braces, each stored with its couplings. */
  braces: { qty: number; length: number };
  /** Loose parts by Foga code: corner and splice connectors, wall brackets, foot plates. */
  loose: readonly (readonly [code: string, qty: number])[];
  /** Couplings to put together and take apart on site: the corner and splice connectors and both ends of every brace. */
  couplings: number;
}

/** One textile frame, on a system wall or on foot plates (one product, Bjørn 7.11.2026). Sizes as built, mm. */
export interface FrameSpec {
  /** Production position: T1, T2 … on a wall, F1, F2 … on foot plates. */
  pos: string;
  parts: FrameParts;
}

export interface FogaStructure {
  /** Posts: every wall point and every point a takdrager needs, of the standard length (94 with foot). */
  posts: number;
  /** Lav vegg and gjerde: the shorter posts only lower walls stand on, by length, mm (94 with foot); `bare` of them on a
   *  støtteplate, picked without it. */
  lowPosts?: { len: number; qty: number; bare?: number }[];
  modules: ModuleSpec[];
  beams: BeamSpec[];
  /** Hooks in Flex 01 a takdrager hangs on another beam or a wall's top rail 92 with (calc/beams/beamHooks.ts): one leg
   *  (enveis) or two (toveis). */
  beamHooks?: { oneWay: number; twoWay: number };
  /** Takdrager lifted over a textile wall (calc/beams/beamLift.ts): posts extended under them, hook points between a lifted
   *  beam and one that is not, and ends on a wall between its posts (T15); `length`: the 94 piece, mm, when not the
   *  recipe's (T19). */
  beamLift?: { posts: number; hooks: number; walls?: number; length?: number };
  /** Textile frames, on walls and on foot plates. */
  frames: FrameSpec[];
  /** 92LTX corner posts, each shared by the two runs meeting there, by length `H`. */
  cornerPosts?: { qty: number; H: number }[];
  /** Byggeregel X23: 194 posts where textile walls meet without a 92LTX, by length `H`; picked whole. */
  textilePosts?: { qty: number; H: number }[];
  /** Støtteplater under the posts of system walls that stand free (calc/wallSupports.ts), and of drawn takdrager. */
  wallFeet?: number;
  /** Of `posts`, those standing on a støtteplate: picked without the adjustable foot (Bjørn 1.11.2026). */
  barePosts?: number;
  /** Plates (RAL) picked to swap into a stand wall the organiser builds: plate only, the wall is not in `modules`. */
  swaps?: string[];
  /** Shelves: boards, and brackets at a row's ends (91F) and between two boards (91FF), Byggeregel H2; in corners short
   *  91 and 01 rails (Byggeregler H10–H12). */
  shelves?: ShelfSpec;
  /** Counters built on site (Byggeregler K10–K13): their parts, picked loose. A standard counter is picked whole and is
   *  not here (K22). */
  counters?: CounterParts;
  /** Inserts 700 under counters standing over a foot plate, without set screw (Byggeregel K23). */
  counterInserts?: number;
  /** Raised walls (Byggeregel V18): the upper felts, and the 94 pieces joined onto the posts by length. Always the
   *  exhibitor's, also over the organiser's stand walls. */
  raises?: { modules: RaiseSpec[]; posts: { len: number; qty: number }[] };
  /** Ceiling wires on raised walls (Byggeregler S9, S10): each fixed in the top rail with an eyebolt and a 503. */
  wires?: number;
  /** Ceiling wires on textile frames reaching over their wall's top (Byggeregel X14): each fixed in the frame's top
   *  rail with a through-eyebolt. */
  textileWires?: number;
}

/** A shelf board: standard 976 × 300, corner 960 × 290, 2/3 655 × 300 (Byggeregler H10–H13). */
export type BoardKind = 'standard' | 'corner' | 'twoThirds';

export interface ShelfSpec {
  /** All boards, and by kind when any is not standard. */
  boards: number;
  kinds?: Partial<Record<BoardKind, number>>;
  end: number;
  twin: number;
  /** Short 91 under a corner board, in its rails: at its back, and at its front when alone (H10, H13). */
  short?: number;
  /** 01 rails by standard length, mm. */
  rails?: Record<number, number>;
}
