// The counter build cache (domain/counterShape.ts): built once per shape, and never growing past the counters there are.
import { describe, expect, it } from 'vitest';
import { counterBuildOf, RECENT_MAX, recentBuilds } from './counterShape';
import type { CounterSection } from './types';

const one = (w: number): CounterSection[] => [{ x: [0, w], z: [0, 500], h: 1040 }];

describe('counterBuildOf cache', () => {
  it('the same sections give the same build without building again', () => {
    const s = one(1000);
    expect(counterBuildOf({ sections: s })).toBe(counterBuildOf({ sections: s }));
  });

  it('a new list with the same shape gives an equal build (by content), a changed shape another', () => {
    const a = counterBuildOf({ sections: one(1500) });
    expect(counterBuildOf({ sections: one(1500) })).toEqual(a);
    expect(counterBuildOf({ sections: one(2000) }).length).toBeGreaterThan(a.length);
  });

  it('shapes kept by content stop at RECENT_MAX: drawing many counters does not keep every one', () => {
    for (let i = 0; i < RECENT_MAX + 20; i++) counterBuildOf({ sections: one(500 + i * 10) });
    expect(recentBuilds()).toBe(RECENT_MAX);
  });
});
