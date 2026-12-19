// How a view changes the sketch, as one object App hands down (PlanView, Scene3D, Drawers) instead of three props.
import type { Variant } from '../../domain/types';

export interface EditFns {
  /** Change the variant being edited; `history: false` adds no undo step (a drag after its checkpoint). */
  onEdit: (fn: (v: Variant) => Variant, history?: boolean) => void;
  /** Start one undo step for the edits that follow (a drag). */
  onCheckpoint: () => void;
  /** A drag let go (any kind): what it walled in since its checkpoint becomes a room (App, Byggeregel R3). */
  onDragEnd?: () => void;
}
