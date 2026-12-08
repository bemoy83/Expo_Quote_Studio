// The coupling library (Bjørn 8.12.2026, «Plan: Foga-bibliotek og robust motor», step 2): what joins one profile to
// another, the same in a wall, a counter, a beam or a textile frame. A coupling sits in a seat of one part and locks
// into a seat of the other. The seats are the Flex channel (one shape for Flex and Fabric, foga/profiles.ts), the
// centre tube (and the chambers of a 292) at a profile's end, a hole drilled through, and the floor. How many a profile
// end takes is the profile's (its chambers), not the product's: a 92 takes one 600 at each end in a wall or a counter,
// a 292 two, one in each outer chamber.

/** Where a coupling sits or what it locks into. */
export type Seat = 'channel' | 'end' | 'tube' | 'through' | 'floor'

export interface Coupling {
  /** Where it sits in the part that carries it. */
  sits: Seat
  /** What it locks into on the part it joins. */
  locks: Seat
  /** What it is for, in a few words. */
  joins: string
}

/** The couplings the app builds with (Foga's own, foga/parts.ts, and the few that are not Foga's). */
export const COUPLINGS = {
  // A rail's end against a post or node: in the end's chamber, its adjustable head locks in the post's channel
  '600': { sits: 'end', locks: 'channel', joins: 'profilende mot kanal' },
  // In line in a channel, slid along across the joint (textile rail splice, Byggeregel X9)
  '604': { sits: 'channel', locks: 'channel', joins: 'to profiler i linje, i kanalen' },
  // In line through the centre tube (raise joint V18, textile rail splice X9, beam lift)
  '609': { sits: 'tube', locks: 'tube', joins: 'to profiler i linje, i midtrøret' },
  // Mitred frame corner, in the channels (Byggeregel X2)
  '617': { sits: 'channel', locks: 'channel', joins: 'gjæret hjørne, i kanalen' },
  '613': { sits: 'tube', locks: 'tube', joins: 'gjæret hjørne, i midtrøret' },
  // A textile frame to a post (InFrame, Byggeregel X19): channel of 43TX to channel of 94
  '520': { sits: 'channel', locks: 'channel', joins: 'ramme mot stolpe, kanal mot kanal' },
  // Nut slid into a channel, taking a through-bolt or a screw
  '505': { sits: 'channel', locks: 'through', joins: 'mutter M8 i kanal' },
  '503': { sits: 'channel', locks: 'through', joins: 'mutter M5 i kanal' },
  // Hinge for 40 mm profiles, in the channels of jamb and leaf (Byggeregel X21)
  '400': { sits: 'channel', locks: 'channel', joins: 'hengsel, kanal mot kanal' },
  // Foot: insert in the centre tube with a set screw to the floor; pin from a foot plate up into the centre tube
  '700': { sits: 'tube', locks: 'floor', joins: 'fotinnsats i midtrøret' },
  '795': { sits: 'floor', locks: 'tube', joins: 'stolpefeste fra fotplate i midtrøret' },
} as const satisfies Record<string, Coupling>

export type CouplingCode = keyof typeof COUPLINGS

/** The chambers at a profile's end that each take a coupling (600): one in the centre tube, two in a 292's outer
 *  chambers (measured 6.11.2026). A profile not here takes none: asking for its couplings is a mistake. */
const END_SEATS: Partial<Record<string, number>> = { '90': 1, '91': 1, '91F': 1, '91FF': 1, '92': 1, '93': 1, '94': 1, '292': 2 }

/** How many end couplings one end of `profile` takes. */
export function endSeats(profile: string): number {
  const n = END_SEATS[profile]
  if (n === undefined) throw new Error(`Profil ${profile} tar ingen kobling i enden`)
  return n
}
