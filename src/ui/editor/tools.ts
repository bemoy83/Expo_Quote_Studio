// Tool state of the sketch screen. UI only, never stored in the model.
import { TILE_FULL, type TileSize } from '../../domain/floor/tiles';
import { type FloorBrushSize } from '../../domain/floor/brush';
import { productTool } from './products';

/** Velg · Pensel · Tøm */
export type Tool = 'select' | 'brush' | 'erase';

/** What the brush draws. The product chosen in the panel decides it ("produkt styrer pensel"). */
export type Brush =
  /** Innervegg. «Fin» (ui/editor/fine.tsx), as Shift held for touch: 250 steps from a 250 node (Byggeregel V1). */
  /** `top`: lav vegg (V23), the top a new wall gets, mm; omitted the standard. `product`: gjerde (V26, its own button
   *  under Flex), at its own height. */
  | { kind: 'wall'; ral: string; top?: number; product?: 'fence' }
  /** Innvendig takdrager: a straight run on the 1 m grid inside the stand (domain/innerBeams.ts). */
  | { kind: 'beam' }
  | { kind: 'floor'; product: string }
  /** A door or curtain; `ral` the door leaf's colour (Farge on the wall tool), omitted = the stand's colour; `fabric`
   *  the curtain's colour, omitted = its first. */
  | { kind: 'opening'; product: string; ral?: string; fabric?: string }
  | { kind: 'object'; product: string }
  /** Disker og podier (Byggeregler K10–K13): sections on the 250 grid, all sides closed, its plates in a wall colour.
   *  «Fin» (ui/editor/fine.tsx), as Shift held for touch: 250 steps, a press by an edge takes it. */
  /** `h`: the height everything drawn gets, CC mm (K12); a påbygg takes its neighbour's. `stock`: the standard counter a
   *  click places (K22, its art.nr), none for «Fri» (a section 500 × 500); a drag always draws free. */
  | { kind: 'podium'; product: string; ral: string; h?: number; stock?: string; turn?: number }
  /** Tekstilvegg: drawn on a system wall it is mounted there (InFrame), anywhere else it stands free on foot plates.
   * Drawn as the wall: 1 m from the metre grid, 250 steps with Shift or «Fin»; a click next to a wall fills its free part. */
  /** `motif`: the graphics the textile drawn gets, or a textile clicked; omitted = drawn without (docs/pille-og-skuff.md, Profilering). */
  /** `height`: the height it is drawn in, m from the floor, one of the standard heights (X14, X18: quick heights on the
   *  pill, the pen remembers the last, X14, X18); omitted = the full frame 2540. */
  | { kind: 'textile'; motif?: string; height?: number }
  /** Tekstildør med overstykke (Byggeregel X21): put in a free-standing textile wall where it is clicked, in the
   *  textile's steps. Its own pen on Fabric (docs/pille-og-skuff.md, Fabric); the Dør of Flex places system doors only. */
  /** Byggeregel X21: the textile door; alone on the floor it stands as high as `height` m (the Fabric pen's, X14). */
  | { kind: 'textileDoor'; height?: number }
  /** Print (`print`, the whole felt 960 × 2420 in foil) or Dekal (`decal`, a foil decal) on a wall felt, each its own pen
   *  of Profilering (docs/pille-og-skuff.md, Profilering). Omitted `pen` only as asked for (panel, upload): the tool's pen takes the motif
   *  (profilePen.ts withMotif). */
  | { kind: 'motif'; motif: string; pen?: 'print' | 'decal' }
  /** Hylle 6311: one board in a wall module, on the face clicked; a drag along the wall lays a row (domain/shelves.ts). */
  | { kind: 'shelf' };

/** The drawing tools in the dock. Each one remembers its own brush (pen); the product chosen decides which tool draws it.
 * Openings and inner beams belong to Flex (`wall`), textile walls and textile doors to Fabric, print and decals to
 * Profilering (docs/pille-og-skuff.md, Fabric: its own tool, without print and decal). Shelves have their own tool, Hyller (docs/pille-og-skuff.md, Hyller:
 * not under Møbel), where later wall fittings (heng) join them. Counters and podiums have theirs, Disker og podier,
 * after Hyller (it took over Disker, the standard counters are its presets, K22). */
export type PenTool = 'wall' | 'floor' | 'fabric' | 'profile' | 'fitting' | 'podium' | 'object';
export type DockTool = 'select' | PenTool | 'erase';

/** What a drawing tool keeps behind its Pensel buttons, by key: the art.nr or motif last in hand (ui/editor/pens.ts). */
export type PenPicks = Partial<Record<string, string>>;

/** The dock tool that draws `b` (its product, motor 3: ui/editor/products/). */
export const penToolOf = (b: Brush): PenTool => productTool(b);

/** What a pen that places a piece of furniture on the floor puts there. */
export function placedBy(b: Brush | null): { product: string } | null {
  return b?.kind === 'object' ? { product: b.product } : null;
}

/** The pen is out (not Velg) and draws this kind; with `id`, this product or motif too. */
export function penOn(tool: Tool, brush: Brush | null, kind: Brush['kind'], id?: string): boolean {
  if (tool === 'select' || brush?.kind !== kind) return false;
  if (id === undefined) return true;
  return ('product' in brush ? brush.product : 'motif' in brush ? brush.motif : undefined) === id;
}

/** The tool shown as active in the dock. */
export const dockToolOf = (tool: Tool, brush: Brush | null): DockTool => (tool === 'brush' && brush ? penToolOf(brush) : tool === 'brush' ? 'select' : tool);

/** Floor brush sizes on the floor tool's quick picks. 1 × 1 and Auto first; the smaller tiles under «Andre». */
export const FLOOR_MAIN: { label: string; size: FloorBrushSize; title: string }[] = [
  { label: '1 × 1', size: TILE_FULL, title: 'Flis 100 × 100' },
  { label: 'Auto', size: 'auto', title: 'Auto · 1 × 1 der det er plass, ellers største flis som passer på ledig gulv' },
];
export const FLOOR_OTHER: { label: string; size: TileSize }[] = [
  { label: '1 × 0,5', size: { w: 2, h: 1 } },
  { label: '0,5 × 1', size: { w: 1, h: 2 } },
  { label: '0,5 × 0,5', size: { w: 1, h: 1 } },
];

export const floorSizeLabel = (s: FloorBrushSize) =>
  s === 'auto' ? 'Auto' : ([...FLOOR_MAIN, ...FLOOR_OTHER].find((x) => x.size !== 'auto' && x.size.w === s.w && x.size.h === s.h)?.label ?? '1 × 1');

/** Calc group hovered in the calc panel; the plan dims everything else. */
export type Highlight = 'walls' | 'beams' | 'openings' | 'textile' | 'foil' | 'floor' | 'objects' | null;

/** A plan layer: the calc groups the plan can dim. */
export type Layer = Exclude<Highlight, null>;

/** Layers that stay at full strength while a pen draws or erases; the rest are toned down so what the pen works on
 * stands out. Flex keeps everything on the walls, Fabric the walls its frames meet, Profilering and Hyller keep the walls they hang on (and what is on
 * them), Disker og podier and Møbel keep the walls they must clear. */
const PEN_LAYERS: Record<PenTool, readonly Layer[]> = {
  wall: ['walls', 'openings', 'beams', 'textile', 'foil'],
  floor: ['floor'],
  fabric: ['walls', 'openings', 'textile', 'foil'],
  profile: ['walls', 'openings', 'textile', 'foil'],
  fitting: ['walls', 'openings', 'textile', 'foil'],
  podium: ['walls', 'openings', 'objects'],
  object: ['walls', 'openings', 'objects'],
};

/** Layers kept at full strength for the tool in hand, or null when nothing is toned down (Velg and Tøm). */
export const penLayers = (tool: Tool, brush: Brush | null): ReadonlySet<Layer> | null =>
  tool !== 'brush' || !brush ? null : new Set(PEN_LAYERS[penToolOf(brush)]);
