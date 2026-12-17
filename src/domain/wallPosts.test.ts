// Byggeregler V18, V21, V23: one post count (motor 2): the highest module at a point decides, a takdrager makes it whole.
import { describe, expect, it } from 'vitest';
import { paintWalls } from './edit';
import { setWallTop } from './raise';
import { createVariant } from './variant';
import { builtModules, lowPostsIn, raisedPostsIn, wallPosts } from './walls';
import { RULES } from '../rules/rules';

const island = createVariant('A', { width: 6, depth: 6, type: 'island' });
const low = paintWalls(island, [1, 2], [4, 2], undefined, 1090);
const both = paintWalls(low, [4, 2], [4, 4]);

describe('one post count', () => {
  it('a lav vegg alone stands on its own shorter posts', () => {
    expect(lowPostsIn(wallPosts(builtModules(low))).map((p) => p.post)).toEqual([1040, 1040, 1040, 1040]);
  });

  it('where a standard wall meets it, the post is the standard one (V21, V23)', () => {
    const posts = wallPosts(builtModules(both));
    expect(posts.get('4,2')?.post).toBe(2490);
    expect(lowPostsIn(posts)).toHaveLength(3);
  });

  it('a takdrager ending on a lav vegg post makes it whole (V23)', () => {
    const posts = wallPosts(builtModules(low), [[1, 2]]);
    expect(posts.get('1,2')?.post).toBe(2490);
    expect(lowPostsIn(posts)).toHaveLength(3);
  });

  it('a raised wall: a 94 joined on each post, the higher at a step (V18, V21)', () => {
    const up = setWallTop(both, both.walls.at(-1)!.id, 3080, RULES);
    const raised = raisedPostsIn(wallPosts(builtModules(up)));
    expect(raised.map((p) => [p.at, p.raise])).toEqual([
      [[4, 2], 540],
      [[4, 3], 540],
      [[4, 4], 540],
    ]);
  });
});
