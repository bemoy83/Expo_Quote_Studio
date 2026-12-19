// From the quote lines to the result: groups, margin, time, key figures, the BOM and the organiser's block.
import { groupItems } from '../catalog/groups';
import { openSides } from '../domain/grid';
import { onRim, rooms } from '../domain/areas';
import type { Point } from '../domain/types';
import { beamSpecs } from './bom/fromVariant';
import { bom } from './bom/engine';
import { RECIPES } from '../foga/recipes';
import { discountKr } from '../pricing/discount';
import { dgOf } from '../pricing/model';
import { liftHours, needsLift } from '../cost/model';
import type { CostParams } from '../cost/params';
import { addTime, type Time } from '../cost/time';
import { builtOf } from './built';
import type { CalcContext } from './context';
import { foilAreas } from './lines/decor';
import { floorAreas } from './lines/floor';
import type { CalcGroup, CalcLine, CalcResult } from './types';

export function summary(c: CalcContext, lines: CalcLine[], organiserLines: CalcLine[]): CalcResult {
  const at = rooms(c.v);
  // Drawn wall round a room (Byggeregel R1): what the room's walls cost in the key figures
  const onRooms = (m: { a: Point; b: Point }) => at.some((r) => onRim(r, m.a, m.b));
  const { v, walled, kindOf, theirs, organiserBeams, beams, allPosts, wallFeet, mods, prod, foga } = c;
  const groups: CalcGroup[] = groupItems(lines, (l) => l.group).map(({ group, subgroups }) => {
    const ls = subgroups.flatMap((x) => x.items);
    return { id: group.id, name: group.name, lines: ls, sum: ls.reduce((a, l) => a + l.sum, 0), cost: ls.reduce((a, l) => a + (l.cost ?? 0), 0) };
  });

  const time = lines.reduce<Time>((a, l) => addTime(a, l.time), {});
  const known = lines.filter((l) => l.cost !== null);
  const knownSum = known.reduce((a, l) => a + l.sum, 0);
  // Once per quote, not per line or frame (docs/kostmodell.md, Ordrekost: three motifs get one start, one picking, one delivery)
  const printed = c.prod.pieces.some((p) => p.fill === 'print') || c.prod.free.some((f) => f.faces.some((x) => x.fill === 'print'));
  const order = lines.length
    ? c.pricing.orderCosts
        .filter((o) => o.when !== 'trykk' || printed)
        .map(({ id, name, cost, minutes }) => ({ id, name, cost, ...(minutes ? { minutes } : {}) }))
    : [];
  const lift = liftCost(lines, c.pricing.height);
  if (lift) order.push(lift);
  const knownCost = known.reduce((a, l) => a + l.cost!, 0) + order.reduce((a, o) => a + o.cost, 0);
  const { floor, floorTotal } = floorAreas(v);
  // The takdrager as laid, the lifted ones marked (calc/beams/beamLift.ts)
  const laid = c.lift.segments.size
    ? { ...beams.all, segments: beams.all.segments.map((s) => (c.lift.segments.has(s) ? { ...s, lifted: true as const } : s)) }
    : beams.all;
  const foil = foilAreas(c);

  // Metres of wall: a shorter module (Byggeregel V1) counts its length
  const lm = (mods: readonly { cc: number }[]) => Math.round(mods.reduce((a, m) => a + m.cc, 0) * 1000) / 1000;
  // The seller's discount comes off the stand's sum; in the margin, off the lines with known cost by their share of it
  const gross = groups.reduce((a, g) => a + g.sum, 0);
  const discount = discountKr(v.discount, gross);
  const marginSum = knownSum - (gross > 0 ? (discount * knownSum) / gross : 0);
  return {
    groups,
    gross,
    discount,
    sum: gross - discount,
    margin: { cost: knownCost, sum: marginSum, db: marginSum - knownCost, dg: dgOf(marginSum, knownCost), unknown: lines.length - known.length, order },
    keyFigures: {
      area: v.stand.width * v.stand.depth,
      openSides: openSides(v.stand).length,
      wallLm: lm(walled),
      standWallLm: lm(walled.filter((m) => kindOf(m) === 'stand')),
      organiserWallLm: lm(theirs),
      ...(c.mods.some((m) => m.raise) && { raisedLm: lm(c.mods.filter((m) => m.raise)) }),
      organiserBeamLm: organiserBeams ? c.lmOf(beams.standard) : 0,
      innerBeamLm: c.lmOf(beams.inner),
      beamHooks: beams.hooks.length,
      innerWallLm: lm(walled.filter((m) => kindOf(m) === 'inner' && !onRooms(m))),
      roomWallLm: lm(walled.filter((m) => kindOf(m) === 'inner' && onRooms(m))),
      swapLm: c.swaps.length,
      openings: foga.modules.filter((m) => m.opening).length,
      beamLm: c.lmOf(beams.all),
      beamLengths: beamSpecs(beams.all).length,
      posts: allPosts.size,
      beamPosts: c.beamPosts,
      wallSupports: wallFeet.length,
      modules: mods.length,
      floor,
      floorTotal,
      textileM2: prod.area,
      foilM2: foil.full + foil.decal,
      time,
    },
    beams: laid,
    ...(c.lift.segments.size ? { lift: { posts: c.lift.posts, hooks: c.lift.hooks, walls: c.lift.walls, length: c.lift.length } } : {}),
    hooks: beams.hooks,
    posts: [...allPosts.values()],
    wallSupports: wallFeet,
    ...(c.wires.length ? { wires: c.wires } : {}),
    ...(c.inserts.size ? { inserts: c.inserts } : {}),
    production: prod,
    built: builtOf(v, c.rules, mods, prod, c.lift, laid, (a) => c.idx.byArtnr.get(a)?.product.opening === 'curtain'),
    foga,
    bom: bom(foga, RECIPES, c.sizes),
    organiser: { lines: organiserLines, sum: organiserLines.reduce((a, l) => a + l.sum, 0), cost: organiserLines.reduce((a, l) => a + (l.cost ?? 0), 0) },
  };
}

/**
 * The lift (docs/kostmodell.md, rule 6): when work on the order reaches above the limit, a sakselift 4304 is rented by
 * the hour, its hours the montering and demontering minutes of that work (already × the factor, `atHeight`), rounded up
 * once per order. Cost
 * only, never on the quote. Any line can mark its work as high with `top` (raised walls and their wires now; tall textile
 * and snekkervegger can do the same).
 */
export function liftCost(lines: readonly CalcLine[], h: CostParams['height']): { id: string; name: string; cost: number } | undefined {
  const minutes = lines.filter((l) => l.top !== undefined && needsLift(l.top, h)).reduce((a, l) => a + (l.time.montering ?? 0) + (l.time.demontering ?? 0), 0);
  const hours = liftHours(minutes);
  return hours ? { id: 'lift', name: `Sakselift ${hours} t`, cost: hours * h.liftPerHour } : undefined;
}
