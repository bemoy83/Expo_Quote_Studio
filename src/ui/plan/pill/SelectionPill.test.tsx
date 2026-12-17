// The selection pill on a chosen inner wall (SelectionPill.tsx, docs/pille-og-skuff.md): it names the wall, Detaljer
// opens the drawer on the same selection, and Fjern veggen removes it through onEdit. jsdom has no layout, so the pill
// keeps itself hidden (it shows once it has measured itself): its buttons are found by their labels.
import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { calc } from '../../../calc/calc'
import { DEFAULT_CATALOG } from '../../../catalog/defaultCatalog'
import { DEFAULT_PRICING } from '../../../pricing/data'
import { RULES } from '../../../rules/rules'
import { example } from '../../../test/examples'
import { SelectionPill } from './SelectionPill'

/** A button of the pill by its label (the hidden pill has no accessible names to query by role); '' any button. */
const button = (label: string) => document.querySelector<HTMLButtonElement>(label ? `.sel-pill button[aria-label="${label}"]` : '.sel-pill button')!

const setup = () => {
  const e = example('E9')
  const v = e.v()
  const inner = v.walls.find((w) => !w.id.startsWith('side-'))!
  const p = {
    v,
    res: calc(v, RULES, DEFAULT_CATALOG, e.terms, DEFAULT_PRICING),
    selection: { wallId: inner.id },
    motifs: [],
    onEdit: vi.fn(),
    onSelect: vi.fn(),
    onOpenDrawer: vi.fn(),
    onToast: vi.fn(),
    place: { box: { left: 0, top: 0, right: 800, bottom: 600 }, anchor: { x0: 1, y0: 3, x1: 5, y1: 3, tries: [{ dir: 'down' as const, gap: 12 }] }, size: { w: 800, h: 600 } },
  }
  render(<SelectionPill {...p} />)
  return p
}

describe('SelectionPill', () => {
  it('names what is chosen', () => {
    setup()
    expect(button('').closest('[role=toolbar]')!.getAttribute('aria-label')).toMatch(/^Valgt: /)
  })
  it('Detaljer opens the drawer on the same selection', () => {
    const p = setup()
    fireEvent.click(button('Detaljer'))
    expect(p.onOpenDrawer).toHaveBeenCalledWith(p.selection)
  })
  it('Fjern veggen removes it: the edit leaves the wall out', () => {
    const p = setup()
    fireEvent.click(button('Fjern veggen'))
    expect(p.onEdit).toHaveBeenCalled()
    const fn = p.onEdit.mock.calls[0][0] as (v: typeof p.v) => typeof p.v
    expect(fn(p.v).walls.some((w) => w.id === p.selection.wallId)).toBe(false)
  })
})
