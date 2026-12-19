// Rooms: a see-through roof on top of the room's walls, the handle that moves the room.
import * as THREE from 'three';
import { insetOutline, outlineSides } from '../../../../domain/outline';
import type { BuildContext } from './context';
import { SELECT } from '../look';
import { rooms } from '../../../../domain/areas';

export function buildRooms(c: BuildContext) {
  const { v, res, W, D, H, root, at, add, sel } = c;
  // Rooms: a see-through roof at wall height to grab and move the room. There is no roof product; this is only a
  // handle, for any room (R1), Flex or textile walls round it. Its grips resize it.
  for (const { room: r, area } of rooms(v)) {
    // On top of its walls as built: the highest side when one is raised (V18)
    const top = res.built.roomTop.get(r.id) ?? H;
    const selected = sel.roomId === r.id;
    // Shape (x, y) lies flat after turning about x: local (x, y) → world (x, −y), so y is mirrored here
    const shape = new THREE.Shape(insetOutline(area.outline, 0.04).map(([x, y]) => new THREE.Vector2(x - W / 2, D / 2 - y)));
    const roof = new THREE.Mesh(
      new THREE.ShapeGeometry(shape),
      new THREE.MeshBasicMaterial({ color: SELECT, transparent: true, opacity: selected ? 0.22 : 0.08, depthWrite: false, side: THREE.DoubleSide }),
    );
    roof.rotation.x = -Math.PI / 2;
    roof.position.y = top + 0.012;
    add(roof, { layer: 'walls', pick: { roomId: r.id } });
    roof.castShadow = false;
    roof.receiveShadow = false;
    const edge: number[] = [];
    for (const [a, b] of outlineSides(area.outline)) {
      edge.push(...at(a, top + 0.014).toArray(), ...at(b, top + 0.014).toArray());
    }
    const outline = new THREE.LineSegments(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(edge, 3)),
      new THREE.LineDashedMaterial({ color: SELECT, dashSize: 0.12, gapSize: 0.08, transparent: true, opacity: selected ? 0.9 : 0.5 }),
    );
    outline.computeLineDistances();
    outline.userData = { label: true };
    root.add(outline);
  }
}
