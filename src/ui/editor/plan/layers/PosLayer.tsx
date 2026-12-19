// Position numbers in the small plan on the quote and the work order (docs/arbeidstegning.md, «Posisjonsnummer»;
// docs/arbeidstegning.md, Posisjonsnummer: never on the drawing surface). One chip per drawn thing, the number of the quote line it is priced
// on (calc/positions.ts): beside its wall face, in front of a door or a shelf, on a piece of furniture. Plates in a row
// that share an article (a plate swap, full-plate print) get one chip for the row, and so do shelves. The chips on one
// wall face stand in one row (docs/arbeidstegning.md, Posisjonsnummer, `lanes`).
import { openingsOf } from '../../../../domain/doorList';
import type { CalcResult } from '../../../../calc/calc';
import { positionsOf, type Positioned } from '../../../../calc/positions';
import { foilCenter, foilSpan } from '../../../../domain/decor';
import { defaultFace, faceNormal, sideOf } from '../../../../domain/faces';
import { moduleStart, pointAlong } from '../../../../domain/grid';
import { runNormal, type FaceKey } from '../../../../domain/textile/free';
import type { Point, Variant } from '../../../../domain/types';
import { INK, SURFACE } from '../../../colors';
import { current } from '../../../grunnlag';
import type { Layer } from '../../tools';
import { linePx, sizePx, usePlanScale, type PlanScale } from '../planScale';
import { printBand, printOffset, textileOffset, textileWidth, wallWidth } from '../planStyle';
import { wallTextiles } from '../../../../domain/textile/mounts';
import { EPS_EXACT } from '../../../../domain/geom';

/** Chip size and its gap to what it marks, screen px. */
const CHIP = 13;
const GAP = 3;

const LAYER: Record<Positioned['kind'], Layer> = {
  textile: 'textile',
  freeTextile: 'textile',
  swap: 'walls',
  foil: 'foil',
  door: 'openings',
  shelf: 'objects',
  object: 'objects',
};

interface Chip {
  label: string;
  at: Point;
  layer: Layer;
  /** Along what it marks (the wall or run), unit: a chip that would cover another moves this way (docs/arbeidstegning.md, Posisjonsnummer). */
  along?: Point;
  /** The wall face it stands beside: the face (`key`), the point on the wall line, the face's normal and the distance
   *  it would like from the wall. All chips on one face share one distance (`lanes`). */
  lane?: { key: string; base: Point; n: Point; off: number };
}

/** Where each number stands. With `textileLabels` (the work order) textile walls show the labels their textiles are
 *  marked with instead of the quote number: T1, T2 … on a wall face, T3A and T3B on the two faces of a free-standing
 *  one (X16: the sketch shows which textile goes where). */
function chips(v: Variant, res: CalcResult, sc: PlanScale, textileLabels: boolean): Chip[] {
  const p = positionsOf(v, res, current().catalog);
  const frameLabel = new Map(res.production.pieces.map((x) => [x.textileId, x.pos]));
  const freeFaces = new Map(res.production.free.map((f) => [f.textileId, f.faces]));
  const px = (n: number) => sizePx(sc, n);
  const [ww, tw, band, printOff, textOff] = [wallWidth(sc), textileWidth(sc), printBand(sc), printOffset(sc), textileOffset(sc)];
  const half = px(CHIP) / 2 + px(GAP);
  const wallOf = (id: string) => v.walls.find((w) => w.id === id);
  const mods = new Map(res.built.mods.map((m) => [m.key, m]));
  const out: Chip[] = [];
  // Plates in a row on one wall with the same number: one chip at the middle of the row
  const rows: { wallId: string; side: 1 | -1; from: number; to: number; pos: number; layer: Layer; off: number }[] = [];
  const row = (wallId: string, side: 1 | -1, from: number, to: number, pos: number, layer: Layer, off: number) => {
    const r = rows.find(
      (x) => x.wallId === wallId && x.side === side && x.pos === pos && (Math.abs(x.to - from) < EPS_EXACT || Math.abs(x.from - to) < EPS_EXACT),
    );
    if (!r) rows.push({ wallId, side, from, to, pos, layer, off });
    else if (Math.abs(r.to - from) < EPS_EXACT) r.to = to;
    else r.from = from;
  };
  const tangent = (wallId: string): Point | undefined => {
    const w = wallOf(wallId);
    if (!w) return undefined;
    const [dx, dy] = [w.to[0] - w.from[0], w.to[1] - w.from[1]];
    const l = Math.hypot(dx, dy) || 1;
    return [dx / l, dy / l];
  };
  /** A chip beside a wall face, in that face's row. */
  const onFace = (label: string, wallId: string, side: 1 | -1, t: number, off: number, layer: Layer): Chip | null => {
    const w = wallOf(wallId);
    if (!w) return null;
    const base = pointAlong(w, t);
    const n = faceNormal(w, side);
    return { label, at: [base[0] + n[0] * off, base[1] + n[1] * off], layer, along: tangent(wallId), lane: { key: `${wallId}|${side}`, base, n, off } };
  };
  const push = (c: Chip | null) => {
    if (c) out.push(c);
  };
  for (const i of p.items) {
    const layer = LAYER[i.kind];
    switch (i.kind) {
      case 'textile': {
        const t = wallTextiles(v).find((x) => x.id === i.id)!;
        const label = textileLabels ? frameLabel.get(t.id) : String(i.pos);
        if (label) push(onFace(label, t.wallId, sideOf(v, t), t.from + t.width / 2, textOff + tw / 2 + half, layer));
        break;
      }
      case 'freeTextile': {
        const t = v.textiles.find((x) => x.id === i.id)!;
        // At the middle of a face, like a textile wall's chip beside its wall face
        const l = Math.hypot(t.to[0] - t.from[0], t.to[1] - t.from[1]) || 1;
        const along: Point = [(t.to[0] - t.from[0]) / l, (t.to[1] - t.from[1]) / l];
        const beside = (face: FaceKey): Point => {
          const [nx, ny] = runNormal(t, face);
          const o = tw / 2 + half;
          return [(t.from[0] + t.to[0]) / 2 + nx * o, (t.from[1] + t.to[1]) / 2 + ny * o];
        };
        // The work order: each face's textile label (T3A, T3B), as the textiles are marked; the quote: the number on A
        if (textileLabels) for (const f of freeFaces.get(t.id) ?? []) out.push({ label: f.joined ?? f.pos, at: beside(f.face), layer, along });
        else out.push({ label: String(i.pos), at: beside('a'), layer, along });
        break;
      }
      case 'swap': {
        const m = mods.get(i.id)!;
        const w = wallOf(m.wallId);
        if (w) row(m.wallId, defaultFace(v, w), m.index, m.index + 1, i.pos, layer, ww / 2 + half);
        break;
      }
      case 'foil': {
        const f = v.foils.find((x) => x.id === i.id)!;
        const side = sideOf(v, f);
        const off = printOff + band / 2 + half;
        if (f.full) {
          const [a, b] = foilSpan(v, current().rules, f);
          row(f.wallId, side, a, b, i.pos, layer, off);
        } else push(onFace(String(i.pos), f.wallId, side, foilCenter(v, current().rules, f), off, layer));
        break;
      }
      case 'door': {
        // In front of the door, on the side its leaf swings to, a little into the module (not in the face's row: it
        // stands where the leaf swings)
        const o = openingsOf(v).find((x) => x.id === i.id)!;
        const w = wallOf(o.wallId);
        if (!w) break;
        const c = onFace(String(i.pos), o.wallId, o.swing ?? defaultFace(v, w), moduleStart(w, o.module) + 0.5, Math.min(0.45, ww / 2 + half + px(10)), layer);
        if (c) out.push({ ...c, lane: undefined });
        break;
      }
      case 'shelf': {
        // In front of the board; shelves in a row, and shelves above each other, get one chip for the row
        const f = (v.shelves ?? []).find((x) => x.id === i.id)!;
        const side = sideOf(v, f);
        if (!rows.some((r) => r.wallId === f.wallId && r.side === side && r.pos === i.pos && r.from <= f.module && f.module + 1 <= r.to))
          row(f.wallId, side, f.module, f.module + 1, i.pos, layer, current().rules.wall.post / 2 + current().rules.shelf.board.depth + half);
        break;
      }
      case 'object': {
        const o = v.objects.find((x) => x.id === i.id)!;
        out.push({ label: String(i.pos), at: [o.x, o.y], layer });
        break;
      }
    }
  }
  for (const r of rows) {
    // The middle plate of the row (left of the middle when even), so the chip never sits on a post
    const mid = r.from + Math.floor((r.to - r.from - 1) / 2) + 0.5;
    push(onFace(String(r.pos), r.wallId, r.side, mid, r.off, r.layer));
  }
  return apart(lanes(out, sc), sc);
}

/** A chip's width, plan units: wider for each character past the first (T12, 10). */
const chipWidth = (c: Chip, sc: PlanScale) => sizePx(sc, CHIP) + sizePx(sc, 5.5) * (c.label.length - 1);

/** Along a face, the way a row reads: left to right, or downwards on a wall across the plan. */
const reading = ([x, y]: Point): Point => ((Math.abs(x) >= Math.abs(y) ? x : y) < 0 ? [-x, -y] : [x, y]);

/**
 * One row per wall face (docs/arbeidstegning.md, Posisjonsnummer: a plate swap, a decal and shelves on one felt stood as a slanted stair).
 * Every chip beside a face stands at one distance from it, the farthest any of them wants (past the shelves, say), and
 * chips that would touch on that row stand side by side in number order, centred where they would have stood.
 */
export function lanes(chips: readonly Chip[], sc: PlanScale): Chip[] {
  const gap = sizePx(sc, GAP);
  const off = new Map<string, number>();
  for (const c of chips) if (c.lane) off.set(c.lane.key, Math.max(off.get(c.lane.key) ?? 0, c.lane.off));
  const out = chips.map((c) => {
    if (!c.lane) return c;
    const { base, n, key } = c.lane;
    const o = off.get(key)!;
    return { ...c, at: [base[0] + n[0] * o, base[1] + n[1] * o] as Point };
  });
  for (const key of off.keys()) {
    const idx = out.flatMap((c, i) => (c.lane?.key === key ? [i] : []));
    const dir = reading(out[idx[0]].along ?? [1, 0]);
    const o = out[idx[0]].at;
    const s = (p: Point) => (p[0] - o[0]) * dir[0] + (p[1] - o[1]) * dir[1];
    const len = (g: number[]) => g.reduce((a, i) => a + chipWidth(out[i], sc), 0) + gap * (g.length - 1);
    const mid = (g: number[]) => g.reduce((a, i) => a + s(out[i].at), 0) / g.length;
    // Chips that would touch make one group, until no two groups touch
    let groups = idx.map((i) => [i]).sort((a, b) => mid(a) - mid(b));
    for (let merged = true; merged;) {
      merged = false;
      for (let k = 0; k + 1 < groups.length; k++) {
        const [a, b] = [groups[k], groups[k + 1]];
        if (mid(b) - mid(a) < (len(a) + len(b)) / 2 + gap) {
          groups = [...groups.slice(0, k), [...a, ...b], ...groups.slice(k + 2)];
          merged = true;
          break;
        }
      }
    }
    // Each group side by side in number order, centred where its chips would have stood
    for (const g of groups) {
      if (g.length < 2) continue;
      const sorted = [...g].sort((a, b) => out[a].label.localeCompare(out[b].label, 'nb', { numeric: true }));
      let at = mid(g) - len(g) / 2;
      for (const i of sorted) {
        const w = chipWidth(out[i], sc);
        const d = at + w / 2 - s(out[i].at);
        out[i] = { ...out[i], at: [out[i].at[0] + dir[0] * d, out[i].at[1] + dir[1] * d] };
        at += w + gap;
      }
    }
  }
  return out;
}

/**
 * No chip covers another (docs/arbeidstegning.md, Posisjonsnummer: a plate swap and a decal on the same wall): in order, a chip that would
 * cover one already placed slides along what it marks, a chip's width and a gap at a time, first one way then the
 * other, to the nearest free place. It keeps its distance from the wall, so it still reads as that wall's.
 */
export function apart(chips: readonly Chip[], sc: PlanScale): Chip[] {
  const gap = sizePx(sc, GAP);
  const h = sizePx(sc, CHIP);
  const placed: Chip[] = [];
  const hits = (c: Chip) =>
    placed.some((p) => Math.abs(p.at[0] - c.at[0]) < (chipWidth(p, sc) + chipWidth(c, sc)) / 2 + gap / 2 && Math.abs(p.at[1] - c.at[1]) < h + gap / 2);
  for (const c of chips) {
    const [ax, ay] = c.along ?? [1, 0];
    const step = chipWidth(c, sc) + gap;
    let best = c;
    for (let k = 1; hits(best) && k <= 8; k++) {
      const d = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * step;
      best = { ...c, at: [c.at[0] + ax * d, c.at[1] + ay * d] };
    }
    placed.push(best);
  }
  return placed;
}

/** The numbers, as small ink-edged squares like the chips in the quote's Pos. column. */
export function PosLayer({
  v,
  res,
  dim,
  textileLabels = false,
}: {
  v: Variant;
  res: CalcResult;
  dim: (...layers: Layer[]) => number;
  textileLabels?: boolean;
}) {
  const sc = usePlanScale();
  const px = (n: number) => sizePx(sc, n);
  const all = chips(v, res, sc, textileLabels);
  const s = px(CHIP);
  const w = (c: Chip) => chipWidth(c, sc);
  return (
    <g pointerEvents="none">
      {all.map((c, n) => (
        <g key={n} opacity={dim(c.layer)}>
          <rect x={c.at[0] - w(c) / 2} y={c.at[1] - s / 2} width={w(c)} height={s} rx={px(2)} fill={SURFACE} stroke={INK} strokeWidth={linePx(sc, 0.8)} />
          <text x={c.at[0]} y={c.at[1] + px(3.3)} textAnchor="middle" style={{ font: `500 ${px(9)}px var(--font-numeric)`, fill: INK }}>
            {c.label}
          </text>
        </g>
      ))}
    </g>
  );
}
