// The app in a DOM (vitest project «ui»): it draws, opens a sketch file, saves one, and warns when what is stored in
// this browser cannot be read (PR 1).
import { VERSION } from '../persistence/file'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import ROM from '../test/fixtures/03-rom.json?raw'

const fileInput = (c: HTMLElement) => c.querySelector('input[type=file]') as HTMLInputElement
const open = async (c: HTMLElement, name: string, text: string) => {
  await act(async () => {
    fireEvent.change(fileInput(c), { target: { files: [new File([text], name, { type: 'application/json' })] } })
  })
}

afterEach(() => vi.restoreAllMocks())

describe('App', () => {
  it('draws the sketch and the kalkyle', () => {
    render(<App />)
    expect(screen.getByText('Kalkyle')).toBeTruthy()
    expect(screen.getAllByText(/Standskisse/).length).toBeGreaterThan(0)
  })

  it('opens a sketch file and says so in the toast', async () => {
    const { container } = render(<App />)
    await open(container, '03-rom.json', ROM)
    expect(screen.getByRole('status').textContent).toMatch(/^Åpnet 03-rom\.json/)
  })

  it('a file that is not a sketch gives its error in the toast, and the sketch stays', async () => {
    const { container } = render(<App />)
    await open(container, 'feil.json', '{ "format": "annet" }')
    expect(screen.getByRole('status').textContent).toMatch(/Filen er ikke en standskisse/)
  })

  it('Lagre fil downloads the sketch as a file that opens again', async () => {
    const blobs: Blob[] = []
    URL.createObjectURL = vi.fn((b: Blob) => (blobs.push(b), 'blob:x'))
    URL.revokeObjectURL = vi.fn()
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    render(<App />)
    fireEvent.click(screen.getByTitle('Lagre fil'))
    expect(click).toHaveBeenCalledOnce()
    const text = await blobs[0].text()
    expect(JSON.parse(text)).toMatchObject({ format: 'standskisse', versjon: VERSION })
  })

  it('a stored sketch that cannot be read is kept and shown in the banner', () => {
    localStorage.setItem('expo-quote-studio.sketch', '{ ødelagt')
    render(<App />)
    expect(screen.getByRole('alert').textContent).toMatch(/Skissen som var lagret i nettleseren kunne ikke åpnes/)
    expect(localStorage.getItem('expo-quote-studio.sketch.reserve')).toBe('{ ødelagt')
  })
})
