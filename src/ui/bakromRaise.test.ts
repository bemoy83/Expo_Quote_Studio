// Byggeregler N1, X20, S9, X14 (Bjørn 16.12.2026): a bakrom's side wall raised beside its textile door, as drawn.
import { expect, it } from 'vitest';
import { DEFAULT_CATALOG } from '../catalog/defaultCatalog';
import { calc } from '../calc/calc';
import { placeTextileDoor } from '../domain/textile/door';
import { setTextileSize } from '../domain/textile/edit';
import type { Variant } from '../domain/types';
import { createVariant } from '../domain/variant';
import { RULES } from '../rules/rules';
import { settle } from './edits';

it('a raised bakrom side wall, in T with the frame on the stand wall and in a corner with the door, gets no 194 of its own and no wire', () => {
  const corner = createVariant('A', { width: 6, depth: 5, type: 'corner', cornerSide: 'right' });
  // Textile on both stand walls, the bakrom's side wall from the left one to the door, the door back to the back wall
  const v0: Variant = {
    ...corner,
    textiles: [
      { id: 't1', from: [0.04, 0.04], to: [5.985, 0.04] },
      { id: 't2', from: [0.04, 0.04], to: [0.04, 4.985] },
      { id: 's', from: [0, 1], to: [1, 1], b: { fill: 'none' } },
      { id: 'd', from: [1, 1], to: [1, 0] },
    ],
  };
  const r = placeTextileDoor(v0, RULES, 'd', [1, 0.5], 'metre', [1.5, 0.5]);
  if ('error' in r) throw new Error(r.error.kode);
  const v = settle(r.v, () => 1);
  const raised = settle(setTextileSize(v, RULES, 's', { height: 3.04 }), () => 1);
  // N1 leaves the lager's inside toward the back neighbour without textile (X20), so the door needs no 194 (M7)
  expect(raised.textiles.find((t) => t.id === 's')?.b).toEqual({ fill: 'none' });
  const P = calc(raised, RULES, DEFAULT_CATALOG, { payer: 'utstiller', ral: '9010' }).production;
  expect(P.textilePosts.some((p) => p.H === 3040)).toBe(false);
  // Held by the T and the door's corner: no foot plate, so no wire in its place (S9)
  expect(P.free.find((f) => f.textileId === 's')).toMatchObject({ top: 3040, supports: [] });
  expect(P.textileWires).toEqual([]);
});
