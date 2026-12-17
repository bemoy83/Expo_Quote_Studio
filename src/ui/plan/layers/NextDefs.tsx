// The clip and mask of the floor's preview (PlanView, nextArea.ts): a clip path round the cells that change, where the
// next variant's floor is drawn dimmed, and a mask that hides the sketch's floor there.
import type { Box, FloorArea } from '../nextArea';

/** Far enough out to cover any plan with its margins, m. */
const FAR = 1000;

const rect = (b: Box, i: number, fill?: string) => <rect key={i} x={b.x0} y={b.y0} width={b.x1 - b.x0} height={b.y1 - b.y0} fill={fill} />;

export function NextDefs({ id, floor }: { id: string; floor: FloorArea }) {
  if (!floor.clip.length) return null;
  return (
    <defs>
      <clipPath id={`${id}-c`}>{floor.clip.map((b, i) => rect(b, i))}</clipPath>
      <mask id={`${id}-m`} maskUnits="userSpaceOnUse" x={-FAR} y={-FAR} width={2 * FAR} height={2 * FAR}>
        <rect x={-FAR} y={-FAR} width={2 * FAR} height={2 * FAR} fill="white" />
        {floor.mask.map((b, i) => rect(b, i, 'black'))}
      </mask>
    </defs>
  );
}
