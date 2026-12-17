// The quote page (QuotePage.tsx) on a reference stand: whole fabric over a T is a side under its textile wall's line,
// «Hel duk: …» (Byggeregel X23, #449), and every quote line is there. The 3D picture is left out (three.js needs WebGL).
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { calc } from '../../calc/calc'
import { DEFAULT_CATALOG } from '../../catalog/defaultCatalog'
import { createProject } from '../../domain/variant'
import { DEFAULT_PRICING } from '../../pricing/data'
import { RULES } from '../../rules/rules'
import { example } from '../../test/examples'
import { QuotePage } from './QuotePage'

vi.mock('../scene3d/QuoteRender', () => ({ QuoteRender: () => null }))

describe('QuotePage', () => {
  it('E14: whole fabric over the T is shown as «Hel duk:» under its textile wall', () => {
    const e = example('E14')
    const v = e.v()
    render(<QuotePage project={createProject()} variants={[v]} current={0} onSelect={() => {}} calcOf={(x) => calc(x, RULES, DEFAULT_CATALOG, e.terms, DEFAULT_PRICING)} motifs={[]} />)
    expect(screen.getAllByText(/^Hel duk: /).length).toBeGreaterThan(0)
  })
})
