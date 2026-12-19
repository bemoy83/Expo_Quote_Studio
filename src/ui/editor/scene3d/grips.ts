// The grips of what is chosen, in the 3D view (Bjørn 15.11.2026: grips in 3D too): the same grips as in the plan
// (plan/grips.ts), drawn on top of the scene at the height of what they move, the same size on screen whatever the
// distance. A press near one drags it on a level plane at its height; what a drag stores is what the plan's grip stores
// (dragGrip), shown live and kept or undone on release. Over them the height grip of what is chosen (plan/heightGrips.ts,
// Bjørn 29.11.2026), on the middle of its top, dragged up and down on an upright plane; while it is dragged the height
// stands beside it.
import { openingsOf } from '../../../domain/doorList';
import { headerBottom, RECIPES } from '../../../foga/recipes';
import * as THREE from 'three';
import { objectFootprint } from '../../../domain/objects';
import type { Variant } from '../../../domain/types';
import { outerHeight } from '../../../domain/podiums';
import type { Built } from '../../../calc/built';
import type { Part } from '../../../domain/joints';
import { wallHeight } from '../../../rules/rules';
import { current } from '../../grunnlag';
import { gripsOf, gripWith, type GripOn, type PlanGrip } from '../plan/grips';
import { heightGripsOf, sameHeightOn, type HeightOn } from '../plan/heightGrips';
import type { Point } from '../../../domain/types';
import type { PlanSelection } from '../plan/selection';
import { isPodium } from '../../../domain/types';

/** A grip as the 3D view shows it: the plan's grip, or a height grip, and the height it stands at, m. */
export type SceneGrip = (PlanGrip & { y: number }) | { kind: 'height'; height: HeightOn; at: Point; y: number };

/** How near a grip a press takes hold of it, screen px (as the plan, pointer/hits.ts). */
export const GRIP_HIT_PX = 16;
/** A grip's size on screen, px. */
const GRIP_PX = 14;

/** The grips of what is chosen, as Velg shows them (no move grip: the whole thing is one), each at its height on what
 *  is built (`built`, from the calc). */
export function sceneGrips(v: Variant, built: Built, selection: PlanSelection): SceneGrip[] {
  const plan: SceneGrip[] = gripsOf(v, selection)
    // In 3D a door keeps its grip: it is not dragged there (it moves the wall)
    .filter((g) => gripWith(g.on, 'select', null) || g.on.type === 'door')
    .map((g) => ({ ...g, y: gripHeight(v, built, g.on) }));
  return [...plan, ...heightGripsOf(v, selection).map((h): SceneGrip => ({ kind: 'height', height: h.on, at: h.at, y: h.top }))];
}

/** On top of what the grip moves, as built: a room or a wall at the top of its walls (raised too), a textile frame on
 *  its top (over the wall's when tall, X14), a takdrager on its top, a counter on its top, furniture on its own. */
function gripHeight(v: Variant, built: Built, on: GripOn): number {
  const H = wallHeight();
  const part = (p: Part) => (p.kind === 'wall' ? built.wallTop : built.textileTop).get(p.id) ?? H;
  switch (on.type) {
    case 'room':
      return built.roomTop.get(on.id) ?? H;
    case 'door': {
      // A textile door's at the top of its opening, under the header: its height grip stands on the door's top, and
      // at the standard height (2540) the two would be one spot and the press would move the door (Bjørn 16.12.2026)
      if (on.door === 'textile') return headerBottom(RECIPES.textileDoor) / 1000;
      const o = openingsOf(v).find((x) => x.id === on.id);
      return (o && built.wallTop.get(o.wallId)) ?? H;
    }
    case 'turnDoor':
      return H;
    case 'corner':
      return Math.max(part(on.h), part(on.v));
    case 'turn':
      return part(on.part);
    case 'end':
      // A drawn takdrager on its top, lifted or not (T13)
      if (on.what === 'beam') return Math.max(H, ...built.beams.filter((b) => b.drawn === on.id).map((b) => b.top));
      return part({ kind: on.what === 'wall' ? 'wall' : 'textile', id: on.id });
    case 'move':
      if (on.what === 'room') return built.roomTop.get(on.id) ?? H;
      if (on.what === 'beam') return Math.max(H, ...built.beams.filter((b) => b.drawn === on.id).map((b) => b.top));
      if (on.what !== 'object') return part({ kind: on.what, id: on.id });
      return objectTop(v, on.id);
    case 'podium':
    case 'rotate':
      return objectTop(v, on.id);
  }
}

/** A counter on its top, furniture on its own, m. */
function objectTop(v: Variant, id: string): number {
  const o = v.objects.find((x) => x.id === id);
  if (!o) return 0;
  if (isPodium(o)) return outerHeight(Math.max(...o.sections.map((s) => s.h))) / 1000;
  return objectFootprint(current().place, o)?.h ?? 0;
}

/** Model point at height y → world. */
export const gripWorld = (v: Variant, g: SceneGrip) => new THREE.Vector3(g.at[0] - v.stand.width / 2, g.y, g.at[1] - v.stand.depth / 2);
const world = gripWorld;

/** The grip nearest the pointer on screen within GRIP_HIT_PX, if any. */
export function gripAtScreen(v: Variant, grips: SceneGrip[], camera: THREE.Camera, el: HTMLElement, e: { clientX: number; clientY: number }): SceneGrip | null {
  const r = el.getBoundingClientRect();
  let best: SceneGrip | null = null;
  let d0 = GRIP_HIT_PX;
  for (const g of grips) {
    const p = world(v, g).project(camera);
    if (p.z > 1) continue;
    const d = Math.hypot(r.left + ((p.x + 1) / 2) * r.width - e.clientX, r.top + ((1 - p.y) / 2) * r.height - e.clientY);
    if (d < d0) [best, d0] = [g, d];
  }
  return best;
}

/** The grips drawn as round (side, end), square (corner) or arrowed (turn, height) markers on top of everything; `hot`
 *  filled with ink. `label`: said beside the height grip it is `on` (its height while it is dragged). */
export function gripSprites(
  v: Variant,
  grips: SceneGrip[],
  camera: THREE.PerspectiveCamera,
  heightPx: number,
  hot: SceneGrip | null,
  label?: { on: HeightOn; text: string },
): THREE.Group {
  const g = new THREE.Group();
  // With sizeAttenuation off a sprite's scale is in view units per unit of distance: this many px on screen
  const scale = (GRIP_PX * 2 * Math.tan((camera.fov * Math.PI) / 360)) / Math.max(1, heightPx);
  for (const x of grips) {
    const on = !!hot && sameAt(hot, x);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture(x.kind, on), depthTest: false, sizeAttenuation: false, transparent: true }));
    s.position.copy(world(v, x));
    s.scale.setScalar(scale * (on ? 1.25 : 1) * (x.kind === 'rotate' ? 1.35 : 1));
    s.renderOrder = 20;
    g.add(s);
    if (x.kind === 'height' && label && sameHeightOn(x.height, label.on)) g.add(labelSprite(label.text, world(v, x), scale));
  }
  return g;
}

/** `text` in a pill beside a grip at `at`, `scale` as the grips (GRIP_PX high). */
function labelSprite(text: string, at: THREE.Vector3, scale: number): THREE.Sprite {
  const { t, aspect } = labelTexture(text);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, sizeAttenuation: false, transparent: true }));
  s.position.copy(at);
  // Anchored on its left middle, a grip's width to the right of the grip
  s.center.set(-0.15, 0.5);
  s.scale.set(scale * 1.4 * aspect, scale * 1.4, 1);
  s.renderOrder = 21;
  return s;
}

const labels = new Map<string, { t: THREE.Texture; aspect: number }>();

/** A pill with `text`, in the app's ink on its surface, drawn once per text. */
function labelTexture(text: string): { t: THREE.Texture; aspect: number } {
  const css = (name: string, or: string) => {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v ? `rgb(${v})` : or;
  };
  const [INK, SURFACE] = [css('--ink', '#1c1c1e'), css('--surface', '#ffffff')];
  const key = `${text}:${INK}:${SURFACE}`;
  const have = labels.get(key);
  if (have) return have;
  const h = 64;
  const c = document.createElement('canvas');
  const x = c.getContext('2d')!;
  const font = '500 34px system-ui, sans-serif';
  x.font = font;
  c.width = Math.ceil(x.measureText(text).width) + 40;
  c.height = h;
  x.font = font;
  x.fillStyle = INK;
  x.beginPath();
  x.roundRect(4, 6, c.width - 8, h - 12, (h - 12) / 2);
  x.fill();
  x.fillStyle = SURFACE;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(text, c.width / 2, h / 2 + 1);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const out = { t, aspect: c.width / h };
  labels.set(key, out);
  return out;
}

const sameAt = (a: SceneGrip, b: SceneGrip) => a.at[0] === b.at[0] && a.at[1] === b.at[1] && a.y === b.y;

const textures = new Map<string, THREE.Texture>();

/** One small picture per kind and state, drawn once. */
function texture(kind: SceneGrip['kind'], hot: boolean): THREE.Texture {
  // The app's own ink and surface (light or dark mode), as the plan's grips
  const css = (name: string, or: string) => {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v ? `rgb(${v})` : or;
  };
  const [INK, SURFACE] = [css('--ink', '#1c1c1e'), css('--surface', '#ffffff')];
  const key = `${kind}:${hot}:${INK}:${SURFACE}`;
  const have = textures.get(key);
  if (have) return have;
  const n = 64;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const x = c.getContext('2d')!;
  x.shadowColor = 'rgba(0,0,0,0.35)';
  x.shadowBlur = 6;
  x.fillStyle = hot ? INK : SURFACE;
  x.beginPath();
  if (kind === 'corner') x.roundRect(10, 10, n - 20, n - 20, 8);
  else x.arc(n / 2, n / 2, n / 2 - 10, 0, Math.PI * 2);
  x.fill();
  if (kind === 'height') {
    // Up and down
    x.shadowBlur = 0;
    x.strokeStyle = hot ? SURFACE : INK;
    x.lineWidth = 5;
    x.lineCap = 'round';
    x.lineJoin = 'round';
    x.beginPath();
    x.moveTo(n / 2, 20);
    x.lineTo(n / 2, n - 20);
    x.moveTo(n / 2 - 8, 28);
    x.lineTo(n / 2, 20);
    x.lineTo(n / 2 + 8, 28);
    x.moveTo(n / 2 - 8, n - 28);
    x.lineTo(n / 2, n - 20);
    x.lineTo(n / 2 + 8, n - 28);
    x.stroke();
  }
  if (kind === 'rotate') {
    x.shadowBlur = 0;
    x.strokeStyle = hot ? SURFACE : INK;
    x.lineWidth = 5;
    x.lineCap = 'round';
    x.beginPath();
    x.arc(n / 2, n / 2, 12, -Math.PI / 2, Math.PI * 1.0, true);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  textures.set(key, t);
  return t;
}

/** Takes the grips' group out of the scene. */
export function dropGrips(scene: THREE.Scene, g: THREE.Group | null) {
  if (!g) return;
  scene.remove(g);
  // The textures are shared and kept; only the materials go
  g.traverse((o) => {
    if (o instanceof THREE.Sprite) o.material.dispose();
  });
}
