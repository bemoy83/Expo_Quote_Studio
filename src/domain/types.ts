// Stand model: the single source of truth. Plan, 3D, calc, quote and production are derived from it.
// Units are metres. The plan origin is the back-left corner; x grows to the right, y toward the front (aisle).
//
// Glossary (spec term → code):
//   Stand → Stand · Vegg → Wall · Åpning → Opening · Gulv → Floor · Objekt → PlacedObject
//   Tekstilvegg → TextileWall · Frittstående tekstilvegg → FreeTextile · Foliedekor → Foil · Tellevare → CountedItem · Variant → Variant
//   Prosjekt → Project · Produkt → Product (see catalog)


export type Point = readonly [x: number, y: number];

/** rekke · hjørne · ende · øy */
export type StandType = 'row' | 'corner' | 'end' | 'island';

export type Side = 'back' | 'front' | 'left' | 'right';

export interface Stand {
  /** Width along the aisle, whole metres. */
  width: number;
  /** Depth from the aisle, whole metres. */
  depth: number;
  type: StandType;
  /** Which side is open on a corner stand (besides the front). */
  cornerSide?: 'left' | 'right';
}

/** A straight wall run on the 1 m grid. It is built from modules at cc 1000. */
export interface Wall {
  id: string;
  from: Point;
  to: Point;
  /** RAL code of the wall plate. Falls back to the variant's default plate. */
  plate?: string;
  /** Set on the walls a room generates (see rooms.ts). They are rewritten whenever the room changes. */
  room?: { id: string; side: number };
  /** Where a door or curtain off the whole metres starts its 1000 module, metres from `from` (Byggeregel D8). Kept in
   *  step with the openings on the wall by replaceWalls; omitted when none is off them. */
  breaks?: number[];
  /** A fence (V26): the takdrager posts standing in its line (Bjørn 8.12.2026: a beam's post is never moved for a
   *  fence), where its spans meet a post: whole spans laid up to each, the rest last beside it, on again from it. Kept in
   *  step with the beams by fitFencePosts (domain/wallProducts.ts); omitted when none stands in it. */
  posts?: Point[];
  /** The wall's top, mm from the floor (one height per wall, Bjørn 7.12.2026). Over the standard it is raised
   *  (Byggeregel V18): a 94 of top − 2540 joined onto every post, with an upper felt above the old top rail. Omitted:
   *  the standard 2540. */
  top?: number;
  /** What product the wall is (Bjørn 8.12.2026): a fence (gjerde) spans up to 2000 c/c on short posts. Omitted: a wall. */
  product?: 'fence';
}

/** An optional takdrager drawn inside the stand: a straight run on the 1 m grid (calc/beams/innerBeams.ts). */
export interface InnerBeam {
  id: string;
  from: Point;
  to: Point;
}

/**
 * Bakrom, møterom, lager, frihåndsrom: a right-angled outline on the 1 m grid that owns its walls (see outline.ts).
 * Its sides are generated as walls (`<id>.<side>`) after the stored walls, so a side that already has a stand wall
 * or a drawn wall shares it and is built once. Calc only ever sees the walls.
 */
export interface Room {
  id: string;
  /**
   * Corners in whole metres, canonical: from the back-most, then left-most corner, clockwise in the plan.
   * Four for a rectangle, six for an L. Side i runs from corner i to corner i + 1.
   */
  outline: Point[];
  /** Shown in the plan and on the quote: Bakrom, Lager, Møterom … */
  label?: string;
  /** RAL of the room's own walls. Falls back to the variant's default plate. */
  plate?: string;
  /** Modules taken out with the eraser: open, no wall and no product. */
  gaps?: { side: number; module: number }[];
  /** The sides' tops, mm (Byggeregel V18), as `Wall.top`: a room side is a wall like any other. */
  tops?: { side: number; top: number }[];
}

/**
 * A door or curtain (Flex), stored where it stands: its module from `from` to `to`, whatever wall it stands in
 * (Bjørn 6.12.2026: a door is a thing of its own, not a module of a wall). Read it on its wall as an Opening with
 * openingsOf (domain/doorList.ts). The header panel (overstykke) is implicit.
 */
export interface Door {
  id: string;
  from: Point;
  to: Point;
  /** Art.nr of the door or curtain. */
  product: string;
  /** Which side the leaf swings to: 1 = left of from → to, −1 = the other. Omitted: the wall's default (into the stand
   *  on its edge, out of a room). */
  swing?: 1 | -1;
  /** Which end it hangs on: 1 = at `from`, −1 = at `to`. Omitted: 1. */
  hinge?: 1 | -1;
  /** A curtain's colour: the key of one of its product's fabrics. Omitted: the first, the default. */
  fabric?: string;
}

/** A door or curtain as it stands in a wall module: a view of a Door (openingsOf), never stored. */
export interface Opening {
  id: string;
  wallId: string;
  /** Module index counted from the wall's `from` end. */
  module: number;
  /** Art.nr of the door or curtain. */
  product: string;
  /**
   * Which side a door swings to, relative to the wall direction from → to:
   * 1 = left normal (−dy, dx), −1 = the other side. Omitted: into the stand on a perimeter wall, else 1.
   */
  swing?: 1 | -1;
  /**
   * Which end of the module the door hangs on: 1 = the end toward the wall's `from`, −1 = the other. Omitted: 1.
   * Kept on the same world end when the wall is rewritten (as swing).
   */
  hinge?: 1 | -1;
  /** A curtain's colour: the key of one of its product's fabrics. Omitted: the first, the default. */
  fabric?: string;
}

/** A floor tile in 0,5 m cells: starts at cell (i, j), w × h cells (domain/floor/). */
export interface FloorTile {
  i: number;
  j: number;
  w: number;
  h: number;
  /** Floor product's art.nr. */
  product: string;
  /** Set on a lane of rolled floor (engangsteppe): the direction the roll runs, along its length. A lane is at most
   * one roll wide across it; a narrower lane is cut lengthwise from a whole roll. */
  roll?: 'x' | 'y';
  /** Lane laid by Fyll (domain/floor/rollFill.ts): the lanes of one fill share this id, so the fill can be laid another way. */
  fill?: string;
  /** Lanes cut from one piece of roll: two narrow lanes side by side, or one narrow lane split in two halves laid end
   * to end. The piece is as long as the longest of them. */
  split?: string;
}

export interface Floor {
  /** Laid tiles, never overlapping. Their edges are the joints. */
  tiles: FloorTile[];
  /** Monteringsplast over the whole floor area. */
  protection: boolean;
}

/** Furniture, counters: drawn from above, placed and colliding. */
export interface PlacedObject {
  id: string;
  product: string;
  x: number;
  y: number;
  rot: number;
  /** A counter's plates (Byggeregel K6): a wall colour, RAL. Omitted = the counter as in stock, white 9010. */
  ral?: string;
  /** A counter or podium from Disker og podier (Byggeregler K10–K13, domain/podiums.ts): its sections in its own
   *  coordinates around (x, y), mm c/c between nodes on the 250 grid, front toward +y unturned. */
  sections?: CounterSection[];
  /** A counter on inserts 700 also where no foot plate is under it, so it stands as high as one over a plate
   *  (Byggeregel K23, Bjørn 16.11.2026). */
  inserts?: true;
  /** A furniture set it was placed with (Møte, Lounge, Mingle; Bjørn 14.11.2026): the objects sharing this id move,
   *  turn and settle as one, and stay apart from each other's collisions (a chair may tuck under its table). Loosened
   *  from the set, it is a piece on its own. */
  set?: string;
}

/** One section of Disker og podier (K10, K12): x and z from node to node, mm, and its height `h`, CC 250, 500, 750 or
 *  1000 (the underside of its top rail). `sides`: what its outer sides are (K16), by the way each faces. */
export interface CounterSection {
  x: [number, number];
  z: [number, number];
  h: number;
  sides?: Partial<Record<SectionSideKey, SectionSide>>;
  /** Its shelves (K19), the CC heights 250, 500 or 750 below `h`, low to high; each splits its sides into one more
   *  light opening (K16). */
  shelves?: number[];
}

/** A side of a section by the way it faces: across x at x[0] (`x-`) or x[1] (`x+`), across z at z[0] or z[1]. */
export type SectionSideKey = 'x-' | 'x+' | 'z-' | 'z+';

/** What a light opening of a counter's side is (Byggeregel K16), when not a plate: open, or a sliding door (K17). The
 *  light openings of a side are counted from the floor, one under each shelf (K19) and one over the highest. */
export type CounterLight = 'open' | 'door';

/** One side of a section (K16): each light opening from the floor up, a plate where missing or null. Only where the side
 *  is outside the counter; a side that becomes inner loses it (domain/podiumFaces.ts). */
export interface SectionSide {
  lights?: (CounterLight | null)[];
  /** A colour of its own on each light opening, from the floor (Byggeregel K6, Bjørn 18.11.2026): the plate, or both
   *  leaves of the sliding door there. null or none: the counter's colour. */
  ral?: (string | null)[];
  /** Print on each light opening, from the floor (Byggeregel K20, Bjørn 18.11.2026: as on a wall): the motif, as a decal
   *  over the plate or sliding door there. null or none: no print. */
  print?: (PodiumPrint | null)[];
  /** Decals on it (K20). */
  decals?: PodiumDecal[];
}

/** Print on one plate of a counter (K20): the whole motif on it, or with `run` its share of one picture over every plate
 *  of the counter with the same `run` (the paint bucket, as `Foil.run` on a wall). */
export interface PodiumPrint {
  motif: string;
  run?: string;
}

/** A decal on a side of a counter of Disker og podier (K20), mm: its size, its centre from the middle of the section's
 *  side as seen from outside (left to right), and its centre's height above the floor. */
export interface PodiumDecal {
  id: string;
  motif: string;
  w: number;
  h: number;
  x: number;
  y: number;
}

/**
 * A textile wall (Byggeregel X1, X13: one product however it is mounted): a 43TX frame with fabric on both faces, a
 * straight run in plan from `from` to `to`. Nothing says how it is mounted: a run standing up against a system wall's
 * face (its centre line half a post plus half a frame from the wall line) is mounted on that wall, any other run stands
 * on foot plates (Bjørn 21.11.2026: «veggmontert er bare enda en kobling»; domain/textile/mounts.ts reads it). Two runs
 * whose ends meet at a right angle share a 92LTX corner post (X7).
 */
export interface Textile {
  id: string;
  /** The frame's ends in plan, m, on its centre line. */
  from: Point;
  to: Point;
  /** Face A: left normal of from → to (as door swing, side 1). Face B: the other (side −1). */
  a?: TextileFace;
  b?: TextileFace;
  /** Height in metres, from the floor: every textile wall stands on the floor (X14). Omitted means full wall height. */
  height?: number;
  /** On a wall: fills the free span it sits in and grows or shrinks with it ("Fyll veggen"). */
  fit?: boolean;
  /** Byggeregel K24: the counter it is mounted on, by id. Stored because a frame standing free against a counter stands
   *  where a mounted one does (the counter stands over its foot plates, K23): where it stands cannot tell them apart.
   *  It is mounted only while it also stands against a closed side of that counter. */
  counter?: string;
  /** Byggeregel X21: a textile door after this run's end, in its line: the opening (`RECIPES.textileDoor`) runs from the
   *  end to where the next run in line begins, whose end is the other jamb. One per end. */
  doors?: TextileDoor[];
  /** Byggeregel X23: the ends of this run that stand at a 194 post rather than a 92LTX, chosen (Bjørn 6.12.2026: a
   *  four-way coupling point for a corner where seamless textile round the outside is not wanted). Stored on the run
   *  so it moves with it; a post is there when any run ending at the point has it. */
  posts?: ('from' | 'to')[];
}

/** Byggeregel X21: a door in a textile wall, stored on the run whose end is one jamb (Bjørn 6.12.2026). */
export interface TextileDoor {
  end: 'from' | 'to';
  /** The side the leaf swings to: 1 toward face A of the run it is stored on, −1 toward face B. Omitted: 1. */
  swing?: 1 | -1;
  /** The jamb it hangs on: 1 this run's end, −1 the other run's. Omitted: 1. */
  hinge?: 1 | -1;
  /** In a corner with no run in line (Bjørn 6.12.2026): the door's line turns off this run's end, 1 to its left, −1
   *  to its right; the end is the corner point, and the swing is the side of the door's own line. Omitted: in line. */
  turn?: 1 | -1;
}

/** Byggeregel X21/X23: a textile door standing on its own, before any textile wall reaches it (Bjørn 6.12.2026: draw
 *  in any order). `from`–`to` are its drawn points, one door module (1000 c/c) apart along a grid line; each jamb is a
 *  Flex post or a 194 of its own there. When a textile wall comes to end at one of its points, the door goes onto that
 *  wall (adoptDoors) and is stored as a TextileDoor from then on. */
export interface FreeDoor {
  id: string;
  from: Point;
  to: Point;
  /** The side the leaf swings to: 1 left of from → to. Omitted: 1. */
  swing?: 1 | -1;
  /** The jamb it hangs on: 1 at `from`, −1 at `to`. Omitted: 1. */
  hinge?: 1 | -1;
}

/** A textile wall as it stands on a system wall (InFrame), read from where its run stands (mounts.ts): on wall
 *  `wallId`, face `side`, over the span `from`–`from + width` along the wall. A view, never stored. */
export interface TextileWall {
  id: string;
  wallId: string;
  /** Offset along the wall from `from`, metres. */
  from: number;
  /** Span along the wall, metres. */
  width: number;
  /** Height in metres, from the floor. Omitted means full wall height. */
  height?: number;
  /** Wall face, as for door swing: 1 = left normal of from → to, −1 = the other. Omitted: into the stand (see faces.ts). */
  side?: 1 | -1;
  motif?: string;
  /** Fills the free span it sits in and grows or shrinks with it ("Fyll veggen"). */
  fit?: boolean;
  /** What the textile is. Omitted: printed. */
  fill?: TextileFill;
  /** The face toward the wall, kept so it comes back when it is taken off the wall again (Byggeregel X13). */
  back?: TextileFace;
}

/** trykt · hvit uten grafikk · kundens egen duk i samme størrelse (bare montering) · ingen duk på den siden (Bjørn
 *  6.12.2026: et lager har duk bare utvendig; ingen på begge sider er rammen alene) */
export type TextileFill = 'print' | 'white' | 'reuse' | 'none';
/** A fill with a textile in the frame: everything but none. */
export type FabricFill = Exclude<TextileFill, 'none'>;

/** One face of a textile wall: printed, white, the customer's own or none (X20). */
/** Byggeregel X22: a room walled in by textile walls with a textile door. Found again by its door (`door`, as
 *  domain/textile/door.ts names it) and the side of it the room is on (`side`: 1 left of the door's a → b). */
export interface TextileRoom {
  id: string;
  door: string;
  side: 1 | -1;
  /** Lager (omitted), Bakrom, Møterom … */
  label?: string;
}

export interface TextileFace {
  /** Omitted: printed. */
  fill?: TextileFill;
  /** Motif shown in plan and 3D for a printed face. */
  motif?: string;
}

/**
 * Frittstående tekstilvegg: a textile wall standing on foot plates, textile on both faces, not part of the Foga wall
 * system (no rooms or doors). Axis-aligned. A run longer than the max rail length stays one frame with spliced top
 * and bottom rails. The stored run itself (mounts.ts `freeTextiles`).
 */
export type FreeTextile = Textile;

/** Foil decor inside a single wall panel (960 × 2420), never across a post. A print covering the panel may sit on a door. */
export interface Foil {
  id: string;
  wallId: string;
  module: number;
  /** Wall face, as for textiles. */
  side?: 1 | -1;
  /** Covers the whole panel. Size and position then follow the panel. */
  full: boolean;
  /** Decal size, metres. */
  width: number;
  height: number;
  /** Decal centre: offset from the panel centre along the wall (from → to), and height above the floor, metres. */
  x: number;
  y: number;
  motif?: string;
  /**
   * Print stretched over several plates (the paint bucket with «Print», domain/print.ts): the id shared by its plates.
   * Omitted: a decal, or a whole motif on this one plate.
   */
  run?: string;
  /** Part of the motif on this plate, as fractions of the image seen from the face: [left, top, right, bottom]. */
  crop?: [number, number, number, number];
  /**
   * On a door: the one surface the print shows on (Bjørn 18.11.2026: the header and the leaf are surfaces of their own,
   * the brush prints each by itself). Its picture is still laid over the box `width` × `height` at `y`; only this
   * surface's window of it shows. None: one picture over both (the paint bucket).
   */
  door?: DoorSurface;
  /** On the upper felt of a raised plate (Byggeregel V20), a band of its own over the middle rail: `y` is still from the
   *  floor. None: on the plate. */
  upper?: true;
}

/** The two surfaces of a door module: the header plate (overstykke) and the door leaf. */
export type DoorSurface = 'header' | 'leaf';

/**
 * A shelf (hylle 6311): one board in one wall module, on brackets in the posts' face channels (byggeregler H1–H6,
 * domain/shelves/, domain/fittings.ts). Shelves side by side at the same height are a row and share the bracket between them.
 */
export interface Shelf {
  id: string;
  wallId: string;
  module: number;
  /** Wall face, as for textiles and foils. */
  side?: 1 | -1;
  /** Top of the board above the floor, metres. */
  y: number;
}

/** Power, AV, plants: counted, not placed. */
export interface CountedItem {
  product: string;
  qty: number;
}

/** A free-text line on the quote (catering, staff …). Never drawn. */
export interface LooseLine {
  id: string;
  name: string;
  qty: number;
  price: number;
}

export type VariantName = 'A' | 'B' | 'C' | 'D';

/** The decor a plate has of its own (Variant.decor): its colour, RAL. */
export interface PlateDecor {
  ral?: string;
}

export interface Variant {
  name: VariantName;
  stand: Stand;
  /** RAL code used by walls without their own plate. */
  defaultPlate: string;
  /** Stored walls first, then the walls generated by `rooms`. */
  walls: Wall[];
  /**
   * The decor of single plates, by the plate's owner address (felles plateregel, trinn B1, Bjørn 18.11.2026): a wall's
   * plate as `wallId@a-b` (mm from the wall's start), a door leaf as `openingId/leaf`. Only plates with decor of their
   * own are here; the rest take their wall's colour. Carried to where the plates went after any edit (plateDecor.ts).
   */
  decor?: Record<string, PlateDecor>;
  rooms: Room[];
  /** Byggeregel X22: rooms of textile walls (Bjørn 6.12.2026), read from where the walls stand; stored is only that it
   *  is a room and its name. Omitted = none. */
  textileRooms?: TextileRoom[];
  /** Byggeregel X21: textile doors no textile wall reaches yet. Omitted = none. */
  freeDoors?: FreeDoor[];
  /** Flex doors and curtains, where they stand (read them on their walls with openingsOf). */
  doors: Door[];
  floor: Floor;
  objects: PlacedObject[];
  /** Textile walls, on system walls and on foot plates alike (read them with onWall/onFeet, domain/textile/mounts.ts). */
  textiles: Textile[];
  foils: Foil[];
  counted: CountedItem[];
  loose: LooseLine[];
  /** Standard takdrager turned off (true) or on (false); omitted = the stand type's default: they follow the stand
   *  walls, so on, except on an island, which has none (Bjørn 3.11.2026, {@link standardBeamsOn}). */
  noBeams?: boolean;
  /** Innvendige takdragere the customer draws, always the exhibitor's (calc/beams/innerBeams.ts). Omitted = none. */
  innerBeams?: InnerBeam[];
  /** Shelves on wall faces (domain/shelves/). Omitted = none. */
  shelves?: Shelf[];
  /** Discount on the stand's sum, set by the seller in the kalkyle (pricing/discount.ts). Omitted = none. */
  discount?: Discount;
}

/** A discount on the whole stand: a share of the sum (`pct`, 0–100) or an amount in kroner eks. mva. (`kr`). */
export interface Discount {
  kind: 'pct' | 'kr';
  value: number;
}

export interface ProjectField {
  id: string;
  name: string;
  value: string;
}

/** When the stand is built, opens and is taken down. ISO dates (YYYY-MM-DD). Placeholder: later from the OMS project. */
export interface Delivery {
  montering?: string;
  apning?: string;
  demontering?: string;
}

/** Who an invoice line goes to. Stand walls can be billed to the fair organiser (docs/vegger.md). */
export type Payer = 'utstiller' | 'arrangør';

/** Who pays the stand walls of the stand type, and the colour the organiser delivers them in. Set per project (the
 *  fair): later from the OMS project, with the purchased area. Any other colour on a stand wall the organiser pays is a
 *  plate swap the exhibitor pays. */
export interface StandWallTerms {
  payer: Payer;
  ral: string;
}

/** Customer name, project and stand no. are fixed fields; more can be added. */
export interface Project {
  fields: ProjectField[];
  delivery?: Delivery;
  /** Missing: DEFAULT_STAND_WALLS (domain/variant.ts). */
  standWalls?: StandWallTerms;
  /** The kostgrunnlag the quote was last saved with, so it shows what its cost was calculated with. */
  costBasis?: CostBasisRef;
}

/** A customer motif uploaded by the user (image as data URL). */
export interface Motif {
  id: string;
  name: string;
  ratio: number;
  src: string;
}

/** What a quote remembers about the basis it was calculated with. */
export interface CostBasisRef {
  version: string;
  date: string;
  example: boolean;
  /** Fingerprint of everything the calc ran on (`PricingData.code`, src/pricing/data.ts). */
  code: string;
}
