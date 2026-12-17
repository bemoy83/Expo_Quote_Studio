// Display names and short texts shared by several screens.
import type { KeyFigures } from '../calc/calc';
import { count, fmt } from './format';
import { EPS_EXACT } from '../domain/geom';

/** The stand's size, width × depth, in whole and half metres with decimal comma: «3,5 × 2,5 m». */
export const standSize = (s: { width: number; depth: number }) => `${fmt(s.width, 2)} × ${fmt(s.depth, 2)} m`;

export const TYPE_NAME = { row: 'Rekkestand', corner: 'Hjørnestand', end: 'Endestand', island: 'Øystand' } as const;

/** '2 lengder'. Posts are part of the takdrager, like the wall's: only the picking list counts them. */
export const beamSummary = (k: Pick<KeyFigures, 'beamLengths'>) => count(k.beamLengths, 'lengde', 'lengder');

/** What the organiser delivers, '' when nothing: 'standvegger 10 lm i hvit og takdrager 10 m'. */
export function fromOrganiser(k: Pick<KeyFigures, 'organiserWallLm' | 'organiserBeamLm'>, colour: string) {
  if (!k.organiserWallLm) return '';
  return `standvegger ${fmt(k.organiserWallLm, 2)} lm i ${colour.toLowerCase()}${k.organiserBeamLm ? ` og takdrager ${fmt(k.organiserBeamLm)} m` : ''}`;
}

/** Work order stand line: what the exhibitor builds, then what the organiser delivers:
 *  '1 lm vegg · fra arrangør: 8 lm standvegg, 8 m takdrager'. Posts are part of the wall and the takdrager, never a
 *  separate item in text: only the picking list counts them. 'uten takdrager' only when there are none at all. */
export function standScope(k: Pick<KeyFigures, 'wallLm' | 'organiserWallLm' | 'beamLm' | 'organiserBeamLm' | 'raisedLm'>) {
  const some = (n: number) => n > EPS_EXACT;
  const ownBeam = k.beamLm - k.organiserBeamLm;
  // A raise is the exhibitor's, also on the organiser's stand wall (Byggeregler V18, V22)
  const own = [
    `${fmt(k.wallLm - k.organiserWallLm, 2)} lm vegg`,
    ...(some(k.raisedLm ?? 0) ? [`${fmt(k.raisedLm!, 2)} lm hevet`] : []),
    ...(some(ownBeam) ? [`${fmt(ownBeam)} m takdrager`] : some(k.beamLm) ? [] : ['uten takdrager']),
  ];
  const theirs = [
    ...(some(k.organiserWallLm) ? [`${fmt(k.organiserWallLm, 2)} lm standvegg`] : []),
    ...(some(k.organiserBeamLm) ? [`${fmt(k.organiserBeamLm)} m takdrager`] : []),
  ];
  return [...own, ...(theirs.length ? [`fra arrangør: ${theirs.join(', ')}`] : [])].join(' · ');
}

export const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** '2 rammer' */
export const frameCount = (n: number) => count(n, 'ramme', 'rammer');
