// Furniture: top, pole and foot from the footprint. A counter is built of its Foga profiles (counter.ts).
import * as THREE from 'three';
import { FURNITURE_WHITE } from '../../../../catalog/defaultCatalog';
import { conflicts, counterRal } from '../../../../domain/objects';
import { current } from '../../../grunnlag';
import { CHROME, NO_COLOR, type BuildContext, type Tag } from './context';
import { applyLook } from '../look';
import { buildCounter, buildInserts, buildPodiumDecor } from './counter';
import { counterBuildIn } from '../../../../domain/textile/onCounter';
import { isPodium } from '../../../../domain/types';

export function buildObjects(c: BuildContext) {
  const { v, root, at, mat, add, sel } = c;
  // Furniture: top, pole and foot from the footprint
  const bad = conflicts(v, current().place);
  for (const o of v.objects) {
    const r = current().idx.byArtnr.get(o.product);
    const f = r?.product.footprint;
    if (!f) continue;
    const color = r.variant.color ?? NO_COLOR;
    const tag: Tag = { layer: 'objects', pick: { objectId: o.id } };
    const warn = applyLook(bad.has(o.id) ? 'conflict' : sel.objectId === o.id ? 'chosenSolid' : 'plain');
    const g = new THREE.Group();
    g.position.copy(at([o.x, o.y]));
    g.rotation.y = (-o.rot * Math.PI) / 180;
    root.add(g);
    const counter = r.product.counter;
    if (counter) {
      buildCounter(c, g, counterBuildIn(c.v, o), counterRal(o), tag, warn);
      if (isPodium(o)) buildPodiumDecor(c, g, o.sections, tag, warn);
      const inserts = c.res.inserts?.get(o.id);
      if (inserts) buildInserts(c, g, o.id, inserts, tag);
      continue;
    }
    const body = mat('objects', color, { roughness: 0.6, ...warn });
    const metal = mat('objects', CHROME, { metalness: 0.6, roughness: 0.35, ...warn });
    const top = 0.03;
    const topGeo = f.round ? new THREE.CylinderGeometry(f.w / 2, f.w / 2, top, 40) : new THREE.BoxGeometry(f.w, top, f.d);
    const topMesh = new THREE.Mesh(topGeo, body);
    topMesh.position.y = f.h - top / 2;
    add(topMesh, tag, g);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, f.h - top - 0.02, 16), color === FURNITURE_WHITE ? metal : body);
    pole.position.y = (f.h - top - 0.02) / 2 + 0.02;
    add(pole, tag, g);
    const footR = Math.min(f.w, f.d) * 0.32;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(footR, footR, 0.02, 32), metal);
    foot.position.y = 0.01;
    add(foot, tag, g);
  }
}
