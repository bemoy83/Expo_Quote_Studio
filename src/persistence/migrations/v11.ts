// Version 11 to 12 (17.12.2026): each placed object says what it is (`PlacedObject.kind`, docs/arkitektur.md §3). A built
// counter or podium of Disker og podier was the object with sections; everything else is furniture.
import type { CounterSection, PlacedObject, Variant } from '../../domain/types';

/** An object as version 11 stored it: sections when built on site, no kind. */
export type V11Object = Omit<PlacedObject, 'kind' | 'sections'> & { sections?: CounterSection[] };
export type V11 = Omit<Variant, 'objects'> & { objects: V11Object[] };

/** A version 11 variant with a kind on each object. An object with an empty list of sections was furniture to the app
 *  (every reader asked for `sections?.length`), so it stays furniture, without the list. */
export function kindsOf(x: V11): Variant {
  return {
    ...x,
    objects: x.objects.map(({ sections, ...o }): PlacedObject => (sections?.length ? { ...o, kind: 'podium', sections } : { ...o, kind: 'furniture' })),
  };
}
