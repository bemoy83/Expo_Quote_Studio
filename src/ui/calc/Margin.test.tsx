// The DG line under the kalkyle's sum (Margin.tsx) on the reference stands: the order cost that pulls DG under the
// target is named (#451), and a stand whose lines are under their target says so.
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { calc } from '../../calc/calc'
import { DEFAULT_CATALOG } from '../../catalog/defaultCatalog'
import { DEFAULT_PRICING } from '../../pricing/data'
import { RULES } from '../../rules/rules'
import { example } from '../../test/examples'
import { Margin } from './Margin'

const resOf = (id: string) => {
  const e = example(id)
  return calc(e.v(), RULES, DEFAULT_CATALOG, e.terms, DEFAULT_PRICING)
}

describe('Margin', () => {
  it('E13: the order cost with lift pulls DG under the target, and says so', () => {
    const { container } = render(<Margin res={resOf('E13')} />)
    expect(container.textContent).toMatch(/ordrekost og lift [\d\s\u202f\u00a0]+(kr)? ?trekker DG ned/)
  })
  it('E10: the lines are under their target', () => {
    const { container } = render(<Margin res={resOf('E10')} />)
    expect(container.textContent).toMatch(/under mål: /)
    expect(container.textContent).not.toMatch(/trekker DG ned/)
  })
})
