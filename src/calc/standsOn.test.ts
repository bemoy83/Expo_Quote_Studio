// What the counters stand among (calc/standsOn.ts, Byggeregel K10, K23, K24, F2).
import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG } from '../catalog/defaultCatalog';
import { counterTextiles } from '../domain/textile/mounts';
import { DEFAULT_STAND_WALLS } from '../domain/variant';
import { DEFAULT_PRICING } from '../pricing/data';
import { RULES } from '../rules/rules';
import { example } from '../test/examples';
import { calcContext } from './context';
import { standsOn } from './standsOn';

const on = (v: Parameters<typeof standsOn>[0]) => standsOn(v, RULES, DEFAULT_CATALOG, DEFAULT_PRICING);

describe('standsOn', () => {
  it('the posts, foot plates and floor of the stand without its furniture, as the calc builds them', () => {
    const v = example('E1').v();
    const c = calcContext({ ...v, objects: [] }, RULES, DEFAULT_CATALOG, DEFAULT_STAND_WALLS, DEFAULT_PRICING);
    expect(on(v)).toEqual({ posts: [...c.allPosts.values()], plates: c.plates, floor: c.floor });
  });

  it('leaves a frame on a counter out: it stands on nothing of its own (K24)', () => {
    const v = example('E3c').v();
    expect(counterTextiles(v)).toHaveLength(1);
    const without = { ...v, objects: [], textiles: v.textiles.filter((t) => !counterTextiles(v).includes(t)) };
    const c = calcContext(without, RULES, DEFAULT_CATALOG, DEFAULT_STAND_WALLS, DEFAULT_PRICING);
    expect(on(v).plates).toEqual(c.plates);
  });

  it('is counted once while only the furniture moves', () => {
    const v = example('E1').v();
    const a = on(v);
    expect(on({ ...v, objects: v.objects.map((o) => ({ ...o, x: o.x + 0.5 })) })).toBe(a);
    expect(on({ ...v, stand: { ...v.stand } })).not.toBe(a);
  });
});
