// A link of the chosen counter of Disker og podier clicked (Byggeregel K15): a joint breaks, the counter becoming two
// standing against each other; a counter standing against it is linked into it. A press that moves does nothing.
import { breakJoint, fusePodiums } from '../../../../domain/podiumLinks';
import { GRIP_MOVE } from '../../../../domain/grips';
import { current } from '../../../grunnlag';
import type { Drag, DragHandlers, P, PointerCtx } from './types';
import { goneFrom } from './moved';
import { feilTekst } from '../../../feilTekster';

/** A press on a link of the chosen counter, if there is one under q. */
export function startPodiumLink(c: Pick<PointerCtx, 'hits'>, q: P): Drag | null {
  const l = c.hits.podiumLinkAt(q);
  return l ? { kind: 'podiumLink', id: l.o.id, link: l, p0: q, moved: false } : null;
}

export const podiumLink: DragHandlers<'podiumLink'> = {
  move(_c, d, q) {
    goneFrom(d, q, GRIP_MOVE);
  },
  up(c, d) {
    if (d.moved) return;
    const l = d.link;
    const r = l.kind === 'joint' ? breakJoint(c.v, current().place, d.id, l.joint) : fusePodiums(c.v, current().place, d.id, l.id);
    if ('error' in r) return c.onToast(feilTekst(r.error));
    c.onEdit(() => r.v);
    c.onSelect({ objectId: d.id });
  },
};
