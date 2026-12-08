// The node of an assembly (plan step 3c, Bjørn 8.12.2026): the profile standing where spans meet. Which profile it is
// is physics first: it needs a Flex channel toward every span it joins, read off the profile's cross-section
// (foga/profiles.ts). Among the profiles that can, the product picks for looks and use: a counter the fewest channels,
// so its faces out are smooth (92L in a corner, 93 in a T, 94 where four meet); a wall always the 94, so shelves and
// more can be hung on any face (Byggeregler K8, V2).
import { channelsOf, profileSize, type ProfileName, type ProfileSide } from './profiles';

/** A way out of a node in the plan, a unit step along x or along the other axis. */
export type NodeDir = readonly [number, number];

const SIDE_DIR: Record<ProfileSide, NodeDir> = { x0: [-1, 0], x1: [1, 0], y0: [0, -1], y1: [0, 1] };

/** A profile standing in a node, turned `turns` quarter turns (counter-clockwise) from how its outline is drawn. */
export interface NodeFit {
  profile: ProfileName;
  turns: number;
}

const turn = ([x, y]: NodeDir, n: number): NodeDir => (n % 4 === 0 ? [x, y] : turn([-y || 0, x], n - 1));
const same = (a: NodeDir, b: NodeDir) => a[0] === b[0] && a[1] === b[1];

/** The ways out a profile has a Flex channel toward, turned `turns` quarter turns. */
export const channelDirs = (profile: ProfileName, turns = 0): NodeDir[] =>
  channelsOf(profile)
    .filter((c) => c.kind === 'flex')
    .map((c) => turn(SIDE_DIR[c.side], turns));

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

/** From the middle of a square node to its face, where a span between two nodes ends, mm (94: 20). */
export const nodeHalf = (profile: ProfileName) => profileSize(profile).w / 2;

/** A span between two nodes `cc` mm apart, centre to centre: as long as what is left between their faces, mm. */
export const spanBetween = (cc: number, a: ProfileName, b: ProfileName = a) => cc - nodeHalf(a) - nodeHalf(b);
