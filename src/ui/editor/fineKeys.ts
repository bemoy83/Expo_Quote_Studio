// «Fin» and «Fri» as a pointer event reads them (ui/editor/fine.tsx): the switch on the pill, or Shift and Alt (Option) held
// for touch, Shift turning Fri off and Alt turning Fin off for that drag. One reading for the plan, the drawers and 3D.

/** Fin and Fri for a move with these keys held, with the switches on the pill at `fine` and `free`. */
export const fineKeys = (e: { shiftKey: boolean; altKey: boolean }, fine: boolean, free: boolean) => ({
  fine: e.shiftKey || (fine && !e.altKey),
  free: e.altKey || (!e.shiftKey && free),
});
