// The drawers (Drawers.tsx): a chosen wall gets the wall drawer, a chosen free textile frame its own, nothing chosen
// none; Lukk clears the selection.
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { calc } from '../../../calc/calc';
import { example } from '../../../test/examples';
import type { PlanSelection } from './selection';
import { Drawers } from './Drawers';
import { STANDARD } from '../../../calc/grunnlag';

const draw = (id: string, selection: (v: ReturnType<ReturnType<typeof example>['v']>) => PlanSelection) => {
  const e = example(id);
  const v = e.v();
  const onSelect = vi.fn();
  const r = render(
    <Drawers
      v={v}
      res={calc(v, STANDARD, e.terms)}
      view="plan"
      selection={selection(v)}
      onSelect={onSelect}
      edit={{ onEdit: vi.fn(), onCheckpoint: vi.fn() }}
      onToast={vi.fn()}
      motifs={[]}
      onUpload={vi.fn()}
    />,
  );
  return { ...r, onSelect };
};

describe('Drawers', () => {
  it('nothing chosen: no drawer', () => {
    const { container } = draw('E9', () => ({}));
    expect(container.innerHTML).toBe('');
  });
  it('a chosen wall opens the wall drawer, and Lukk clears the selection', () => {
    const { container, onSelect } = draw('E9', (v) => ({ wallId: v.walls.find((w) => !w.id.startsWith('side-'))!.id }));
    expect(container.innerHTML).not.toBe('');
    fireEvent.click(screen.getAllByLabelText('Lukk')[0]);
    expect(onSelect).toHaveBeenCalledWith({});
  });
  it('a chosen free textile frame opens its own drawer', () => {
    const { container } = draw('E15', (v) => ({ textileId: v.textiles[0].id }));
    expect(container.textContent).toMatch(/Tekstil/);
  });
});
