// The drawer for what is selected in Velg: a free-standing textile wall, a textile door, engangsteppe (plan only), a counter of Disker
// og podier, or a wall with its doors, frames and decals. They open under the plan or the 3D view.
import type { EditFns } from '../editFns';
import type { CalcResult } from '../../../calc/calc';
import type { Motif, Variant } from '../../../domain/types';
import { CarpetDrawer } from './CarpetDrawer';
import { FreeTextileDrawer } from './FreeTextileDrawer';
import { TextileDoorDrawer } from './TextileDoorDrawer';
import { chosen, isOnWall, type PlanSelection } from './selection';
import { WallDrawer } from './WallDrawer';
import { PodiumDrawer } from './podiumDrawer/PodiumDrawer';

interface Props {
  v: Variant;
  res: CalcResult;
  view: 'plan' | '3d';
  selection: PlanSelection;
  onSelect: (s: PlanSelection) => void;
  edit: EditFns;
  onToast: (text: string) => void;
  motifs: Motif[];
  /** Add the customer's own motif to the library. */
  onUpload: (f: File) => void;
}

export function Drawers({ v, res, view, selection, onSelect, edit, onToast, motifs, onUpload }: Props) {
  const { onEdit, onCheckpoint } = edit;
  const onClose = () => onSelect({});
  const c = chosen(v, selection);
  const freeFrame = c?.kind === 'free' ? res.production.free.find((f) => f.textileId === c.textile.id) : undefined;
  const door = c?.kind === 'textileDoor' ? res.production.doors.find((d) => d.id === c.door.id) : undefined;
  return (
    <>
      {freeFrame && (
        <FreeTextileDrawer
          v={v}
          frame={freeFrame}
          selection={selection}
          motifs={motifs}
          onUpload={onUpload}
          onSelect={onSelect}
          onEdit={onEdit}
          onToast={onToast}
          onClose={onClose}
        />
      )}
      {c?.kind === 'textileDoor' && door && (
        <TextileDoorDrawer
          v={v}
          door={c.door}
          built={door}
          selection={selection}
          motifs={motifs}
          onUpload={onUpload}
          onSelect={onSelect}
          onEdit={onEdit}
          onToast={onToast}
          onClose={onClose}
        />
      )}
      {(c?.kind === 'lane' || c?.kind === 'fill') && view === 'plan' && (
        <CarpetDrawer v={v} selection={selection} onSelect={onSelect} onEdit={(fn) => onEdit(fn)} onClose={onClose} />
      )}
      {c?.kind === 'object' && c.object.sections && (
        <PodiumDrawer
          key={c.object.id}
          v={v}
          o={c.object}
          selection={selection}
          motifs={motifs}
          onUpload={onUpload}
          onSelect={onSelect}
          onEdit={onEdit}
          onCheckpoint={onCheckpoint}
          onToast={onToast}
          onClose={onClose}
        />
      )}
      {isOnWall(c) && (
        <WallDrawer
          v={v}
          res={res}
          selection={selection}
          motifs={motifs}
          onUpload={onUpload}
          onSelect={onSelect}
          onEdit={onEdit}
          onCheckpoint={onCheckpoint}
          onToast={onToast}
          onClose={onClose}
        />
      )}
    </>
  );
}
