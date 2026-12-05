import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import ProssimoEpisodio from './ProssimoEpisodio'

// Timer finti: il conto alla rovescia vero durerebbe dieci secondi.
beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

const passano = (secondi: number) => act(() => vi.advanceTimersByTime(secondi * 1000))

describe('ProssimoEpisodio', () => {
  it('come sulle piattaforme di streaming: il fotogramma, quale episodio e il suo titolo', () => {
    render(<ProssimoEpisodio etichetta="S27E5" finito={false} onVai={vi.fn()} titolo="Conflict of Interest" immagine="https://image.tmdb.org/t/p/w300/conflitto.jpg" />)
    const riquadro = screen.getByRole('region', { name: 'Prossimo episodio' })
    expect(riquadro).toHaveTextContent('Prossimo · S27 · E5')
    expect(riquadro).toHaveTextContent('Conflict of Interest')
    expect(riquadro.querySelector('img')?.getAttribute('src')).toContain('/conflitto.jpg')
  })

  it('durante la sigla finale è un pulsante, e non parte da solo', () => {
    const onVai = vi.fn()
    render(<ProssimoEpisodio etichetta="S1E2" finito={false} onVai={onVai} />)
    passano(30)
    expect(onVai).not.toHaveBeenCalled()
    expect(screen.getByRole('region', { name: 'Prossimo episodio' })).toHaveTextContent('Prossimo · S1 · E2')
    expect(screen.getByText('Inizia alla fine di questo episodio')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '▶ Guarda ora' }))
    expect(onVai).toHaveBeenCalledTimes(1)
  })

  it('a episodio finito conta alla rovescia e poi passa al prossimo', () => {
    const onVai = vi.fn()
    render(<ProssimoEpisodio etichetta="S1E2" finito onVai={onVai} />)
    expect(screen.getByText('Inizia fra 10 s')).toBeInTheDocument()
    passano(4)
    expect(screen.getByText('Inizia fra 6 s')).toBeInTheDocument()
    expect(onVai).not.toHaveBeenCalled()
    passano(6)
    expect(onVai).toHaveBeenCalledTimes(1)
  })

  it('«Guarda ora» non aspetta', () => {
    const onVai = vi.fn()
    render(<ProssimoEpisodio etichetta="S1E2" finito onVai={onVai} />)
    fireEvent.click(screen.getByRole('button', { name: '▶ Guarda ora' }))
    expect(onVai).toHaveBeenCalledTimes(1)
  })

  it('«Annulla» ferma il conto e sparisce', () => {
    const onVai = vi.fn()
    render(<ProssimoEpisodio etichetta="S1E2" finito onVai={onVai} />)
    fireEvent.click(screen.getByRole('button', { name: 'Annulla' }))
    passano(20)
    expect(onVai).not.toHaveBeenCalled()
    expect(screen.queryByRole('region', { name: 'Prossimo episodio' })).not.toBeInTheDocument()
  })

  it('chiuso durante la sigla, a fine episodio non riparte da solo', () => {
    const onVai = vi.fn()
    const { rerender } = render(<ProssimoEpisodio etichetta="S1E2" finito={false} onVai={onVai} />)
    fireEvent.click(screen.getByRole('button', { name: 'Annulla' }))
    rerender(<ProssimoEpisodio etichetta="S1E2" finito onVai={onVai} />)
    passano(20)
    expect(onVai).not.toHaveBeenCalled()
  })

  it('in una maratona dice il film dopo e a che punto si è, e a film finito parte da solo', () => {
    const onVai = vi.fn()
    const { rerender } = render(<ProssimoEpisodio cosa="film" etichetta="3 di 60" titolo="Hold the Lion, Please" finito={false} onVai={onVai} />)
    const riquadro = screen.getByRole('region', { name: 'Prossimo film' })
    expect(riquadro).toHaveTextContent('Prossimo · 3 di 60')
    expect(riquadro).toHaveTextContent('Hold the Lion, Please')
    expect(riquadro).toHaveTextContent('Inizia alla fine di questo film')
    rerender(<ProssimoEpisodio cosa="film" etichetta="3 di 60" titolo="Hold the Lion, Please" finito onVai={onVai} />)
    passano(10)
    expect(onVai).toHaveBeenCalledTimes(1)
  })
})
