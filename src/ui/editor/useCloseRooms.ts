// Byggeregel R3: an edit or a drag that walls in an area round a door makes it a room, as its own undo step, and the room
// is chosen with its grips (R8), whatever walls it has (system walls, textile walls, X22). An edit with history is looked at at once (App's onEdit); a drag
// stores its steps without history from one checkpoint, so it is looked at when let go, against the sketch it began on.
import { useCallback, useEffect, useRef, useState, type Dispatch, type RefObject } from 'react';
import { closeRooms, ROOM_LABEL, roomSize } from '../../domain/rooms';
import type { Variant } from '../../domain/types';
import type { SketchAction } from '../../state/history';
import type { PlanSelection } from './plan/selection';
import type { ToastMsg } from '../useToast';

interface Args {
  v: Variant;
  /** The sketch shown, as of the last render. */
  vRef: RefObject<Variant>;
  dispatch: Dispatch<SketchAction>;
  setSelection: (s: PlanSelection) => void;
  showToast: (m: ToastMsg) => void;
}

export function useCloseRooms({ v, vRef, dispatch, setSelection, showToast }: Args) {
  /** Areas `after` closes round a door that `before` did not, made rooms (R3): one more undo step, chosen, told in a
   *  toast; the textile turned in set to none (X20). */
  const closeSince = useCallback(
    (before: Variant, after: Variant) => {
      const made = closeRooms(before, after);
      if (!made) return;
      dispatch({ type: 'edit', fn: (x) => closeRooms(before, x)?.v ?? x });
      if (made.made.length === 1) setSelection({ roomId: made.made[0].id });
      const size = made.areas.map((a) => roomSize(a)).join(' og ');
      const inside = made.areas.some((a) => a.runs.length || a.doors.some((d) => d.profile === 'textile')) ? ' · uten duk inni' : '';
      showToast({ text: `Gjort om til ${ROOM_LABEL.toLowerCase()} ${size}${inside}`, action: 'Angre', onAction: () => dispatch({ type: 'undo' }) });
    },
    [dispatch, setSelection, showToast],
  );

  /** The sketch when the drag under way began; an edit with history ends it (`editDone`). */
  const dragFrom = useRef<Variant | null>(null);
  const onCheckpoint = useCallback(() => {
    dragFrom.current = vRef.current;
    dispatch({ type: 'checkpoint' });
  }, [vRef, dispatch]);
  const editDone = useCallback(() => {
    dragFrom.current = null;
  }, []);

  // Looked at once the sketch holds the drag's last step (a step stored on release counts too): in an effect after the
  // render that `drops` asks for
  const dropped = useRef<Variant | null>(null);
  const [drops, setDrops] = useState(0);
  const onDragEnd = useCallback(() => {
    if (!dragFrom.current) return;
    dropped.current = dragFrom.current;
    dragFrom.current = null;
    setDrops((n) => n + 1);
  }, []);
  useEffect(() => {
    const from = dropped.current;
    dropped.current = null;
    if (from) closeSince(from, v);
  }, [drops, v, closeSince]);

  return { closeSince, editDone, onCheckpoint, onDragEnd };
}
