// «Fin» (docs/pille-og-skuff.md, Pennene ser like ut: one Fin for all): one switch for the whole app, as Shift held for touch. On, every pen
// draws in its fine steps and every drag of what is chosen (a room, a takdrager, a grip) moves in them. The pens'
// quick picks and the selection pill show the same switch (FinBtn in plan/quick/parts.tsx).
// «Fri» (X9), as Alt (Option) held: any length in 10 mm, for what is cut to the length wanted (textile
// walls). Fin and Fri never are on together; Fin is then the standard lengths (Byggeregel X9). Shown only where it
// applies (FriBtn).
import { createContext, useContext } from 'react';

export interface Fine {
  fine: boolean;
  setFine: (on: boolean) => void;
  free: boolean;
  setFree: (on: boolean) => void;
}

export const FineContext = createContext<Fine>({ fine: false, setFine: () => {}, free: false, setFree: () => {} });

export const useFine = () => useContext(FineContext);
