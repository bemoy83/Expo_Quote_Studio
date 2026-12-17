// How a part looks when it is chosen or in conflict, in one place: every build step asks for a look and gets the material
// parameters to mix in, so chosen walls, frames, doors, shelves and furniture glow alike.
import type * as THREE from 'three';

/** The blue of a chosen part (also the room roofs and their outline). */
export const SELECT = '#6aaecb';
/** The red of a piece that collides with something. */
export const CONFLICT = '#d24b3f';

/** `chosenSolid`: chosen furniture, a closed body that needs a stronger glow to read as chosen. */
export type Look = 'plain' | 'chosen' | 'chosenSolid' | 'conflict';

const LOOKS: Record<Look, THREE.MeshStandardMaterialParameters> = {
  plain: {},
  chosen: { emissive: SELECT, emissiveIntensity: 0.35 },
  chosenSolid: { emissive: SELECT, emissiveIntensity: 0.5 },
  conflict: { emissive: CONFLICT, emissiveIntensity: 0.6 },
};

/** The material parameters of a look, to spread into the part's own. */
export const applyLook = (look: Look): THREE.MeshStandardMaterialParameters => ({ ...LOOKS[look] });

/** The look of a part that is chosen or not. */
export const chosenLook = (on: boolean): THREE.MeshStandardMaterialParameters => applyLook(on ? 'chosen' : 'plain');
