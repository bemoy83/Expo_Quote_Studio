// The profile library (Bjørn 8.12.2026, «Plan: Foga-bibliotek og robust motor», step 1): what a Foga profile IS, the
// same whatever it is built into. A 92 is a 92 in a wall, a counter or a fence: its cross-section, and from it the sides
// it has a channel on. Flex and Fabric share one channel shape, which is why they couple (Bjørn 8.12.2026); the centre
// tube is not a channel but the seat of the couplings, the foot and the mitre (600, 700, 617, 795). The outline is the
// outer edge in mm, measured from Bjørn's STL files (docs/foga-system.md, «Tverrsnitt»); the inner chambers never show.
// The channels are read off it: an opening inside a side 9 mm wide is a Flex channel, 4 mm a textile groove; one at the
// end of a side is a notch (fals) or the room under a flange.

/** The one Flex channel (also on the Fabric profiles): its opening, its depth from the face and the lips either side, mm. */
export const FLEX_CHANNEL = { open: 9, depth: 10, lip: 3 } as const;
/** The textile groove the silicone edge of a fabric is pressed into (43TX, 92LTX), mm. */
export const TEXTILE_GROOVE = { open: 4, depth: 14 } as const;

export const OUTLINES = {
  '94': [
    [40, 24.5],
    [40, 30],
    [30, 30],
    [30, 40],
    [24.5, 40],
    [24.5, 37],
    [28.5, 37],
    [28.5, 30],
    [11.5, 30],
    [11.5, 37],
    [15.5, 37],
    [15.5, 40],
    [10, 40],
    [10, 30],
    [0, 30],
    [0, 24.5],
    [3, 24.5],
    [3, 28.5],
    [10, 28.5],
    [10, 11.5],
    [3, 11.5],
    [3, 15.5],
    [0, 15.5],
    [0, 10],
    [10, 10],
    [10, 0],
    [15.5, 0],
    [15.5, 3],
    [11.5, 3],
    [11.5, 10],
    [28.5, 10],
    [28.5, 3],
    [24.5, 3],
    [24.5, 0],
    [30, 0],
    [30, 10],
    [40, 10],
    [40, 15.5],
    [37, 15.5],
    [37, 11.5],
    [30, 11.5],
    [30, 28.5],
    [37, 28.5],
    [37, 24.5],
  ],
  // 194 (Bjørn's STL 8.12.2026, Byggeregel X23): as 94, a Flex channel in the middle of each side, but whole flat faces
  // with no notch at the corners, so a 43TX lies flat against it
  '194': [
    [0, 0],
    [15.5, 0],
    [15.5, 3],
    [10.5, 3],
    [10.5, 9],
    [11.5, 10],
    [28.5, 10],
    [29.5, 9],
    [29.5, 3],
    [24.5, 3],
    [24.5, 0],
    [40, 0],
    [40, 15.5],
    [37, 15.5],
    [37, 10.5],
    [31, 10.5],
    [30, 11.5],
    [30, 28.5],
    [31, 29.5],
    [37, 29.5],
    [37, 24.5],
    [40, 24.5],
    [40, 40],
    [24.5, 40],
    [24.5, 37],
    [29.5, 37],
    [29.5, 31],
    [28.5, 30],
    [11.5, 30],
    [10.5, 31],
    [10.5, 37],
    [15.5, 37],
    [15.5, 40],
    [0, 40],
    [0, 24.5],
    [3, 24.5],
    [3, 29.5],
    [9, 29.5],
    [10, 28.5],
    [10, 11.5],
    [9, 10.5],
    [3, 10.5],
    [3, 15.5],
    [0, 15.5],
  ],
  // 01 (Bjørn's STL 10.11.2026): the 91 section only 11,5 high, one channel, closed back. The takdrager hooks
  '01': [
    [18.5, 10],
    [18.5, 3],
    [14.5, 3],
    [14.5, 0],
    [20, 0],
    [20, 11.5],
    [0, 11.5],
    [0, 0],
    [5.5, 0],
    [5.5, 3],
    [1.5, 3],
    [1.5, 10],
  ],
  '91': [
    [18.5, 10],
    [18.5, 3],
    [14.5, 3],
    [14.5, 0],
    [20, 0],
    [20, 30],
    [0, 30],
    [0, 0],
    [5.5, 0],
    [5.5, 3],
    [1.5, 3],
    [1.5, 10],
  ],
  '92': [
    [14.5, 0],
    [20, 0],
    [20, 40],
    [14.5, 40],
    [14.5, 37],
    [18.5, 37],
    [18.5, 30],
    [1.5, 30],
    [1.5, 37],
    [5.5, 37],
    [5.5, 40],
    [0, 40],
    [0, 0],
    [5.5, 0],
    [5.5, 3],
    [1.5, 3],
    [1.5, 10],
    [18.5, 10],
    [18.5, 3],
    [14.5, 3],
  ],
  '43TX': [
    [40, 5.5],
    [40, 15.5],
    [37, 15.5],
    [37, 11.5],
    [35, 11.5],
    [35, 10],
    [38.5, 10],
    [38.5, 7],
    [30, 7],
    [30, 28.5],
    [37, 28.5],
    [37, 24.5],
    [40, 24.5],
    [40, 40],
    [24.5, 40],
    [24.5, 37],
    [28.5, 37],
    [28.5, 30],
    [11.5, 30],
    [11.5, 37],
    [15.5, 37],
    [15.5, 40],
    [0, 40],
    [0, 24.5],
    [3, 24.5],
    [3, 28.5],
    [10, 28.5],
    [10, 7],
    [1.5, 7],
    [1.5, 10],
    [5, 10],
    [5, 11.5],
    [3, 11.5],
    [3, 15.5],
    [0, 15.5],
    [0, 5.5],
    [14, 5.5],
    [14, 1.5],
    [0, 1.5],
    [0, 0],
    [40, 0],
    [40, 1.5],
    [26, 1.5],
    [26, 5.5],
  ],
  '92LTX': [
    [53.9, 32.5],
    [53.9, 28.5],
    [46.9, 28.5],
    [46.9, 45.5],
    [53.9, 45.5],
    [53.9, 41.5],
    [56.9, 41.5],
    [56.9, 47],
    [19.4, 47],
    [9.5, 56.9],
    [8.1, 55.5],
    [13.7, 49.8],
    [18, 45.6],
    [15.2, 42.8],
    [9.5, 48.4],
    [5.3, 52.7],
    [4.2, 51.6],
    [9.9, 46],
    [14.1, 41.7],
    [11.3, 38.9],
    [5.7, 44.6],
    [1.4, 48.8],
    [0, 47.4],
    [9.9, 37.5],
    [9.9, 0],
    [15.4, 0],
    [15.4, 3],
    [11.4, 3],
    [11.4, 10],
    [28.4, 10],
    [28.4, 3],
    [24.4, 3],
    [24.4, 0],
    [29.9, 0],
    [29.9, 10],
    [39.9, 10],
    [39.9, 11.5],
    [25.9, 11.5],
    [25.9, 15.5],
    [41.4, 15.5],
    [41.4, 31],
    [45.4, 31],
    [45.4, 17],
    [46.9, 17],
    [46.9, 27],
    [56.9, 27],
    [56.9, 32.5],
  ],
  '90': [
    [0, 0],
    [20, 0],
    [20, 20],
    [0, 20],
  ],
  // Shelf brackets 91F and 91FF (Bjørn's STL 8.11.2026): the 91 body 20 × 30, channel down, and a 1,5 mm flange the
  // board lies on, 15 mm out to one side or both
  '91F': [
    [16.5, 10],
    [33.5, 10],
    [33.5, 3],
    [29.5, 3],
    [29.5, 0],
    [35, 0],
    [35, 30],
    [15, 30],
    [15, 10.5],
    [0, 10.5],
    [0, 9],
    [15, 9],
    [15, 0],
    [20.5, 0],
    [20.5, 3],
    [16.5, 3],
  ],
  '91FF': [
    [16.5, 10],
    [33.5, 10],
    [33.5, 3],
    [29.5, 3],
    [29.5, 0],
    [35, 0],
    [35, 9],
    [50, 9],
    [50, 10.5],
    [35, 10.5],
    [35, 30],
    [15, 30],
    [15, 10.5],
    [0, 10.5],
    [0, 9],
    [15, 9],
    [15, 0],
    [20.5, 0],
    [20.5, 3],
    [16.5, 3],
  ],
  // Counter profiles (Bjørn's STL 11.11.2026, Byggeregel K2, K3). 92L: 30 × 30, closed outer faces x = 0 and y = 30,
  // a channel on each inner face. 93: the 92 body 20 × 40 (channel both ends) and a channel on its 40 side at x = 30,
  // between two 10 × 10 notches (the counter's top and shelf lie in them); closed face x = 0
  '92L': [
    [20, 11.5],
    [20, 28.5],
    [27, 28.5],
    [27, 24.5],
    [30, 24.5],
    [30, 30],
    [0, 30],
    [0, 0],
    [5.5, 0],
    [5.5, 3],
    [1.5, 3],
    [1.5, 10],
    [18.5, 10],
    [18.5, 3],
    [14.5, 3],
    [14.5, 0],
    [20, 0],
    [20, 10],
    [30, 10],
    [30, 15.5],
    [27, 15.5],
    [27, 11.5],
  ],
  '93': [
    [20, 11.5],
    [20, 28.5],
    [27, 28.5],
    [27, 24.5],
    [30, 24.5],
    [30, 30],
    [20, 30],
    [20, 40],
    [14.5, 40],
    [14.5, 37],
    [18.5, 37],
    [18.5, 30],
    [1.5, 30],
    [1.5, 37],
    [5.5, 37],
    [5.5, 40],
    [0, 40],
    [0, 0],
    [5.5, 0],
    [5.5, 3],
    [1.5, 3],
    [1.5, 10],
    [18.5, 10],
    [18.5, 3],
    [14.5, 3],
    [14.5, 0],
    [20, 0],
    [20, 10],
    [30, 10],
    [30, 15.5],
    [27, 15.5],
    [27, 11.5],
  ],
  '292': [
    [20, 0],
    [20, 80],
    [14.5, 80],
    [14.5, 77],
    [18.5, 77],
    [18.5, 70],
    [1.5, 70],
    [1.5, 77],
    [5.5, 77],
    [5.5, 80],
    [0, 80],
    [0, 0],
    [5.5, 0],
    [5.5, 3],
    [1.5, 3],
    [1.5, 10],
    [18.5, 10],
    [18.5, 3],
    [14.5, 3],
    [14.5, 0],
  ],
} as const;

export type ProfileName = keyof typeof OUTLINES;

/** A side of the outline: x0 / x1 the faces at its least and greatest x, y0 / y1 the same for y. */
export type ProfileSide = 'x0' | 'x1' | 'y0' | 'y1';

export interface ProfileChannel {
  kind: 'flex' | 'textile';
  side: ProfileSide;
  /** The middle of its opening along the side, mm from the outline's corner. */
  at: number;
}

/** Textile grooves the reading cannot find (Bjørn 8.12.2026): 92LTX's four lie off its sides, two in the bevelled outer
 *  corner and two in the inner corner. */
const UNSEEN: Partial<Record<ProfileName, number>> = { '92LTX': 4 };

/** Width and height of a profile's outline, mm. */
export function profileSize(name: ProfileName): { w: number; h: number } {
  const pts = OUTLINES[name] as readonly (readonly number[])[];
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}

const near = (a: number, b: number) => Math.abs(a - b) < 0.6;

/** The channels and textile grooves on a profile's outline, read off its openings (see the head of this file). */
export function channelsOf(name: ProfileName): ProfileChannel[] {
  const pts = OUTLINES[name] as readonly (readonly number[])[];
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const box = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  const out: ProfileChannel[] = [];
  for (const side of ['y0', 'y1', 'x0', 'x1'] as const) {
    // Along a y side the outline runs in x, and the other way round
    const [k, t] = side[0] === 'y' ? [1, 0] : [0, 1];
    const c = box[side];
    const [lo, hi] = t === 0 ? [box.x0, box.x1] : [box.y0, box.y1];
    const covered = pts
      .map((a, i) => [a, pts[(i + 1) % pts.length]] as const)
      .filter(([a, b]) => Math.abs(a[k] - c) < 0.01 && Math.abs(b[k] - c) < 0.01)
      .map(([a, b]) => [Math.min(a[t], b[t]), Math.max(a[t], b[t])] as const)
      .sort((a, b) => a[0] - b[0]);
    let at = lo;
    for (const [a, b] of [...covered, [hi, hi] as const]) {
      // An opening with the face on both sides of it: a channel or groove; at the end of a side, a notch
      if (a - at > 0.5 && at > lo + 0.01 && a < hi - 0.01) {
        const w = a - at;
        const kind = near(w, FLEX_CHANNEL.open) ? 'flex' : near(w, TEXTILE_GROOVE.open) ? 'textile' : null;
        if (kind) out.push({ kind, side, at: Math.round(((at + a) / 2 - lo) * 10) / 10 });
      }
      at = Math.max(at, b);
    }
  }
  return out;
}

/** How many Flex channels and textile grooves a profile has, the ones the outline cannot show included. */
export function channelCount(name: ProfileName): { flex: number; textile: number } {
  const cs = channelsOf(name);
  return { flex: cs.filter((c) => c.kind === 'flex').length, textile: cs.filter((c) => c.kind === 'textile').length + (UNSEEN[name] ?? 0) };
}

/** How tall a rail stands in a wall or a counter, mm: the long side of its outline (92 40, 91 30, 93 40, 292 80). */
export const railHeight = (name: ProfileName) => Math.max(profileSize(name).w, profileSize(name).h);
/** How deep a profile is across, mm: the short side of its outline (92 20, 93 30, 94 40, 92L 30). */
export const railDepth = (name: ProfileName) => Math.min(profileSize(name).w, profileSize(name).h);

/** The top of the flange a shelf board lies on (91F, 91FF): the outline's highest point at its outer end, mm. */
export function flangeTop(name: ProfileName): number {
  const pts = OUTLINES[name] as readonly (readonly number[])[];
  const x0 = Math.min(...pts.map((p) => p[0]));
  return Math.max(...pts.filter((p) => p[0] === x0).map((p) => p[1]));
}

/** How far a plate goes into a channel: to its bottom, less half the play it is cut with (Byggeregel V24), mm. */
export const plateInto = (play: number) => FLEX_CHANNEL.depth - play / 2;
