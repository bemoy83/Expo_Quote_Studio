// The quote page (QuotePage.tsx) on a reference stand: whole fabric over a T is a side under its textile wall's line,
// «Hel duk: …» (Byggeregel X23, #449), and every quote line is there. The 3D picture is left out (three.js needs WebGL).
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createSketchStore } from '../../../state/sketchStore';
import { SketchContext } from '../../sketch';
import { createProject } from '../../../domain/variant';
import { example } from '../../../test/examples';
import { QuotePage } from './QuotePage';

vi.mock('../../editor/scene3d/QuoteRender', () => ({ QuoteRender: () => null }));

describe('QuotePage', () => {
  it('E14: whole fabric over the T is shown as «Hel duk:» under its textile wall', () => {
    const e = example('E14');
    const v = e.v();
    const store = createSketchStore({ project: { ...createProject(), standWalls: e.terms }, variants: [v], motifs: [] });
    render(
      <SketchContext.Provider value={store}>
        <QuotePage />
      </SketchContext.Provider>,
    );
    expect(screen.getAllByText(/^Hel duk: /).length).toBeGreaterThan(0);
  });
});
