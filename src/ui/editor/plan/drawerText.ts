// The drawers' words shared by more than one drawer, and the text style of their drawings (in metres of the drawing).
import type { Motif, Room } from '../../../domain/types';
import type { DoorAt } from '../../../domain/textile/door';
import { roomName } from '../../../domain/rooms';
import { INK_MUTED } from '../../colors';

export const TXT = { font: '500 0.11px var(--font-ui)', fill: INK_MUTED, pointerEvents: 'none' as const };

/**
 * The hint line across the bottom of a drawer: its parts joined by « · », the empty ones left out. A reason or what a
 * choice means goes first, so the settings column never needs a line of its own and stands still (docs/pille-og-skuff.md, Skuffen).
 */
export const hintLine = (...parts: (string | null | undefined | false)[]): string => parts.filter(Boolean).join(' · ');

/** What «Kundens» duk means, in the hint of the wall drawer and of a free-standing textile wall. */
export const REUSE_NOTE = 'Kunden har duken fra før, i samme størrelse: bare montering';

/** What Profilering says beside its title: the motif print and decals lay, or that there is none yet. */
export const motifAside = (m: Motif | undefined) => (m ? `motiv ${m.name}` : 'last opp et motiv');

/** Where a direction in the plan points, as people say it. */
export function toward([x, y]: readonly [number, number]): string {
  if (y < -0.5) return 'bakover';
  if (y > 0.5) return 'mot fronten';
  return x < 0 ? 'mot venstre' : 'mot høyre';
}

/** Where a textile door stands (X21), as its pill and drawer say it: its room, in a textile wall, or alone. */
export function textileDoorWhere(room: { at: { room: Room } } | undefined, d: Pick<DoorAt, 'jambs'>): string {
  return room ? roomName(room.at.room) : d.jambs.length ? 'I tekstilvegg' : 'Frittstående';
}

/** What removing a textile door does (X21): between two textile walls the opening fills with textile again. */
export const textileDoorRemove = (d: Pick<DoorAt, 'jambs'>) => (d.jambs.length === 2 ? 'Gjør om til tekstilvegg (Delete)' : 'Fjern døren (Delete)');
