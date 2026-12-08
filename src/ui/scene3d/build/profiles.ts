// Foga profiles in 3D: each outline from the profile library (foga/profiles.ts) extruded once to 1 m and shared; a part
// scales it.
import * as THREE from 'three'
import { OUTLINES, type ProfileName } from '../../../foga/profiles'


/** A recipe's profile code (recipes.ts) as one we can draw; a code without an outline here is a bug. */
export function profile(code: string): ProfileName {
  if (!(code in OUTLINES)) throw new Error(`No 3D outline for profile ${code}`)
  return code as ProfileName
}

const cache = new Map<string, THREE.BufferGeometry>()
/** A geometry made once and kept for the whole session: the Foga profiles, the adjustable foot, the corner posts.
 *  Marked so dispose() in build.ts leaves it alone. */
export function shared(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = cache.get(key)
  if (!g) {
    g = make()
    g.name ||= key
    g.userData.shared = true
    cache.set(key, g)
  }
  return g
}

/** 1 m of profile along local x, centred; profile x → across (z), profile y → up. flipY turns the channel side over. */
export function unitProfile(name: ProfileName, flipY = false): THREE.BufferGeometry {
  return shared(flipY ? `foga-${name}-flip` : `foga-${name}`, () => {
    const pts = OUTLINES[name] as readonly (readonly number[])[]
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1])
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2
    let v = pts.map(([x, y]) => new THREE.Vector2((x - cx) / 1000, (flipY ? cy - y : y - cy) / 1000))
    if (flipY) v = v.reverse()
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(v), { depth: 1, bevelEnabled: false })
    g.translate(0, 0, -0.5)
    g.rotateY(Math.PI / 2)
    return g
  })
}

/**
 * A profile (by recipe code) turned so its outline's x runs along `u` and its y along `v`, its length along `e`: scale x
 * to its length and place its middle. Used where a part does not lie along a wall (the counter, Byggeregler K2, K3). unitProfile has the
 * length on local x, the outline's y on local y and its x on local −z; a mirrored turn takes the flipped outline.
 */
export function turnedProfile(code: string, e: THREE.Vector3, u: THREE.Vector3, v: THREE.Vector3) {
  const m = new THREE.Matrix4().makeBasis(e, v, u.clone().negate())
  const flip = m.determinant() < 0
  if (flip) m.makeBasis(e, v.clone().negate(), u.clone().negate())
  return { geo: unitProfile(profile(code), flip), q: new THREE.Quaternion().setFromRotationMatrix(m) }
}

/**
 * `len` m of a frame profile, its outer edge (profile y = 0) toward local −y. A mitred end is cut at 45°: the outer
 * edge keeps the full length, the inner edge is a profile depth shorter, so two pieces meet in a frame corner. A
 * square end butts against something (a 92LTX leg). Its own geometry: free it with the build.
 */
export function mitredProfile(name: ProfileName, len: number, mitre: { from: boolean; to: boolean }): THREE.BufferGeometry {
  const g = unitProfile(name).clone()
  g.userData = {}
  const pos = g.attributes.position
  g.computeBoundingBox()
  const outer = g.boundingBox!.min.y
  for (let i = 0; i < pos.count; i++) {
    const end = pos.getX(i) > 0 ? 'to' : 'from'
    const d = pos.getY(i) - outer
    pos.setX(i, (end === 'to' ? 1 : -1) * (len / 2 - (mitre[end] ? d : 0)))
  }
  g.computeVertexNormals()
  g.computeBoundingBox()
  g.computeBoundingSphere()
  return g
}

/** End cap 876 900 92 under (and, turned over, on top of) a 92LTX, in the same coordinates as OUTLINES['92LTX'], mm:
 *  one 7 mm plate over the post's footprint (Bjørn 6.11.2026: the layers in the STL are only how it was drawn). */
export const CAP_92LTX = [[0, 0], [39.8, 0], [39.8, 11.5], [40.2, 13.7], [41.4, 15.5], [43.2, 16.7], [45.4, 17], [56.9, 17], [56.9, 56.9], [9.5, 56.9], [0, 47.4]] as const
export const CAP_THICKNESS = 0.007
/** The corner point (where the two runs' centre lines meet) in OUTLINES['92LTX'] coordinates, mm. From the corner
 *  example: the legs run toward +x and −y, the outer corner is toward −x, +y. */
export const CORNER_92LTX: readonly [number, number] = [19.9, 36.9]
