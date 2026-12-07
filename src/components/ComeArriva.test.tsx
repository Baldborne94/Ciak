import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ComeArriva, { DURATA_BOLLINO_MS } from './ComeArriva'
import type { Arrivo } from '../lib/comeArriva'

// Il bollino del lettore: cosa si sta guardando dal server di casa, e perché.

const DIRETTO: Arrivo = { etichetta: '4K HDR · diretto', motivo: 'Il file arriva dal server di casa così com’è, alla sua qualità piena.', convertito: false }
const CONVERTITO: Arrivo = { etichetta: 'convertito a 1080p', motivo: 'Questo browser non legge l’HEVC (H.265).', convertito: true }

describe('ComeArriva', () => {
  it('dice come arriva il video, col perché nel suggerimento e per i lettori di schermo', () => {
    render(<ComeArriva arrivo={CONVERTITO} visibile />)
    const bollino = screen.getByRole('button', { name: 'Come arriva il video: convertito a 1080p' })
    expect(bollino).toHaveTextContent('convertito a 1080p')
    expect(bollino).toHaveAttribute('title', CONVERTITO.motivo)
    expect(bollino).toHaveAccessibleDescription(CONVERTITO.motivo)
  })

  it('un video che arriva com’è dice la sua qualità', () => {
    render(<ComeArriva arrivo={DIRETTO} visibile />)
    expect(screen.getByRole('button', { name: 'Come arriva il video: 4K HDR · diretto' })).toHaveAccessibleDescription(/così com’è/)
  })

  it('toccandolo il perché si legge (sul tablet un suggerimento non compare), e i comandi restano finché è aperto', async () => {
    const onAperto = vi.fn()
    render(<ComeArriva arrivo={CONVERTITO} visibile onAperto={onAperto} />)
    const bollino = screen.getByRole('button', { name: /convertito a 1080p/ })
    expect(bollino).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(bollino)
    expect(bollino).toHaveAttribute('aria-expanded', 'true')
    expect(onAperto).toHaveBeenLastCalledWith(true)
    // Il perché è uno solo nel documento: chi lo cerca non ne trova due.
    expect(screen.getAllByText(CONVERTITO.motivo)).toHaveLength(1)
    await userEvent.click(bollino)
    expect(bollino).toHaveAttribute('aria-expanded', 'false')
    expect(onAperto).toHaveBeenLastCalledWith(false)
  })

  it('aperto, si chiude con Esc e il fuoco torna al bollino', async () => {
    render(<ComeArriva arrivo={CONVERTITO} visibile />)
    const bollino = screen.getByRole('button', { name: /convertito a 1080p/ })
    await userEvent.click(bollino)
    await userEvent.keyboard('{Escape}')
    expect(bollino).toHaveAttribute('aria-expanded', 'false')
    expect(bollino).toHaveFocus()
  })

  it('il caso normale, un 1080p che arriva com’è, non ha bollino: niente da dire', () => {
    render(<ComeArriva arrivo={{ etichetta: '1080p · diretto', motivo: 'Il file arriva così com’è.', convertito: false }} visibile />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('per un video del disco non c’è', () => {
    render(<ComeArriva arrivo={null} visibile />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  describe('sparisce da solo dopo qualche secondo', () => {
    // Il contenitore del bollino: la sua opacità dice se si vede.
    const contenitore = () => screen.getByRole('button', { name: /Come arriva il video/ }).parentElement as HTMLElement
    const aspetta = (ms: number) => act(() => void vi.advanceTimersByTime(ms))

    it('anche coi comandi in vista, e torna quando i comandi ricompaiono', () => {
      vi.useFakeTimers()
      const { rerender } = render(<ComeArriva arrivo={CONVERTITO} visibile />)
      expect(contenitore()).toHaveClass('opacity-100')
      aspetta(DURATA_BOLLINO_MS + 10)
      expect(contenitore()).toHaveClass('opacity-0')
      // I comandi spariscono e tornano (si muove il mouse): il bollino con loro.
      rerender(<ComeArriva arrivo={CONVERTITO} visibile={false} />)
      rerender(<ComeArriva arrivo={CONVERTITO} visibile />)
      expect(contenitore()).toHaveClass('opacity-100')
      vi.useRealTimers()
    })

    it('aperto, o col mouse sopra, non scade', () => {
      vi.useFakeTimers()
      render(<ComeArriva arrivo={CONVERTITO} visibile />)
      fireEvent.mouseEnter(contenitore())
      aspetta(DURATA_BOLLINO_MS * 3)
      expect(contenitore()).toHaveClass('opacity-100')
      fireEvent.click(screen.getByRole('button', { name: /Come arriva il video/ }))
      fireEvent.mouseLeave(contenitore())
      aspetta(DURATA_BOLLINO_MS * 3)
      expect(contenitore()).toHaveClass('opacity-100')
      // Richiuso, i suoi secondi ripartono e poi scade.
      fireEvent.click(screen.getByRole('button', { name: /Come arriva il video/ }))
      fireEvent.blur(screen.getByRole('button', { name: /Come arriva il video/ }))
      aspetta(DURATA_BOLLINO_MS + 10)
      expect(contenitore()).toHaveClass('opacity-0')
      vi.useRealTimers()
    })
  })
})
