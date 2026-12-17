// The kalkyle panel (CalcPanel.tsx) on a reference stand: groups open on a press and show their lines, and the
// discount field sets the variant's discount.
import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { calc } from '../../calc/calc'
import { DEFAULT_CATALOG } from '../../catalog/defaultCatalog'
import { DEFAULT_PRICING } from '../../pricing/data'
import { RULES } from '../../rules/rules'
import { example } from '../../test/examples'
import { CalcPanel } from './CalcPanel'

const res = () => {
  const e = example('E2')
  return calc(e.v(), RULES, DEFAULT_CATALOG, e.terms, DEFAULT_PRICING)
}

describe('CalcPanel', () => {
  it('groups start closed and open on a press, showing their lines', () => {
    const r = res()
    const { container } = render(<CalcPanel res={r} name="A" onHover={() => {}} onQuote={() => {}} />)
    const head = within(container).getAllByRole('button', { expanded: false }).find((b) => b.classList.contains('cg-head'))!
    const before = container.querySelectorAll('.cl').length
    fireEvent.click(head)
    expect(head.getAttribute('aria-expanded')).toBe('true')
    expect(container.querySelectorAll('.cl').length).toBeGreaterThan(before)
  })

  it('the discount field sets a discount in per cent', () => {
    const onDiscount = vi.fn()
    render(<CalcPanel res={res()} name="A" onHover={() => {}} onQuote={() => {}} onDiscount={onDiscount} />)
    fireEvent.click(screen.getByText('+ Rabatt'))
    fireEvent.change(screen.getByLabelText('Rabatt i prosent'), { target: { value: '10' } })
    expect(onDiscount).toHaveBeenLastCalledWith({ kind: 'pct', value: 10 })
  })
})
