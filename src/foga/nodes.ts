// The node of an assembly (plan step 3c, Bjørn 8.12.2026): the profile standing where spans meet. Which profile it is
// is physics first: it needs a Flex channel toward every span it joins, read off the profile's cross-section
// (foga/profiles.ts). Among the profiles that can, the product picks for looks and use: a counter the fewest channels,
// so its faces out are smooth (92L in a corner, 93 in a T, 94 where four meet); a wall always the 94, so shelves and
// more can be hung on any face (Byggeregler K8, V2).
import { channelsOf, OUTLINES, type ProfileName, type ProfileSide } from './profiles';

/** A way out of a node in the plan, a unit step along x or along the other axis. */
export type NodeDir = readonly [number, number];

const SIDE_DIR: Record<ProfileSide, NodeDir> = { x0: [-1, 0], x1: [1, 0], y0: [0, -1], y1: [0, 1] };

/** A profile standing in a node, turned `turns` quarter turns (counter-clockwise) from how its outline is drawn. */
export interface NodeFit {
  profile: ProfileName;
  turns: number;
}

/** A way in the plan turned `n` quarter turns, as a node's outline is turned (`NodeFit.turns`). */
export const turned = ([x, y]: NodeDir, n: number): NodeDir => (n % 4 === 0 ? [x, y] : turned([-y || 0, x], n - 1));
const same = (a: NodeDir, b: NodeDir) => a[0] === b[0] && a[1] === b[1];

/** The ways out a profile has a Flex channel toward, turned `turns` quarter turns. */
export const channelDirs = (profile: ProfileName, turns = 0): NodeDir[] =>
  channelsOf(profile)
    .filter((c) => c.kind === 'flex')
    .map((c) => turned(SIDE_DIR[c.side], turns));

/**
 * The first of `choices` (the product's, in its order of preference) with a Flex channel toward every way in `dirs`,
 * and how it is turned. Throws when none can: the product offers no profile for that node.
 */
export function nodeFor(dirs: readonly NodeDir[], choices: readonly ProfileName[]): NodeFit {
  for (const profile of choices)
    for (let turns = 0; turns < 4; turns++) {
      const has = channelDirs(profile, turns);
      if (dirs.every((d) => has.some((h) => same(h, d)))) return { profile, turns };
    }
  throw new Error(`Ingen av ${choices.join(', ')} har kanal mot ${dirs.map((d) => d.join(',')).join(' · ')}`);
}

/** The corner node of a product: two ways at a right angle. */
export const cornerNode = (choices: readonly ProfileName[]) =>
  nodeFor(
    [
      [1, 0],
      [0, 1],
    ],
    choices,
  ).profile;

/**
 * The node point of a profile, mm in its outline's coordinates (plan step 7): where the centre lines of its Flex
 * channels cross, the line the spans it joins run on. Along an axis no channel crosses (a 92 has channels on two
 * opposite faces only), the middle of the profile.
 */
export function nodePoint(profile: ProfileName): readonly [number, number] {
  const pts = OUTLINES[profile] as readonly (readonly number[])[];
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const flex = channelsOf(profile).filter((c) => c.kind === 'flex');
  // A channel on a y face lies at `at` along x, and the other way round
  const along = (sides: readonly ProfileSide[], lo: number, hi: number) => {
    const at = flex.filter((c) => sides.includes(c.side)).map((c) => c.at);
    return at.length ? lo + at[0] : (lo + hi) / 2;
  };
  return [along(['y0', 'y1'], Math.min(...xs), Math.max(...xs)), along(['x0', 'x1'], Math.min(...ys), Math.max(...ys))];
}

/**
 * From a node's point to its face in the way `d` (plan), mm: where a span joining it that way ends, or its outer face
 * where it joins nothing. The 94 reaches 20 every way; a 92L in a counter's corner 20 toward each rail and 10 out; a
 * 92LTX 37 toward its frames.
 */
export function nodeReach(fit: NodeFit, d: NodeDir): number {
  const pts = OUTLINES[fit.profile] as readonly (readonly number[])[];
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [px, py] = nodePoint(fit.profile);
  // The way in the outline's own coordinates: turned back
  const [ox, oy] = turned(d, (4 - (fit.turns % 4)) % 4);
  if (ox > 0) return Math.max(...xs) - px;
  if (ox < 0) return px - Math.min(...xs);
  if (oy > 0) return Math.max(...ys) - py;
  return py - Math.min(...ys);
}

/** A span from node `a` to node `b`, `cc` mm apart along the way `d` (from a to b): what is left between their faces, mm. */
export const spanBetween = (cc: number, a: NodeFit, b: NodeFit = a, d: NodeDir = [1, 0]) => cc - nodeReach(a, d) - nodeReach(b, [-d[0] || 0, -d[1] || 0]);
