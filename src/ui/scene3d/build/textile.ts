// Textile walls: InFrame in front of a wall face, and free-standing frames on foot plates, each built from its run as
// the calc cuts it (one frame, X1). The frames are real 43TX (mitred in the corners, build/profiles.ts) with the textile
// on the face out from the wall, or both faces on foot plates; runs that meet share a 92LTX on its end caps (X7).
import * as THREE from 'three';
import { alongRun, type FreeFrame } from '../../../calc/textile/free';
import { fabricsOf } from '../../../calc/textile/across';
import { cornerEnds, runDirection, runLength } from '../../../domain/textile/free';
import type { Point, TextileFill } from '../../../domain/types';
import { wallDirection } from '../../../domain/grid';
import { current } from '../../grunnlag';
import { findMotif } from '../../motifs';
import { printMaterial } from './motifs';
import { noteMaterial } from './note';
import { WIRE } from './frame';
import { textileNote } from '../../textileNote';
import { ALU, ALU_FINISH, PLATE, type BuildContext, type Tag } from './context';
import { chosenLook } from '../look';
import { counterLift } from './counter';
import { OUTLINES } from '../../../foga/profiles';
import { CAP_92LTX, CAP_THICKNESS, mitredProfile, shared, unitProfile } from './profiles';
import { nodePoint } from '../../../foga/nodes';
import { RECIPES } from '../../../foga/recipes';

/** The textile corner post, and its node point (where the two runs' centre lines meet), from the profile library. */
const CORNER_POST = RECIPES.textileFrame.feet.cornerPost;
const corner = nodePoint(CORNER_POST);
import { builtEnds, mountedOn, outFace, wallTextiles } from '../../../domain/textile/mounts';
import type { PerEnd } from '../../../domain/ends';

export function buildTextile(c: BuildContext) {
  const { v, res, opts, at, mat, add, along, sel } = c;
  const depth = current().rules.textile.depth;
  // Textile walls (InFrame): a 43TX frame with textile over both faces, standing in front of its wall face. The motif is
  // printed on the front.
  for (const p of res.production.pieces) {
    const t = v.textiles.find((x) => x.id === p.textileId);
    const on = mountedOn(v, p.textileId);
    if (!t || !on) continue;
    // Where it stands: its run, against the posts' face (20–60 mm out from the wall line, X2), moved in an inner corner
    // where two frames would clash (X10)
    const [dx, dy] = wallDirection(on.wall);
    const shift = (p.shift ?? 0) / 1000;
    // At a 194 the frame ends against its face (X23), in from the drawn run
    const [rx, ry] = runDirection(t);
    const cut = { from: (p.trim?.from ?? 0) / 1000, to: (p.trim?.to ?? 0) / 1000 };
    const moved = (q: Point, by = 0): Point => [q[0] + dx * shift + rx * by, q[1] + dy * shift + ry * by];
    const L = runLength(t) - cut.from - cut.to;
    // The frame as the calc builds it (its height can be over the wall top, X14), never worked out again here
    const h = p.H / 1000;
    const bottom = p.top / 1000 - h;
    const glow = chosenLook(sel.textileId === t.id);
    const alu = mat('textile', ALU, { ...ALU_FINISH, ...glow });
    const m = p.fill === 'print' ? findMotif(opts.motifs, p.motif ?? undefined) : undefined;
    const W = p.W / 1000;
    const print = m ? printMaterial(m, W / h, opts.onLoad, glow) : p.fill === 'white' ? white(glow) : bare(p.fill, W, h, glow);
    const g = frame(moved(t.from, cut.from), moved(t.to, -cut.to), 0);
    const tag: Tag = { layer: 'textile', pick: { wallId: on.wall.id, textileId: t.id } };
    // Rails run between the uprights at free ends, or stop at a 92LTX's leg (X7)
    const railFrom = -L / 2 + p.railStart / 1000;
    const railTo = railFrom + p.railCuts.reduce((a, x) => a + x, 0) / 1000;
    profiles(g, L, h, bottom, { from: !p.corners.from, to: !p.corners.to }, railFrom, railTo, alu, tag);
    // One textile, on the face out from the wall
    textile(g, -L / 2 + p.faceStart / 1000, W, h, bottom, print, outFace(t, on.wall, on.side) === 'a' ? 1 : -1, tag);
    // Upright braces (90) where the calc puts them, as on foot plates: by a splice and at most 2 m apart
    for (const at of p.braceAt) brace(g, -L / 2 + at / 1000, h, bottom, alu, tag);
    // Byggeregel X19: foot plates under the part past the wall's end, where the calc puts them
    if (p.foot) {
      const half = p.foot.along / 2000;
      for (const a of p.feetAt ?? []) {
        const [x, y] = moved([t.from[0] + (rx * a) / 1000, t.from[1] + (ry * a) / 1000], cut.from);
        along([x - rx * half, y - ry * half], [x + rx * half, y + ry * half], 2 * half, PLATE, p.foot.across / 1000, 0, mat('textile', ALU, ALU_FINISH), {
          layer: 'textile',
        });
      }
    }
  }

  // Frittstående tekstilvegger: a frame with textile on both faces (face A toward side 1), on foot plates; or a frame on
  // a counter (Byggeregel K24) with its one outward face, from the floor, or 7 mm up where the counter stands on inserts
  for (const f of res.production.free) {
    const t = v.textiles.find((x) => x.id === f.textileId);
    if (!t) continue;
    const glow = chosenLook(sel.textileId === t.id);
    const alu = mat('textile', ALU, { ...ALU_FINISH, ...glow });
    const L = f.length / 1000;
    const h = f.H / 1000;
    const face = (x: (typeof f.faces)[number]) => {
      const m = x.fill === 'print' ? findMotif(opts.motifs, x.motif ?? undefined) : undefined;
      // A fabric whole across a T (X23) is printed over its own width
      if (m) return printMaterial(m, (x.whole ? x.W / 1000 : L) / h, opts.onLoad, glow);
      return x.fill === 'white' ? white(glow) : bare(x.fill, x.W / 1000, h, glow);
    };
    const foot = frameBottom(res, f);
    const tag: Tag = { layer: 'textile', pick: { textileId: t.id } };
    const g = frame(alongRun(t, 0, f), alongRun(t, f.length, f), 0);
    // Rails run between the uprights at free ends, or stop at a corner post's leg
    const railFrom = -L / 2 + f.railStart / 1000;
    const railTo = railFrom + f.railCuts.reduce((a, x) => a + x, 0) / 1000;
    profiles(g, L, h, foot, { from: !f.corners.from, to: !f.corners.to }, railFrom, railTo, alu, tag);
    fabricsOf(f).forEach((x) => textile(g, -L / 2 + x.start / 1000, x.W / 1000, h, foot, face(x), x.face === 'a' ? 1 : -1, tag));
    for (const at of f.braces) brace(g, -L / 2 + at / 1000, h, foot, alu, tag);
    for (const at of f.supports) {
      const [x, y] = alongRun(t, at, f);
      const [dx, dy] = runDirection(t);
      const half = f.foot.along / 2000;
      along([x - dx * half, y - dy * half], [x + dx * half, y + dy * half], 2 * half, foot, f.foot.across / 1000, 0, mat('textile', ALU, ALU_FINISH), {
        layer: 'textile',
      });
    }
  }

  // Byggeregel X21: a door in a textile wall, leaf and header in 43TX between the runs that are its jambs, standing as
  // they do on the foot plates' thickness; the textile on each as the wall's faces have it (none inside a lager, X20)
  for (const d of res.production.doors) {
    // Picked as the door, on the side clicked (its pill and drawer, as in the plan)
    const glow = chosenLook(sel.textileDoorId === d.id);
    const alu = mat('textile', ALU, { ...ALU_FINISH, ...glow });
    const tag: Tag = { layer: 'textile', pick: { textileDoorId: d.id } };
    const [ox, oy] = [d.b[0] - d.a[0], d.b[1] - d.a[1]];
    const L0 = Math.hypot(ox, oy) || 1;
    // Byggeregel X23: its own 194 stands on a foot plate 750 (80 along the door line, 500 across); the post is drawn
    // with the other 194s
    for (const o of d.own) {
      const [x, y] = o.p;
      along([x - (ox / L0) * 0.04, y - (oy / L0) * 0.04], [x + (ox / L0) * 0.04, y + (oy / L0) * 0.04], 0.08, PLATE, 0.5, 0, mat('textile', ALU, ALU_FINISH), {
        layer: 'textile',
      });
    }
    const [ux, uy] = [ox / L0, oy / L0];
    const part = (f: typeof d.leaf, inset: number, which: 'leaf' | 'header') => {
      const g = frame([d.a[0] + ux * inset, d.a[1] + uy * inset], [d.b[0] - ux * inset, d.b[1] - uy * inset], 0);
      const L = f.W / 1000;
      const h = f.H / 1000;
      const y0 = PLATE + f.bottom / 1000;
      profiles(g, L, h, y0, { from: true, to: true }, -L / 2, L / 2, alu, tag);
      for (const x of d.faces.filter((x) => x.part === which)) {
        const m = x.fill === 'print' ? findMotif(opts.motifs, x.motif ?? undefined) : undefined;
        const look = m ? printMaterial(m, L / h, opts.onLoad, glow) : x.fill === 'white' ? white(glow) : bare(x.fill, L, h, glow);
        // Each face on its side of the opening: the local +z is left of a → b
        textile(g, -L / 2, L, h, y0, look, x.side, { layer: 'textile', pick: { textileDoorId: d.id, face: x.face } });
      }
    };
    part(d.leaf, (L0 * 1000 - d.leaf.W) / 2000, 'leaf');
    part(d.header, 0, 'header');
  }

  // Byggeregel X14, X18: a tall frame, on a wall or on foot plates, hangs in a V of wire from its top rail, and one at
  // each 92LTX corner between such frames, as a raised wall (S9; the ceiling's height is not known: drawn 1.5 m up, 1 m
  // out each side), where the calc hangs them
  for (const x of res.production.textileWires) {
    const top = x.top / 1000;
    const [nx, ny] = [-x.dir[1], x.dir[0]];
    const pts = [at([x.at[0] - nx, x.at[1] - ny], top + 1.5), at(x.at, top), at([x.at[0] + nx, x.at[1] + ny], top + 1.5)];
    add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: WIRE })), {
      layer: 'textile',
      pick: { textileId: x.textileId },
    });
  }

  cornerPosts(c);

  // Byggeregel X23: a 194 where textile walls meet without a 92LTX, its own profile (STL 8.12.2026), as tall as the textile, flush with the
  // frames: they stand on their foot plates' thickness, so it stands as high (Bjørn 6.12.2026); between frames on walls
  // on the floor, as they do
  for (const x of res.production.textilePosts) {
    const mesh = new THREE.Mesh(unitProfile('194'), mat('textile', ALU, ALU_FINISH));
    mesh.scale.x = x.H / 1000;
    mesh.rotation.z = Math.PI / 2;
    mesh.position.copy(at(x.p, (x.floor ? 0 : PLATE) + x.H / 2000));
    add(mesh, { layer: 'textile' });
  }

  function white(glow: THREE.MeshStandardMaterialParameters) {
    return mat('textile', '#ffffff', { roughness: 1, ...glow });
  }
  /** A print not chosen yet, or the customer's own textile: the frame stands bare (Bjørn 6.11.2026; a tinted sheet
   *  looks like clear plexi, which the system can hold too), with only the note on a see-through face `w` × `h` m
   *  (Bjørn 8.11.2026: no solid fill, it must not look like a motif is chosen). The face is there to click. */
  function bare(fill: TextileFill, w: number, h: number, glow: THREE.MeshStandardMaterialParameters) {
    const note = textileNote(fill, false);
    return note ? noteMaterial(note, w, h, glow) : mat('textile', '#ffffff', { visible: false, ...glow });
  }

  /** A group along a → b, centred on it, `off` along the left normal: local x along the run, +z toward face A. */
  function frame(a: Point, b: Point, off: number) {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const L = Math.hypot(dx, dz) || 1;
    const g = new THREE.Group();
    g.position.copy(at([(a[0] + b[0]) / 2 + (-dz / L) * off, (a[1] + b[1]) / 2 + (dx / L) * off]));
    g.rotation.y = Math.atan2(-dz, dx);
    c.root.add(g);
    return g;
  }

  /** 43TX: top and bottom rail from x0 to x1, and an upright at each end that has one (mitred into the rails). */
  function profiles(g: THREE.Group, L: number, h: number, y0: number, up: PerEnd<boolean>, x0: number, x1: number, m: THREE.Material, tag: Tag) {
    const piece = (len: number, mitre: PerEnd<boolean>, x: number, y: number, rz: number, rx = 0) => {
      const mesh = new THREE.Mesh(mitredProfile(RECIPES.textileFrame.profile, len, mitre), m);
      mesh.position.set(x, y, 0);
      mesh.rotation.set(rx, 0, rz);
      add(mesh, tag, g);
    };
    const d = depth / 2;
    piece(x1 - x0, up, (x0 + x1) / 2, y0 + d, 0);
    piece(x1 - x0, up, (x0 + x1) / 2, y0 + h - d, 0, Math.PI);
    // Outer edge (local −y) turned outward: at the from end toward −x, at the to end toward +x
    if (up.from) piece(h, { from: true, to: true }, -L / 2 + d, y0 + h / 2, -Math.PI / 2);
    if (up.to) piece(h, { from: true, to: true }, L / 2 - d, y0 + h / 2, Math.PI / 2);
  }

  /** Upright brace (90) at x inside the frame, between the rails, in the middle of the frame depth. */
  function brace(g: THREE.Group, x: number, h: number, y0: number, m: THREE.Material, tag: Tag) {
    const mesh = new THREE.Mesh(unitProfile('90'), m);
    mesh.scale.x = h - 2 * depth;
    mesh.rotation.z = Math.PI / 2;
    mesh.position.set(x, y0 + h / 2, 0);
    add(mesh, tag, g);
  }

  /** Textile over one face (side 1: face A, +z), `w` long from x, just outside the frame. */
  function textile(g: THREE.Group, x: number, w: number, h: number, y0: number, m: THREE.Material, side: 1 | -1, tag: Tag) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    mesh.position.set(x + w / 2, y0 + h / 2, side * (depth / 2 + 0.0005));
    if (side === -1) mesh.rotation.y = Math.PI;
    add(mesh, tag, g);
    // A bare face casts no shadow
    if (!m.visible || m.transparent) mesh.castShadow = false;
  }
}

/** 92LTX where two runs meet, on walls or on foot plates (X7), on an end cap with one on top (the post is cut 14 mm
 *  shorter), as tall as the frames it joins. */
function cornerPosts(c: BuildContext) {
  const { v, res, at, mat, add, root } = c;
  const corners = cornerEnds(v);
  const done = new Set<string>();
  // How each run's frame stands: its height and how far up it starts
  const stands = new Map<string, { h: number; y0: number; pick: Tag['pick'] }>();
  for (const p of res.production.pieces) {
    const view = wallTextiles(v).find((x) => x.id === p.textileId);
    if (view) stands.set(p.textileId, { h: p.H / 1000, y0: (p.top - p.H) / 1000, pick: { wallId: view.wallId, textileId: view.id } });
  }
  for (const f of res.production.free) stands.set(f.textileId, { h: f.H / 1000, y0: frameBottom(res, f), pick: { textileId: f.textileId } });
  // Where the runs are built, as the calc reads them (a door built back from a wall moves a run and its corner, X23):
  // never where they were drawn (Bjørn 16.12.2026: the plan had the corner, 3D two of them)
  const built = builtEnds(v);
  for (const drawn of v.textiles) {
    const t = { ...drawn, ...built.get(drawn.id) };
    const ends = corners.get(t.id);
    const st = stands.get(t.id);
    if (!ends || !st) continue;
    const [dx, dy] = runDirection(t);
    const at0: [Point, Point, Point | undefined][] = [
      [t.from, [dx, dy], ends.from],
      [t.to, [-dx, -dy], ends.to],
    ];
    for (const [p, a0, b0] of at0) {
      const key = `${p[0]},${p[1]}`;
      if (!b0 || done.has(key)) continue;
      done.add(key);
      // The legs run along +x and −y of the outline; turn it so they follow the two runs, never mirrored
      const [a, b] = a0[0] * b0[1] - a0[1] * b0[0] < 0 ? [a0, b0] : [b0, a0];
      const chosen = c.sel.textileId === t.id;
      const m = mat('textile', ALU, { ...ALU_FINISH, ...chosenLook(chosen) });
      const upright = (part: 'post' | 'cap', y: number, len: number) => {
        const mesh = new THREE.Mesh(cornerGeometry(part, a, b), m);
        mesh.scale.y = len;
        mesh.position.copy(at(p, y));
        add(mesh, { layer: 'textile', pick: st.pick }, root);
      };
      // Cap on the floor, the post on it, and a cap on top
      upright('cap', st.y0, CAP_THICKNESS);
      upright('post', st.y0 + CAP_THICKNESS, st.h - 2 * CAP_THICKNESS);
      upright('cap', st.y0 + st.h - CAP_THICKNESS, CAP_THICKNESS);
    }
  }
}

/** 1 m of 92LTX (or its end cap) standing up from y = 0, turned so its legs run along the plan directions a and b.
 *  Shared for the session: a corner only turns a few ways, so the outline is triangulated once per way. */
function cornerGeometry(part: 'post' | 'cap', a: readonly number[], b: readonly number[]) {
  return shared(`92LTX-${part}-${a.map((x) => x.toFixed(3))}-${b.map((x) => x.toFixed(3))}`, () => {
    const plan = (q: readonly number[]): THREE.Vector2 => {
      const ox = (q[0] - corner[0]) / 1000;
      const oy = (q[1] - corner[1]) / 1000;
      // Shape (x, y) → world (x, −z) after turning it upright, and plan y is world z
      return new THREE.Vector2(a[0] * ox - b[0] * oy, -(a[1] * ox - b[1] * oy));
    };
    let pts = (part === 'cap' ? CAP_92LTX : OUTLINES[CORNER_POST]).map(plan);
    if (THREE.ShapeUtils.isClockWise(pts)) pts = pts.reverse();
    return new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 1, bevelEnabled: false }).rotateX(-Math.PI / 2);
  });
}

/** How far up a frame of the calc's free frames starts, m: on its foot plates, or on a counter from the floor, lifted by
 *  the inserts where the counter stands on them (Byggeregel K24, K23: it follows the counter). */
function frameBottom(res: BuildContext['res'], f: FreeFrame): number {
  if (f.mount !== 'disk') return PLATE;
  return f.counter ? counterLift(res, f.counter) : 0;
}
