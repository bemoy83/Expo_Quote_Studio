// What the counters of a variant stand among (Byggeregel K10, K23) and what lies on its floor (F2), as the calc builds it:
// every post of its walls and takdrager, every foot plate, and the floor. The furniture checks and the place context ask
// for it on every move, so it is kept while it is unchanged: a drag moves only objects, so the walls, beams, textiles and
// stand stay the same arrays and nothing is counted again.
import type { Catalog } from '../catalog/types';
import type { PlanRect } from '../domain/counters';
import { openingsOf } from '../domain/doorList';
import { counterTextiles } from '../domain/textile/mounts';
import type { Point, Variant } from '../domain/types';
import { DEFAULT_STAND_WALLS } from '../domain/variant';
import type { PricingData } from '../pricing/data';
import type { Rules } from '../rules/rules';
import { calcContext } from './context';
import type { Floor } from './footPlates';

export interface StandsOn {
  posts: readonly Point[];
  plates: readonly PlanRect[];
  floor: Floor;
}

const cache = new WeakMap<Variant['walls'], { keys: unknown[]; built: StandsOn }>();

/** The posts, foot plates and floor of `v` without its furniture. A frame on a counter (K24) stands on nothing of its
 *  own: left out, as the counters are. */
export function standsOn(v: Variant, rules: Rules, catalog: Catalog, pricing: PricingData): StandsOn {
  const onCounter = counterTextiles(v);
  const keys = [v.stand, v.innerBeams, v.noBeams, v.textiles, onCounter.map((t) => t.id).join(), openingsOf(v), rules, catalog, pricing];
  const hit = cache.get(v.walls);
  if (hit && hit.keys.every((k, i) => k === keys[i])) return hit.built;
  const off = new Set(onCounter.map((t) => t.id));
  const c = calcContext({ ...v, objects: [], textiles: v.textiles.filter((t) => !off.has(t.id)) }, rules, catalog, DEFAULT_STAND_WALLS, pricing);
  const built = { posts: [...c.allPosts.values()], plates: c.plates, floor: c.floor };
  cache.set(v.walls, { keys, built });
  return built;
}
