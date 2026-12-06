// What a textile face has in its frame (Byggeregel X20): printed or white textile we make, the customer's own (mounted
// only), or none. One place, so the calc, the picking list and the drawings read a face the same way.
import type { FabricFill, TextileFill } from '../types';

/** The face has a textile in the frame: anything but none. */
export const hasFabric = (f: TextileFill): f is FabricFill => f !== 'none';

/** The face has a textile we produce (printed or white): it counts in the textile area. */
export const madeFabric = (f: TextileFill) => f === 'print' || f === 'white';
