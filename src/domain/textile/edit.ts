// Byggeregel X1, X18: the edits of a textile wall, one set whatever it stands on. A textile wall is one run with faces A
// and B (X1); what differs on a wall is only checked there (the span it may take, X2, X4), on foot plates only there
// (the volume of the feet, F2). Callers do not ask how it is mounted. Pure.
import type { Rules } from '../../rules/rules';
import type { FreeTextile, TextileFace, Variant } from '../types';
import { resizeFreeTextile, runLength, runNormal, type FaceKey } from './free';
import { fullTextileHeight, updateTextile } from './inFrame';
import { mountedOn, onCounterOf, outFace, wallTextiles } from './mounts';
import { doorAtPoint } from './door';
import { r3 } from '../geom';
import type { End } from '../ends';
import type { TextileId } from '../ids';

const EPS = 1e-6;

/** Take textile wall `id` away. At a 194 it ended on (Byggeregel X23), two runs left in line are one run again, and a run
 *  left alone there has no post. */
export function removeTextile(v: Variant, id: TextileId): Variant {
  // Its doors stay where they stand, sections of their own (Bjørn 6.12.2026: draw in any order)
  const gone = v.textiles.find((t) => t.id === id);
  let textiles = v.textiles.filter((t) => t.id !== id);
  for (const p of gone ? [gone.from, gone.to] : []) {
    const at = textiles.filter((t) => !t.counter && (same(t.from, p) || same(t.to, p)));
    const flagged = at.some((t) => (t.posts ?? []).some((e) => same(t[e], p)));
    if (!flagged) continue;
    const [x, y] = at;
    if (at.length === 2 && inLine(x, y) && !doorAtPoint(v, p)) {
      // One run again, as drawn: the first keeps its id, faces and the far ends' posts
      const xFar: End = same(x.from, p) ? 'to' : 'from';
      const yFar: End = same(y.from, p) ? 'to' : 'from';
      const joined = { ...x, [xFar === 'from' ? 'to' : 'from']: y[yFar] };
      const keep = (e: End) => (e === xFar ? (x.posts ?? []).includes(xFar) : (y.posts ?? []).includes(yFar));
      const posts = (['from', 'to'] as const).filter(keep);
      const { posts: _p, ...base } = joined;
      const one = { ...base, ...(posts.length ? { posts } : {}) };
      textiles = textiles.filter((t) => t.id !== y.id).map((t) => (t.id === x.id ? one : t));
    } else if (at.length < 2) {
      textiles = textiles.map((t) => {
        const posts = (t.posts ?? []).filter((e) => !same(t[e], p));
        if (posts.length === (t.posts ?? []).length) return t;
        const { posts: _p, ...base } = t;
        return posts.length ? { ...base, posts } : base;
      });
    }
  }
  // A frame that fills its wall ("Fyll veggen") would grow back into the span just emptied: frames left on its line keep
  // the size they have (Bjørn 16.12.2026: frames left inside a bakrom are deleted)
  if (gone) textiles = textiles.map((t) => (t.fit && onLine(t, gone) ? unfit(t) : t));
  return { ...v, textiles };
}

const unfit = (t: FreeTextile): FreeTextile => {
  const { fit: _f, ...rest } = t;
  return rest;
};
/** True when b lies on the line through a. */
const onLine = (a: FreeTextile, b: FreeTextile) => {
  const [ax, ay] = [a.to[0] - a.from[0], a.to[1] - a.from[1]];
  const cross = (p: readonly number[]) => ax * (p[1] - a.from[1]) - ay * (p[0] - a.from[0]);
  return Math.abs(cross(b.from)) < 1e-6 && Math.abs(cross(b.to)) < 1e-6;
};

const same = (a: readonly number[], b: readonly number[]) => Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;
const inLine = (a: FreeTextile, b: FreeTextile) => {
  const [ax, ay] = [a.to[0] - a.from[0], a.to[1] - a.from[1]];
  const [bx, by] = [b.to[0] - b.from[0], b.to[1] - b.from[1]];
  return Math.abs(ax * by - ay * bx) < 1e-9;
};

/** Byggeregel X18 (43TX always has two faces; where it stands decides which are seen): the faces of textile wall `id` that are
 *  seen, A and B on foot plates, only the one out from the wall when it is mounted. */
export function seenFaces(v: Variant, id: TextileId): FaceKey[] {
  const t = v.textiles.find((x) => x.id === id);
  const on = mountedOn(v, id);
  if (!t) return [];
  if (on) return [outFace(t, on.wall, on.side)];
  // On a counter (K24): the face that looks out from it
  const c = onCounterOf(v, id);
  if (c) {
    const n = runNormal(t, 'a');
    return [n[0] * c.face.normal[0] + n[1] * c.face.normal[1] > 0 ? 'a' : 'b'];
  }
  return ['a', 'b'];
}

/** Change one face: print, white or the customer's own textile, and the motif shown. The motif is kept when the face
 *  turns white or the customer's, so it comes back with print (Byggeregel V15, Bjørn 18.11.2026, as on a textile in a wall). */
export function updateFace(v: Variant, id: string, face: FaceKey, patch: FacePatch): Variant {
  return {
    ...v,
    textiles: v.textiles.map((t) => {
      if (t.id !== id) return t;
      const f = patchFace(t[face], patch);
      const out: FreeTextile = { ...t, [face]: f };
      if (!f) delete out[face];
      return out;
    }),
  };
}

/** A change to a textile face: its fill, its motif (null: none). */
export type FacePatch = { fill?: TextileFace['fill']; motif?: string | null };

/** Face `f` with `patch`: a motif picked is a print; undefined when nothing is left (print, no motif). Shared by
 *  textile walls and textile doors. */
export function patchFace(f0: TextileFace | undefined, patch: FacePatch): TextileFace | undefined {
  const f: TextileFace = { ...f0 };
  if (patch.fill !== undefined) {
    if (patch.fill === 'print') delete f.fill;
    else f.fill = patch.fill;
  }
  if (patch.motif === null) delete f.motif;
  else if (patch.motif !== undefined) f.motif = patch.motif;
  if (patch.motif) delete f.fill;
  return Object.keys(f).length ? f : undefined;
}

/** Byggeregel X18: the frame's length, m, the same for every textile wall: from frame end to frame end (or corner). */
export function frameLength(v: Variant, id: TextileId): number {
  const t = v.textiles.find((x) => x.id === id);
  return t ? runLength(t) : 0;
}

/** Byggeregel X18: textile wall `id` made `length` m long. On a wall it grows or shrinks in its span (X2, X4); on foot plates from
 *  its from end (F2). Null when it does not fit. */
export function resizeTextile(v: Variant, rules: Rules, id: string, length: number): Variant | null {
  // On a counter the rules set its ends (K24)
  if (onCounterOf(v, id)) return null;
  if (!mountedOn(v, id)) return resizeFreeTextile(v, rules, id, length);
  const view = wallTextiles(v).find((x) => x.id === id);
  if (!view) return null;
  // The span is longer than the frame by the side deduction and air, or out to a 92LTX corner (X2, X7)
  const next = updateTextile(v, rules, id, { width: view.width + length - frameLength(v, id) });
  return next === v ? null : next;
}

/** Byggeregel X14, X18: textile wall `id` `height` m tall, standing on the floor. The same limits whatever it stands on
 *  (X14, X17). */
export function setTextileSize(v: Variant, rules: Rules, id: string, patch: { height?: number }): Variant {
  // On a counter it is as high as the counter (K24)
  if (onCounterOf(v, id)) return v;
  if (mountedOn(v, id)) return updateTextile(v, rules, id, patch);
  const full = fullTextileHeight(rules);
  return {
    ...v,
    textiles: v.textiles.map((t) => {
      if (t.id !== id || patch.height === undefined) return t;
      const height = r3(Math.min(rules.textile.maxHeight, Math.max(rules.textile.minHeight, patch.height)));
      const { height: _h, ...rest } = t;
      return Math.abs(height - full) > EPS ? { ...rest, height } : rest;
    }),
  };
}

