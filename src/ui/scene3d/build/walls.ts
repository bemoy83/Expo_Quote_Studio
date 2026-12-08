// Walls: plate and profiles per module; openings get a header (overstykke) and a door or curtain (doors.ts).
// Byggeregel D2 (docs/byggeregler.md).
import * as THREE from 'three'
import type { Point } from '../../../domain/types'
import { RECIPES } from '../../../foga/recipes'
import { openingSection, plateWidth, wallSection, type SectionFelt, type SectionRail } from '../../../foga/section'
import { standardPost } from '../../../rules/rules'
import { plateColor, productOf, rules } from '../../env'
import { buildOpening } from './doors'
import { profile, unitProfile } from './profiles'
import { ALU, ALU_FINISH, selectGlow, type BuildContext, type Tag } from './context'

/** A wall plate's thickness, m: the same 3 mm HDF as the counter's (V5, K4). */
const PLATE_T = RECIPES.counter.plateThickness / 1000

export function buildWalls(c: BuildContext) {
  const { post, feet, at, mat, add, along, mods, sel } = c
  // Walls: plate, top and bottom profile per module. Openings get a header and a door or curtain.
  for (const m of mods) {
    const tag: Tag = m.opening ? { layer: 'openings', pick: { wallId: m.wallId, openingId: m.opening.id } } : { layer: 'walls', pick: { wallId: m.wallId } }
    const wallTag: Tag = { layer: 'walls', pick: { wallId: m.wallId } }
    const selected = sel.wallId === m.wallId && !sel.textileId && !sel.foilId
    const plate = mat('walls', plateColor(m.plate), selectGlow(selected))
    const frame = mat('walls', ALU, ALU_FINISH)
    const len = m.cc - post
    const cc = Math.round(m.cc * 1000)
    const y = (mm: number) => feet + mm / 1000
    // Every rail and plate as its section builds it, rails with their open channel toward the plate (foga/section.ts): the plate centred on its felt, as tall and wide
    // as it is cut (V5, V24)
    const rails = (rs: readonly SectionRail[], t: Tag) => {
      for (const r of rs) rail(m.a, m.b, len, r.profile, y((r.y0 + r.y1) / 2), frame, t, r.profile === RECIPES.wall.bottomRail || (r.role === 'bottom' && r.y0 === 0))
    }
    const felt = (f: SectionFelt, material: THREE.Material, t: Tag) =>
      along(m.a, m.b, plateWidth(cc) / 1000, f.plate / 1000, PLATE_T, y((f.y0 + f.y1) / 2 - f.plate / 2), material, t)
    // Lav vegg (V23) on its shorter post, the rest on the standard one, raised (V18, V20, V25) with the upper felt in its
    // own colour over the joint; the 94 joined onto the posts are with the posts (frame.ts)
    const s = wallSection(m.low ?? standardPost(rules) + (m.raise?.len ?? 0), standardPost(rules))
    const lower = s.felts.filter((f) => !f.upper)
    rails(m.opening ? s.rails.filter((r) => r.role !== 'bottom' || r.y0 > 0) : s.rails, wallTag)
    if (m.raise) for (const f of s.felts.filter((x) => x.upper)) felt(f, mat('walls', plateColor(m.raise.ral), selectGlow(selected)), wallTag)
    if (!m.opening) {
      for (const f of lower) felt(f, plate, wallTag)
      continue
    }
    // Header (overstykke): a small wall over the opening, 91 at the bottom, or 92 over a curtain for its glider (D2). Its
    // plate belongs to the door: a click on it chooses the door.
    const hs = openingSection(standardPost(rules), productOf(m.opening.product)?.opening !== 'door')
    rails(hs.rails.filter((r) => r.role === 'bottom'), wallTag)
    for (const f of hs.felts) felt(f, plate, tag)
    buildOpening(c, m, tag)
  }

  function rail(a: Point, b: Point, len: number, code: string, y: number, m: THREE.Material, tag: Tag, flip = false) {
    const mesh = new THREE.Mesh(unitProfile(profile(code), flip), m)
    mesh.scale.x = len
    mesh.position.copy(at([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], y))
    mesh.rotation.y = Math.atan2(-(b[1] - a[1]), b[0] - a[0])
    add(mesh, tag)
  }
}
