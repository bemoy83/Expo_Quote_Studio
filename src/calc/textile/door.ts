// Byggeregel X21: what a textile door is built of (Bjørn 6.12.2026). The runs on each side are ordinary textile walls
// (calc/textile/free.ts), their ends at the door the jambs. Between them the leaf, a 43TX frame of fixed size on two
// hinges 400 on one jamb, and over it the header, a 43TX frame from the leaf's top (plus air) to the wall's top, bolted
// at each end through the jamb into a 505 in its opposite channel. The textile on leaf and header follows the wall's
// faces (an inside without textile stays without, X20). Every measure is read from RECIPES.textileDoor.
import type { DoorPose } from '../../domain/doorPose';
import { doorOpening, headerBottom, RECIPES, type TextileDoorRecipe, type TextileFrameRecipe } from '../../foga/recipes';
import { doorBuilt, ownPostHeld, textileDoorPose, textileDoors } from '../../domain/textile/door';
import type { FaceKey } from '../../domain/textile/free';
import { fullTextileHeight } from '../../domain/textile/inFrame';
import type { Point, TextileFill, Variant } from '../../domain/types';
import type { InFrameParams, Rules } from '../../rules/rules';
import { frameParts, printFileName, type FrameParts } from './common';

/** One textile face of a leaf or header. */
export interface DoorFace {
  face: FaceKey;
  /** Which side of the opening it is on: 1 left of a → b. */
  side: 1 | -1;
  /** T1dA (leaf), T1oA (header) … from the wall's position. */
  pos: string;
  part: 'leaf' | 'header';
  W: number;
  H: number;
  pw: number;
  ph: number;
  fw: number;
  fh: number;
  fill: TextileFill;
  motif: string | null;
  fileName: string | null;
}

/** A frame of the door: its size and where it starts above the floor, mm. */
export interface DoorFrame {
  pos: string;
  W: number;
  H: number;
  bottom: number;
  parts: FrameParts;
}

export interface TextileDoorBuild {
  id: string;
  /** The door's own id and position (TD1): a section of its own (Bjørn 8.12.2026). */
  textileId: string;
  pos: string;
  /** The opening in plan: from the stored run's end (`a`) to the other jamb (`b`), m. */
  a: Point;
  b: Point;
  /** How it lies in the plan: the shared door pose (domain/doorPose.ts), as a Flex door's (openingPose). */
  pose: DoorPose;
  /** The wall's top, mm. Up to the standard top the door is the standard set (fixed price). */
  top: number;
  standard: boolean;
  leaf: DoorFrame;
  header: DoorFrame;
  faces: DoorFace[];
  /** Byggeregel X23: the door's own 194s as its jambs, where nothing is there to couple to: as tall as the wall, each on
   *  a foot plate 750 with its 795 in the centre channel (Bjørn 6.12.2026), mm; `floor` where a frame on a system wall
   *  ends against it and holds it: no foot plate, on the floor (Bjørn 9.12.2026). */
  own: { p: Point; H: number; floor?: true }[];
}

const mm = (m: number) => Math.round(m * 1000);

/** A 43TX frame W × H with its four mitred corners, and the loose parts given. */
function doorFrame(r: TextileFrameRecipe, pos: string, W: number, H: number, bottom: number, loose: [string, number][]): DoorFrame {
  return { pos, W, H, bottom, parts: frameParts(r, [W], { qty: 2, cuts: [H] }, { qty: 0, length: 0 }, [[r.corner, 4], ...loose]) };
}

/** Byggeregel X21: every built textile door: both jambs there (a door with one jamb only is not built). */
export function doorBuilds(v: Variant, rules: Rules, r: TextileFrameRecipe, s: InFrameParams, customer: string, d: TextileDoorRecipe = RECIPES.textileDoor): TextileDoorBuild[] {
  return textileDoors(v).flatMap((x) => {
    if (!doorBuilt(x)) return [];
    // A section of its own (Bjørn 8.12.2026), numbered TD1, TD2 …; as tall as the lower textile wall it hangs in
    const pos = `TD${(v.textileDoors ?? []).findIndex((f) => f.id === x.id) + 1}`;
    const tall = x.jambs.map((j) => j.run.height ?? fullTextileHeight(rules));
    const top = mm(tall.length ? Math.min(...tall) : fullTextileHeight(rules));
    const hb = headerBottom(d);
    const leaf = doorFrame(r, `${pos}d`, d.leaf.w, d.leaf.h, d.air.floor, [[d.hinge.code, d.hinge.qty]]);
    const header = doorFrame(r, `${pos}o`, doorOpening(d), top - hb, hb, [
      [d.joint.bolt, 2 * d.joint.perEnd],
      [d.joint.nut, 2 * d.joint.perEnd],
    ]);
    const k = s.scale / 100;
    const r1 = (n: number) => Math.round(n * k * 10) / 10;
    const faces = ([1, -1] as const).flatMap((side) =>
      [leaf, header].map((f): DoorFace => {
        const face = side === 1 ? 'a' : 'b';
        const fill = x.door[face]?.fill ?? 'print';
        const p = `${f.pos}${face.toUpperCase()}`;
        const pw = f.W + 2 * s.bleed;
        const ph = f.H + 2 * s.bleed;
        return {
          face,
          side,
          pos: p,
          part: f === leaf ? 'leaf' : 'header',
          W: f.W,
          H: f.H,
          pw,
          ph,
          fw: r1(pw),
          fh: r1(ph),
          fill,
          motif: fill === 'print' ? (x.door[face]?.motif ?? null) : null,
          fileName: fill === 'print' ? printFileName(customer, p, f) : null,
        };
      }),
    );
    return [
      {
        id: x.id,
        textileId: x.id,
        pos,
        a: x.a,
        b: x.b,
        pose: textileDoorPose(x, d.leaf.w / 1000),
        top,
        standard: top <= d.standardTop,
        leaf,
        header,
        faces,
        own: x.own.map((p) => ({ p, H: top, ...(ownPostHeld(v, p) ? { floor: true as const } : {}) })),
      },
    ];
  });
}
