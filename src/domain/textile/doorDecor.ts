// Byggeregel X21: the textile on a textile door (Bjørn 8.12.2026: a section of its own with its own decor; 16.12.2026:
// leaf and header each their own, as on a Flex door). One face per side for the whole door (TextileDoor.a/b); the header
// keeps its own only where it differs (TextileDoor.header). The pill and the drawer change the whole door, the drawer
// also one surface chosen in its drawing.
import { leftOf } from '../geom';
import type { DoorSurface, TextileDoor, TextileFace, Variant } from '../types';
import type { DoorAt } from './door';
import { patchFace, type FacePatch } from './edit';
import type { FaceKey } from './free';

/** The face of the door's leaf or header on side `face`. */
export function doorFaceOf(d: Pick<TextileDoor, 'a' | 'b' | 'header'>, face: FaceKey, part: DoorSurface): TextileFace | undefined {
  return part === 'header' ? (d.header?.[face] ?? d[face]) : d[face];
}

/** Do leaf and header look alike on side `face`? */
const same = (x: TextileFace | undefined, y: TextileFace | undefined) =>
  (x?.fill ?? 'print') === (y?.fill ?? 'print') && (x?.motif ?? null) === (y?.motif ?? null);

/** What the whole door shows on side `face`: the face of leaf and header when alike, else 'mixed'. */
export function wholeDoorFace(d: Pick<TextileDoor, 'a' | 'b' | 'header'>, face: FaceKey): TextileFace | undefined | 'mixed' {
  const leaf = doorFaceOf(d, face, 'leaf');
  return same(leaf, doorFaceOf(d, face, 'header')) ? leaf : 'mixed';
}

/**
 * Door `id` with side `face` changed: on the whole door (`part` omitted: leaf and header alike again), or on its leaf
 * or its header alone. The header keeps its own face only where it differs from the leaf.
 */
export function updateDoorFace(v: Variant, id: string, face: FaceKey, part: DoorSurface | undefined, patch: FacePatch): Variant {
  if (!v.textileDoors?.some((d) => d.id === id)) return v;
  return {
    ...v,
    textileDoors: v.textileDoors.map((d) => {
      if (d.id !== id) return d;
      const leaf = part === 'header' ? doorFaceOf(d, face, 'leaf') : patchFace(doorFaceOf(d, face, 'leaf'), patch);
      const header = part === 'leaf' ? doorFaceOf(d, face, 'header') : patchFace(doorFaceOf(d, face, 'header'), patch);
      return withFaces(d, face, leaf, part ? header : leaf);
    }),
  };
}

/** Door d with leaf and header faces on side `face`; the header's stored only where it differs. */
function withFaces(d: TextileDoor, face: FaceKey, leaf: TextileFace | undefined, header: TextileFace | undefined): TextileDoor {
  const { header: h0, [face]: _f, ...rest } = d;
  const out: TextileDoor = { ...rest, ...(leaf ? { [face]: leaf } : {}) };
  const own = { ...h0 };
  if (same(leaf, header)) delete own[face];
  else own[face] = header ?? {};
  if (Object.keys(own).length) out.header = own;
  return out;
}

/** The side of door d a point q is on, as a click in the plan: A left of from → to. */
export function doorFaceAt(d: Pick<DoorAt, 'a' | 'dir'>, q: { x: number; y: number }): FaceKey {
  const [nx, ny] = leftOf(d.dir);
  return (q.x - d.a[0]) * nx + (q.y - d.a[1]) * ny >= 0 ? 'a' : 'b';
}
