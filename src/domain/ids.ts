// Ids for things in a variant: the next free one with a prefix, and a type per kind of thing.

declare const kindOfId: unique symbol;

/**
 * An id of one kind of thing. Still a string in the file and in every key, so a plain string (a map key, a test's
 * `'w1'`) is taken as one; but an id of one kind is never taken where another kind is wanted: a wall's id cannot be
 * passed where a textile's is asked for. A «flavoured» string: the kind is checked only by the compiler.
 */
export type Id<K extends string> = string & { readonly [kindOfId]?: K };

/** A system wall's id (`Wall.id`, and `wallId` on what stands in a wall). */
export type WallId = Id<'wall'>;
/** A textile wall's id (`Textile.id`). */
export type TextileId = Id<'textile'>;
/** A placed object's id: furniture, a counter or a podium (`PlacedObject.id`). */
export type ObjectId = Id<'object'>;

/** Next free id with the given prefix: `w1`, `w2` … */
export function nextId<I extends string = string>(taken: Iterable<string>, prefix: string): I {
  const used = new Set(taken);
  let n = 1;
  while (used.has(`${prefix}${n}`)) n++;
  return `${prefix}${n}` as I;
}
