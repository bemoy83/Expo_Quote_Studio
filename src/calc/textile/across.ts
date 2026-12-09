// Byggeregel X23, hel duk over T (Bjørn 9.12.2026): where a T splits a two-sided textile wall on a 194, the face on the
// side away from the branch is one fabric across both frames and the post, so the wall does not look split. It is
// mounted as usual; only the rubber gasket sewn on the fabric is cut 40 mm top and bottom where it crosses the post and
// meets no groove. One fabric, one print file and one quote size: the face that carries it (the first frame's, in
// drawing order) gets its size (`FreeFace.whole`), the others in it are marked as sewn into it (`FreeFace.joined`).
// The frames themselves are as before. Same fill, motif and height only; no longest fabric (fabrics are sewn to size).
// Pure.
import { dirOf, dot, r3 } from '../../domain/geom';
import { runNormal, type FaceKey } from '../../domain/textile/free';
import { hasFabric } from '../../domain/textile/fill';
import { builtEnds, freeTextiles } from '../../domain/textile/mounts';
import { endOut, postMeets } from '../../domain/textile/posts';
import type { FreeTextile, Point, Variant } from '../../domain/types';
import type { InFrameParams } from '../../rules/rules';
import { printFileName } from './common';
import type { FreeFace, FreeFrame, WholeFabric } from './free';

const EPS = 1e-6;
const keyOf = (p: Point) => `${r3(p[0])},${r3(p[1])}`;
const id = (textileId: string, face: FaceKey) => `${textileId}|${face}`;

/** The frames in `frames` with the faces carried across a T made one fabric (see above). The same array when none is. */
export function wholeAcrossTees(v: Variant, frames: FreeFrame[], s: InFrameParams, customer: string): FreeFrame[] {
  const posts = postMeets(v);
  if (!posts.length) return frames;
  const byId = new Map(frames.filter((f) => f.mount === 'fotplater').map((f) => [f.textileId, f]));
  const line = builtEnds(v);
  const runs = new Map(freeTextiles(v).map((t) => [t.id, { ...t, ...line.get(t.id) } as FreeTextile]));
  const all = new Map(v.textiles.map((t) => [t.id, t]));
  // Faces sewn together, as a union of face ids
  const up = new Map<string, string>();
  const root = (x: string): string => {
    const p = up.get(x);
    return p === undefined || p === x ? x : root(p);
  };
  const faceOf = (f: FreeFrame, k: FaceKey) => f.faces.find((x) => x.face === k);
  for (const { key, meets } of posts) {
    // Into each run from the post, and into each door drawn to it
    const into = meets.flatMap(({ id: tid, e }) => {
      const t = all.get(tid);
      if (!t) return [];
      const o = endOut(t, e);
      return [{ tid, o: [-o[0], -o[1]] as Point }];
    });
    for (const d of v.textileDoors ?? []) {
      const u = dirOf(d);
      if (keyOf(d.from) === key) into.push({ tid: '', o: u });
      if (keyOf(d.to) === key) into.push({ tid: '', o: [-u[0], -u[1]] });
    }
    for (let i = 0; i < into.length; i++) {
      for (let j = i + 1; j < into.length; j++) {
        const [a, b] = [into[i], into[j]];
        if (dot(a.o, b.o) > -1 + EPS) continue;
        const [fa, fb] = [byId.get(a.tid), byId.get(b.tid)];
        const [ta, tb] = [runs.get(a.tid), runs.get(b.tid)];
        if (!fa || !fb || !ta || !tb || fa.H !== fb.H) continue;
        // The branch: everything else here, all on one side (a cross has none away from it)
        const rest = into.filter((x) => x !== a && x !== b);
        const n = runNormal(ta, 'a');
        const sides = new Set(rest.map((x) => Math.sign(Math.round(dot(x.o, n) * 1e6))));
        if (!rest.length || sides.size !== 1 || sides.has(0)) continue;
        const branch = sides.has(1) ? n : ([-n[0], -n[1]] as Point);
        const away = (t: FreeTextile): FaceKey => (dot(runNormal(t, 'a'), branch) < 0 ? 'a' : 'b');
        const [ka, kb] = [away(ta), away(tb)];
        const [xa, xb] = [faceOf(fa, ka), faceOf(fb, kb)];
        if (!xa || !xb || !hasFabric(xa.fill) || xa.fill !== xb.fill || xa.motif !== xb.motif) continue;
        const [ra, rb] = [root(id(a.tid, ka)), root(id(b.tid, kb))];
        if (ra !== rb) up.set(rb, ra);
      }
    }
  }
  if (!up.size) return frames;
  // The groups, each in drawing order: the first frame's face carries the fabric
  const order = new Map(v.textiles.map((t, i) => [t.id, i]));
  const groups = new Map<string, { f: FreeFrame; x: FreeFace }[]>();
  for (const f of byId.values()) {
    for (const x of f.faces) {
      const k = id(f.textileId, x.face);
      if (!up.has(k) && ![...up.values()].includes(k)) continue;
      const r = root(k);
      groups.set(r, [...(groups.get(r) ?? []), { f, x }]);
    }
  }
  const whole = new Map<string, WholeFabric>();
  const joined = new Map<string, string>();
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    g.sort((p, q) => order.get(p.f.textileId)! - order.get(q.f.textileId)!);
    const [c, ...rest] = g;
    const tc = runs.get(c.f.textileId)!;
    const u = dirOf(tc);
    const base = along(tc, c.f, 0);
    const at = (p: Point) => Math.round(dot([p[0] - base[0], p[1] - base[1]], u) * 1000);
    const ends = g.flatMap(({ f, x }) => {
      const t = runs.get(f.textileId)!;
      return [at(along(t, f, x.start)), at(along(t, f, x.start + x.W))];
    });
    const lo = Math.min(...ends);
    const W = Math.max(...ends) - lo;
    const { H } = c.x;
    const pw = W + 2 * s.bleed;
    const ph = H + 2 * s.bleed;
    const k = s.scale / 100;
    const r1 = (n: number) => Math.round(n * k * 10) / 10;
    whole.set(id(c.f.textileId, c.x.face), {
      W,
      start: lo,
      pw,
      ph,
      fw: r1(pw),
      fh: r1(ph),
      area: (W * H) / 1e6,
      printArea: (pw * ph) / 1e6,
      perimeter: (2 * (W + H)) / 1000,
      fileName: c.x.fill === 'print' ? printFileName(customer, c.x.pos, { W, H }) : null,
      with: rest.map((m) => m.x.pos),
    });
    for (const m of rest) joined.set(id(m.f.textileId, m.x.face), c.x.pos);
  }
  if (!whole.size) return frames;
  return frames.map((f) => {
    if (!f.faces.some((x) => whole.has(id(f.textileId, x.face)) || joined.has(id(f.textileId, x.face)))) return f;
    return {
      ...f,
      faces: f.faces.map((x) => {
        const w = whole.get(id(f.textileId, x.face));
        const j = joined.get(id(f.textileId, x.face));
        return w ? { ...x, whole: w } : j ? { ...x, joined: j } : x;
      }),
    };
  });
}

/** The point `at` mm along frame f of run t, from the frame's start (calc/textile/free.ts alongRun). */
function along(t: FreeTextile, f: Pick<FreeFrame, 'start' | 'origin'>, at: number): Point {
  const [dx, dy] = dirOf(t);
  const o = f.origin ?? t.from;
  const a = at + (f.start ?? 0);
  return [o[0] + (dx * a) / 1000, o[1] + (dy * a) / 1000];
}

/** The fabrics on a frame's faces as they are made and fitted: a face sewn into another's fabric across a T has none of
 *  its own; the face that carries one has its size (X23). */
export function fabricsOf(f: Pick<FreeFrame, 'faces'>): FreeFace[] {
  return f.faces.flatMap((x) => (x.joined ? [] : x.whole ? [{ ...x, ...x.whole }] : [x]));
}
