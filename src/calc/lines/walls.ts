// Walls: the exhibitor's stand walls, then inner walls, each per colour, whole modules per metre and shorter
// ones per piece (Byggeregel V1), except a stand wall's half metre on a stand in half metres: by the metre (V14). The
// organiser's stand walls,
// when it pays them, are a line of their own for the organiser.
import { lowPostsIn, raisedPostsIn, wallPosts, type BuiltModule, type WallPost } from '../../domain/walls';
import { EPS, samePoint } from '../../domain/geom';
import { spanOf } from '../../domain/wallProducts';
import { plateWidth, raiseRails, upperFeltOf, wallSection } from '../../foga/section';
import { ITEM } from '../../pricing/data';
import { raiseTop, standardPost } from '../../rules/rules';
import type { Use } from '../../pricing/model';
import { countBy, toOrganiser, type CalcContext } from '../context';
import type { CalcLine } from '../types';
import { atHeight } from '../height';
import { plateUses } from '../plates';

/** Wall in one colour: whole modules per metre, a shorter module (Byggeregel V1) per piece of its own product, priced as
 *  a whole metre (Bjørn 14.11.2026), its cut parts and the cutting in the cost. A module with a door or curtain is never
 *  wall: it is in the opening product. */
function wallLine(c: CalcContext, ral: string, mods: readonly Mod[], meta: string, stand: boolean, postShare = c.ourShare): CalcLine[] {
  const extra = { ...c.built, meta: `${meta} · RAL ${ral}` };
  const shortOf = (m: Mod) => shortProduct(c, m, ral, stand);
  const whole = mods.filter((m) => !shortOf(m));
  const short = countBy(mods.map(shortOf).filter((id): id is string => !!id));
  const perMetre = whole.length ? [lmLine(c, ral, whole, extra, postShare)] : [];
  return [
    ...perMetre,
    ...[...short.keys()].map((id) =>
      c.line(
        `${id}-${ral}`,
        short.get(id)!,
        extra,
        c.wallUses(
          mods.filter((m) => shortOf(m) === id),
          postShare,
        ),
      ),
    ),
  ];
}

/** A built module as the lines count it: its length, and the whole module it was cut from when another wall split it (V10). */
type Mod = { cc: number; whole?: string };

/** The product of a shorter module, when the catalog has one for its length and colour; else it is sold by the metre. A
 *  stand wall's own short module, the half metre of a stand in half metres, is sold by the metre (Bjørn 15.11.2026,
 *  Byggeregel V14); the parts of a stand wall another wall splits stay per piece (V11). */
function shortProduct(c: CalcContext, m: Mod, ral: string, stand: boolean): string | undefined {
  if (m.cc >= c.rules.wall.span.max - EPS) return undefined;
  if (stand && !m.whole) return undefined;
  const id = c.sys.shortWalls?.[Math.round(m.cc * 1000)];
  return id && c.idx.byArtnr.has(`${id}-${ral}`) ? id : undefined;
}

function lmLine(c: CalcContext, ral: string, mods: readonly Mod[], extra: Partial<CalcLine>, postShare: number): CalcLine {
  const hit = c.idx.wallByRal.get(ral);
  const uses = c.wallUses(mods, postShare);
  const lm = mods.reduce((a, m) => a + m.cc, 0);
  return hit ? c.line(hit.variant.artnr, lm, extra, uses) : c.line(`${c.sys.wall}-${ral}`, lm, { ...extra, group: 'vegg.vegger' }, uses);
}

export function wallLines(c: CalcContext): CalcLine[] {
  const ourWalled = c.ours.filter((m) => !m.opening && m.low === undefined);
  return [true, false].flatMap((stand) => {
    const mods = ourWalled.filter((m) => (c.kindOf(m) === 'stand') === stand);
    return [...countBy(mods.map((m) => m.plate)).keys()].flatMap((ral) =>
      wallLine(
        c,
        ral,
        mods.filter((m) => m.plate === ral),
        stand ? 'Standvegg' : 'Innervegg',
        stand,
      ),
    );
  });
}

/** The organiser's stand walls, in the organiser's colour, on their own posts. */
export function organiserWallLines(c: CalcContext): CalcLine[] {
  const { theirs, theirPoints, standWalls } = c;
  return theirs.length ? wallLine(c, standWalls.ral, theirs, 'Standvegg', true, c.share(theirPoints.size, theirs.length)).map(toOrganiser) : [];
}

/**
 * Byggeregel V23, lav vegg (Bjørn 7.12.2026): one line per height, per metre, priced by the cost engine from what is built (foga/section.ts):
 * its own shorter posts (a post it shares with a taller wall is that wall's), 92 at the bottom and the top, the plate of
 * its felt, and putting each module up. Always the exhibitor's: an addition, not a stand wall.
 */
export function lowLines(c: CalcContext): CalcLine[] {
  const posts = lowPostsIn(wallPosts(c.mods, c.beams.all.posts.values()));
  const all = c.mods.filter((m) => m.low !== undefined && !m.opening);
  // Gjerde (V26, Bjørn 8.12.2026) is its own product, built as lav vegg: a line per height of each. A post they share is the
  // fence's
  const fence = all.filter((m) => m.product === 'fence');
  const onFence = (p: WallPost) => fence.some((m) => samePoint(m.a, p.at) || samePoint(m.b, p.at));
  return [
    ...lowLine(
      c,
      c.sys.wallLow,
      all.filter((m) => m.product === undefined),
      posts.filter((p) => !onFence(p)),
    ),
    ...lowLine(c, c.sys.fence, fence, posts.filter(onFence)),
  ];
}

function lowLine(c: CalcContext, id: string | undefined, low: readonly BuiltModule[], posts: readonly WallPost[]): CalcLine[] {
  if (!low.length || !id) return [];
  const lengths = [...new Set(low.map((m) => m.low!))].sort((a, b) => a - b);
  return lengths.map((len) => {
    const mods = low.filter((m) => m.low === len);
    const nPosts = posts.filter((p) => p.post === len).length;
    const widths = countBy(mods.map((m) => String(Math.round(m.cc * 1000))));
    const section = wallSection(len, c.sizes.postLength);
    // A module shorter than its product's whole span has its rails cut (V1, V26)
    const whole = Math.round(spanOf(mods[0]).max * 1000);
    const uses: Use[] = [
      { id: ITEM.post(len), qty: nPosts },
      ...[...widths].flatMap(([mm, n]) => c.sectionUses(section, Number(mm), n, whole)),
      { id: ITEM.module, qty: mods.length },
    ];
    const lm = mods.reduce((a, m) => a + m.cc, 0);
    return c.line(`${id}-${len}`, lm, { ...c.built, meta: `${len + Math.round(c.rules.wall.feet * 1000)} mm` }, uses);
  });
}

/**
 * Raised walls (Byggeregler V18, V22, Bjørn 27.11.2026): one line per height, per metre of raised wall, priced by the cost
 * engine from what is built: the 94 joined onto the posts (a post between two heights counts with the higher), the 292
 * top rail and the plate of each upper felt, and putting the felt up and down. Always the exhibitor's, also over the
 * organiser's stand walls (B2).
 */
export function raiseLines(c: CalcContext): CalcLine[] {
  const raised = c.mods.filter((m) => m.raise);
  const id = c.sys.wallRaise;
  if (!raised.length || !id) return [];
  const posts = raisedPostsIn(wallPosts(raised));
  const lengths = [...new Set(raised.map((m) => m.raise!.len))].sort((a, b) => a - b);
  return lengths.map((len) => {
    const mods = raised.filter((m) => m.raise!.len === len);
    const nPosts = posts.filter((p) => p.raise === len).length;
    // Per module width (mm): what the section builds over the joint, its rails and upper plate (V18, V20, V25)
    const widths = countBy(mods.map((m) => String(Math.round(m.cc * 1000))));
    const post = standardPost();
    const upper = { rails: raiseRails(post, len), felts: [upperFeltOf(post, len)] };
    const uses: Use[] = [
      { id: ITEM.raisePost(len), qty: nPosts },
      ...[...widths].flatMap(([mm, n]) => c.sectionUses(upper, Number(mm), n)),
      { id: ITEM.raiseModule, qty: mods.length },
    ];
    // Byggeregel V20: toward a neighbour, the organiser's plate back to back with a coloured one, a plate swap each
    const back = mods.filter((m) => c.back.has(m));
    for (const m of back) uses.push(...plateUses(plateWidth(Math.round(m.cc * 1000)), upper.felts[0].plate));
    if (back.length) uses.push({ id: ITEM.plateSwap, qty: back.length });
    const lm = mods.reduce((a, m) => a + m.cc, 0);
    const top = raiseTop(len);
    const meta = back.length ? `+${len} mm · ${back.length} felt rygg i rygg mot nabo` : `+${len} mm`;
    return { ...c.line(`${id}-${len}`, lm, { ...c.built, meta }, atHeight(c, uses, top)), top };
  });
}
