// Walls: plate and profiles per module; openings get a header (overstykke) and a door or curtain (doors.ts).
// Byggeregel D2 (docs/byggeregler.md).
import * as THREE from 'three'
import type { Point } from '../../../domain/types'
import { RECIPES } from '../../../foga/recipes'
import { wallSection } from '../../../foga/section'
import { standardPost } from '../../../rules/rules'
import { plateColor, productOf, rules } from '../../env'
import { doorLevels } from '../../../domain/doors'
import { buildOpening } from './doors'
import { profile, unitProfile } from './profiles'
import { ALU, ALU_FINISH, selectGlow, type BuildContext, type Tag } from './context'

export function buildWalls(c: BuildContext) {
  const { H, post, feet, prof, at, mat, add, along, mods, sel } = c
  // Walls: plate, top and bottom profile per module. Openings get a header and a door or curtain.
  for (const m of mods) {
    const tag: Tag = m.opening ? { layer: 'openings', pick: { wallId: m.wallId, openingId: m.opening.id } } : { layer: 'walls', pick: { wallId: m.wallId } }
    const wallTag: Tag = { layer: 'walls', pick: { wallId: m.wallId } }
    const selected = sel.wallId === m.wallId && !sel.textileId && !sel.foilId
    const plate = mat('walls', plateColor(m.plate), selectGlow(selected))
    const frame = mat('walls', ALU, ALU_FINISH)
    const len = m.cc - post
    // Lav vegg (Bjørn 7.12.2026): its rails and plate as the section builds it, on a shorter post
    if (m.low !== undefined && !m.opening) {
      const s = wallSection(m.low, standardPost(rules))
      const y = (mm: number) => feet + mm / 1000
      for (const r of s.rails) rail(m.a, m.b, len, r.profile, y((r.y0 + r.y1) / 2), frame, wallTag, r.role === 'bottom')
      const f = s.felts[0]
      along(m.a, m.b, len + 0.016, (f.y1 - f.y0) / 1000 + 0.02, 0.003, y(f.y0) - 0.01, plate, wallTag)
      continue
    }
    rail(m.a, m.b, len, RECIPES.wall.topRail, H - prof.top / 2, frame, wallTag)
    // Raised (Byggeregler V18, V20): over the old top rail, now the middle rail, the upper felt's plate in the wall's
    // colour and its 292 top rail; the 94 joined onto the posts are with the posts (frame.ts)
    if (m.raise) {
      const s = wallSection(standardPost(rules) + m.raise.len, standardPost(rules))
      const u = s.felts.find((f) => f.upper)!
      const y = (mm: number) => feet + mm / 1000
      // Its rails over the joint: the 292, or 91 and 92 as a wall on the floor (V25)
      for (const r of s.rails.filter((x) => x.y0 >= standardPost(rules)))
        rail(m.a, m.b, len, r.profile, y((r.y0 + r.y1) / 2), frame, wallTag, r.profile === RECIPES.wall.bottomRail)
      along(m.a, m.b, len + 0.016, (u.y1 - u.y0) / 1000 + 0.02, 0.003, y(u.y0) - 0.01, mat('walls', plateColor(m.raise.ral), selectGlow(selected)), wallTag)
    }
    if (!m.opening) {
      rail(m.a, m.b, len, RECIPES.wall.bottomRail, feet + prof.bottom / 2, frame, wallTag, true)
      along(m.a, m.b, len + 0.016, H - prof.top - feet - prof.bottom + 0.02, 0.003, feet + prof.bottom - 0.01, plate, wallTag)
      continue
    }
    // Header (overstykke): a small wall over the opening, 91 at the bottom, or 92 over a curtain for its glider. Its
    // plate belongs to the door: a click on it chooses the door.
    const hb = doorLevels(rules).header
    const curtain = productOf(m.opening.product)?.opening !== 'door'
    const bottom = curtain ? RECIPES.door.curtainBottomRail : RECIPES.wall.bottomRail
    const bh = curtain ? prof.top : prof.bottom
    rail(m.a, m.b, len, bottom, hb + bh / 2, frame, wallTag, !curtain)
    along(m.a, m.b, len + 0.016, H - prof.top - hb - bh + 0.02, 0.003, hb + bh - 0.01, plate, tag)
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
