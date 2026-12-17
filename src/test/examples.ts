// The reference stands of the calc test (thread «Test kalkylen med eksempelstands», 17.12.2026, PR #449–#451): 24
// stands built with the domain API as a seller would draw them, from a 3 × 3 row to an 8 × 6 island with textile rooms.
// examples.test.ts runs them through the calc on the example prices and holds each conclusion of that test as a named
// assertion, so a later change cannot move them without saying so. Example prices only (DEFAULT_CATALOG, DEFAULT_PRICING).
import { DEFAULT_PRICING } from '../pricing/data';
import { DOOR, CURTAIN } from '../catalog/defaultCatalog';
import { paintWalls } from '../domain/edit';
import { setWallTop } from '../domain/raise';
import { addRoom, RECT_SIDE } from '../domain/rooms';
import { addShelfRow } from '../domain/shelves/edit';
import { addTextileSpan } from '../domain/textile/inFrame';
import { addFreeTextile } from '../domain/textile/free';
import { placeTextileDoor } from '../domain/textile/door';
import { addCounterTextile } from '../domain/textile/onCounter';
import { counterSides } from '../domain/flexFaces';
import { addFoil } from '../domain/decor';
import { printWall } from '../domain/print';
import { paintPlatesAlong } from '../domain/paint';
import { builtModules } from '../domain/walls';
import type { Point, StandWallTerms, Variant } from '../domain/types';
import { createVariant, fillFloor } from '../domain/variant';
import { RULES } from '../rules/rules';
import type { Feil } from '../domain/result';
import { straightCounter } from './counterSections';

export const EXH: StandWallTerms = { payer: 'utstiller', ral: '9010' };
export const ORG: StandWallTerms = { payer: 'arrangør', ral: '9010' };
const ok = <T extends object>(r: T | { error: Feil } | null, what: string): T => {
  if (r == null || 'error' in r) throw new Error(`${what}: ${r ? JSON.stringify(r.error) : 'null'}`);
  return r;
};
const free = (v: Variant, a: Point, b: Point) => ok(addFreeTextile(v, RULES, a, b), `free ${a}-${b}`).v;
const wallId = (v: Variant, a: Point, b: Point) =>
  v.walls.find(
    (w) =>
      (w.from[0] === a[0] && w.from[1] === a[1] && w.to[0] === b[0] && w.to[1] === b[1]) ||
      (w.from[0] === b[0] && w.from[1] === b[1] && w.to[0] === a[0] && w.to[1] === a[1]),
  )?.id;

/** A reference stand: its id from the calc test (17.12.2026), what it is, who pays the stand walls, and how it is built. */
export type Example = { id: string; name: string; terms: StandWallTerms; v: () => Variant };
/** The 24 reference stands, in the order the calc test ran them. */
export const EXAMPLES: Example[] = [];
const EX = EXAMPLES;
const add = (id: string, name: string, terms: StandWallTerms, v: () => Variant) => EX.push({ id, name, terms, v });

// E1 Rekke 3x3, arrangør betaler standvegger, fargeplate på bakveggen (platebytte), fliser, møtesett
add('E1', 'Rekke 3×3, arrangør, platebytte, fliser, møbler', ORG, () => {
  let v = createVariant('A', { width: 3, depth: 3, type: 'row' });
  const back = v.walls.find((w) => w.id === 'side-back')!;
  const keys = builtModules(v)
    .filter((m) => m.wallId === back.id)
    .map((m) => m.key);
  v = paintPlatesAlong(v, back.id, 1, keys, '5012');
  v = fillFloor(v, '5902');
  v = {
    ...v,
    objects: [
      { kind: 'furniture' as const, id: 'o1', product: '5221', x: 1.5, y: 1.5, rot: 0 },
      { kind: 'furniture' as const, id: 'o2', product: '5186', x: 0.6, y: 2.4, rot: 0 },
    ],
    floor: { ...v.floor, protection: true },
  };
  return v;
});
// E1b same, exhibitor pays
add('E1b', 'Rekke 3×3, utstiller betaler, samme', EXH, () => EX[0].v());

// E2 Hjørne 6x4 utstiller, Bakrom 2x2 med dør, forheng i ny vegg, tekstil på vegg, hylle, dekal, print-run
add('E2', 'Hjørne 6×4 utstiller, Bakrom m/dør, tekstil på vegg, hyller, dekal, print', EXH, () => {
  let v = createVariant('A', { width: 6, depth: 4, type: 'corner', cornerSide: 'right' });
  v = ok(addRoom(v, { x: 0, y: 0, w: 2, d: 2 }, { side: RECT_SIDE.front, product: DOOR }, 'bk'), 'room');
  v = ok(addTextileSpan(v, RULES, 'side-back', 1, 2, 6), 'textile on wall').v;
  const left = v.walls.find((w) => w.id === 'side-left')!;
  v = addShelfRow(v, RULES, left.id, 2, 3, -1).v;
  v = ok(addFoil(v, RULES, left.id, 3, -1, 'logo', 1), 'foil').v;
  return v;
});

// E3 Øy 8x6 med takdragere, frie tekstilvegger i L, tekstildør, bardisk 6560 x2, podie, disk m/ tekstilramme
add('E3', 'Øy 8×6 takdrager, tekstil-L + dør, 6560, disk m/ramme, podie', EXH, () => {
  let v: Variant = { ...createVariant('A', { width: 8, depth: 6, type: 'island' }), noBeams: false };
  v = free(v, [1, 1], [5, 1]);
  v = free(v, [1, 1], [1, 4]);
  v = ok(placeTextileDoor(v, RULES, v.textiles[0].id, [3.5, 1]), 'tdoor').v;
  v = {
    ...v,
    objects: [
      { kind: 'furniture' as const, id: 'b1', product: '6560', x: 6, y: 5, rot: 0 },
      { kind: 'podium' as const, id: 'c1', product: '6571', x: 4, y: 4, rot: 0, sections: straightCounter(2000) },
      { kind: 'podium' as const, id: 'p1', product: '6572', x: 6.5, y: 2, rot: 0, sections: [{ x: [-500, 500], z: [-500, 500], h: 250 }] },
    ],
  };
  const side = counterSides(v.objects[1]).find((s) => s.axis === 'z' && s.out === 1)!;
  v = ok(addCounterTextile(v, 'c1', side), 'counter textile').v;
  return v;
});

// E4 Ende 6x6 utstiller: bakvegg hevet til 3580, innervegg hevet 3080, innvendig takdrager
add('E4', 'Ende 6×6, hevet bakvegg 3580, hevet innervegg 3080, innv. takdrager', EXH, () => {
  let v = createVariant('A', { width: 6, depth: 6, type: 'end' });
  const back = v.walls.find((w) => w.id === 'side-back') ?? v.walls[0];
  v = setWallTop(v, back.id, 3580, RULES);
  v = paintWalls(v, [2, 3], [5, 3]);
  const inner = wallId(v, [2, 3], [5, 3])!;
  v = setWallTop(v, inner, 3080, RULES);
  v = { ...v, innerBeams: [{ id: 'ib1', from: [0, 2], to: [6, 2] }] };
  return v;
});

// E5 Rekke 5x3 uten takdrager (fotplater), gjerde, lav vegg
add('E5', 'Rekke 5×3 uten takdrager, innervegg, gjerde', EXH, () => {
  let v: Variant = { ...createVariant('A', { width: 5, depth: 3, type: 'row' }), noBeams: true };
  v = paintWalls(v, [1, 1], [1, 3]);
  v = paintWalls(v, [2, 3], [5, 3], undefined, undefined, 'fence');
  return v;
});

add('E5b', 'Rekke 5×3 uten takdrager, innervegg, uten gjerde', EXH, () => {
  let v: Variant = { ...createVariant('A', { width: 5, depth: 3, type: 'row' }), noBeams: true };
  v = paintWalls(v, [1, 1], [1, 3]);
  return v;
});
add('E5c', 'Øy 6x6: 2540-vegg 3 m med lav vegg 1090 i T midt på', EXH, () => {
  let v = createVariant('A', { width: 6, depth: 6, type: 'island' });
  v = paintWalls(v, [1, 2], [4, 2]);
  v = paintWalls(v, [4, 2], [4, 5]);
  const low = wallId(v, [4, 2], [4, 5])!;
  return setWallTop(v, low, 1090, RULES);
});
for (const [id, to, top] of [
  ['E5d', [4, 3], 1090],
  ['E5e', [4, 3.5], 1090],
  ['E5f', [4, 2.25], 0],
  ['E5g', [4, 3], 2040],
] as const)
  add(id, `Øy 6x6: 2540-vegg 3 m + ben til ${to} ${top || 'standard'}`, EXH, () => {
    let v = createVariant('A', { width: 6, depth: 6, type: 'island' });
    v = paintWalls(v, [1, 2], [4, 2]);
    v = paintWalls(v, [4, 2], to as Point);
    const w = wallId(v, [4, 2], to as Point)!;
    return top ? setWallTop(v, w, top, RULES) : v;
  });
// E6 Øy 10x8: tekstil-Bakrom (4 tekstilvegger + tekstildør), høy fri tekstil 4040, engangsteppe
add('E6', 'Øy 10×8 tekstilrom m/dør, høy tekstil 4040, engangsteppe', EXH, () => {
  let v = createVariant('A', { width: 10, depth: 8, type: 'island' });
  v = free(v, [1, 1], [4, 1]);
  v = free(v, [4, 1], [4, 4]);
  v = free(v, [4, 4], [1, 4]);
  v = free(v, [1, 4], [1, 1]);
  v = ok(placeTextileDoor(v, RULES, v.textiles[2].id, [2.5, 4]), 'tdoor').v;
  v = free(v, [6, 5], [10 - 1, 5]);
  const t = v.textiles.at(-1)!;
  v = { ...v, textiles: v.textiles.map((x) => (x.id === t.id ? { ...x, height: 4.04 } : x)) };
  v = fillFloor(v, '5920', { width: 2, rates: DEFAULT_PRICING.carpet });
  return v;
});

// E7 Hjørne 5x3 arrangør betaler: utstiller hever en standvegg, hylle og tekstil på arrangørvegg, print på arrangørvegg
add('E7', 'Hjørne 5×3 arrangør, hevet standvegg, hylle+tekstil+print på standvegg', ORG, () => {
  let v = createVariant('A', { width: 5, depth: 3, type: 'corner', cornerSide: 'right' });
  v = setWallTop(v, 'side-back', 3080, RULES);
  const left = v.walls.find((w) => w.id === 'side-left')!;
  v = addShelfRow(v, RULES, left.id, 0, 1, -1).v;
  v = ok(addTextileSpan(v, RULES, 'side-back', 1, 0, 3), 'textile').v;
  v = printWall(v, RULES, 'side-back', 1, 'motiv', 1);
  return v;
});

// E8 Rekke 4x3 arrangør, Bakrom (Flex) bak til høyre med forheng; standard takdrager
add('E8', 'Rekke 4×3 arrangør, Bakrom m/forheng', ORG, () => {
  const v = createVariant('A', { width: 4, depth: 3, type: 'row' });
  return ok(addRoom(v, { x: 2, y: 0, w: 2, d: 1 }, { side: RECT_SIDE.front, product: CURTAIN }, 'bk'), 'room');
});

// E9 Øy 6x6 uten takdrager: frittstående innervegg med dør i midten (Flex dør i fri vegg)
add('E9', 'Øy 6×6, fri Flex-vegg 4 m med dør', EXH, () => {
  let v = createVariant('A', { width: 6, depth: 6, type: 'island' });
  v = paintWalls(v, [1, 3], [5, 3]);
  const w = wallId(v, [1, 3], [5, 3])!;
  // The door stands in the wall's line, whatever its id
  void w;
  return { ...v, doors: [{ id: 'd1', from: [2, 3], to: [3, 3], product: DOOR }] };
});

// E10 Hjørne 4x3 utstiller, rabatt 10 %
add('E10', 'Hjørne 4×3 utstiller, 10 % rabatt + fri linje', EXH, () => ({
  ...createVariant('A', { width: 4, depth: 3, type: 'corner', cornerSide: 'right' }),
  discount: { kind: 'pct', value: 10 },
  loose: [{ id: 'l1', name: 'Catering', qty: 1, price: 2000 }],
  counted: [
    { product: '7010', qty: 2 },
    { product: '7100', qty: 4 },
  ],
}));

add('E11', 'Rekke 4×3 arrangør, takdrager valgt bort', ORG, () => ({ ...createVariant('A', { width: 4, depth: 3, type: 'row' }), noBeams: true }));
add('E12', 'Hjørne 6×4 utstiller, Bakrom m/dør, romvegg m/dør hevet 3080', EXH, () => {
  let v = createVariant('A', { width: 6, depth: 4, type: 'corner', cornerSide: 'right' });
  v = ok(addRoom(v, { x: 0, y: 0, w: 2, d: 2 }, { side: RECT_SIDE.front, product: DOOR }, 'bk'), 'room');
  const front = v.walls.find((w) => w.from[1] === 2 && w.to[1] === 2)!;
  return setWallTop(v, front.id, 3080, RULES);
});
add('E13', 'Rekke 6×3 utstiller, høy tekstil 4040 på bakvegg (ikke hevet)', EXH, () => {
  let v = createVariant('A', { width: 6, depth: 3, type: 'row' });
  v = ok(addTextileSpan(v, RULES, 'side-back', 1, 1, 5), 'textile').v;
  return { ...v, textiles: v.textiles.map((t) => ({ ...t, height: 4.04 })) };
});
add('E14', 'Øy 8×6: tekstil-T, sider hvit/kundens/ingen', EXH, () => {
  let v = createVariant('A', { width: 8, depth: 6, type: 'island' });
  v = free(v, [1, 2], [7, 2]);
  v = { ...v, textiles: v.textiles.map((t) => ({ ...t, a: { fill: 'white' as const }, b: { fill: 'reuse' as const } })) };
  v = free(v, [4, 2], [4, 5]);
  return v;
});
add('E15', 'Øy 8×6: fri tekstil 3 m + 6560 inntil på innsats', EXH, () => {
  let v = createVariant('A', { width: 8, depth: 6, type: 'island' });
  v = free(v, [1, 2], [4, 2]);
  return { ...v, objects: [{ kind: 'furniture' as const, id: 'b1', product: '6560', x: 1.6, y: 2.3, rot: 0, inserts: true }] };
});
add('E3b', 'Disk 2 m uten ramme (sammenlign E3c)', EXH, () => ({
  ...createVariant('A', { width: 8, depth: 6, type: 'island' }),
  objects: [{ kind: 'podium' as const, id: 'c1', product: '6571', x: 4, y: 4, rot: 0, sections: straightCounter(2000) }],
}));
add('E3c', 'Disk 2 m med ramme foran', EXH, () => {
  let v: Variant = {
    ...createVariant('A', { width: 8, depth: 6, type: 'island' }),
    objects: [{ kind: 'podium' as const, id: 'c1', product: '6571', x: 4, y: 4, rot: 0, sections: straightCounter(2000) }],
  };
  const side = counterSides(v.objects[0]).find((s) => s.axis === 'z' && s.out === 1)!;
  return ok(addCounterTextile(v, 'c1', side), 'ct').v;
});

/** The reference stand with this id. */
export const example = (id: string): Example => {
  const e = EXAMPLES.find((x) => x.id === id);
  if (!e) throw new Error(`Ingen referansestand ${id}`);
  return e;
};
