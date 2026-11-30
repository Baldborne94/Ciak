import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import ToccoVideo, { ATTESA_DOPPIO_MS, PRESSIONE_LUNGA_MS } from './ToccoVideo'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

const aspetta = (ms: number) => act(() => vi.advanceTimersByTime(ms))

// Il riquadro del video: 300 px di larghezza, così i lati sono chiari.
function monta(inPausaDopo = true) {
  const onAlterna = vi.fn(() => inPausaDopo)
  const onSalta = vi.fn()
  render(<ToccoVideo onAlterna={onAlterna} onSalta={onSalta} />)
  const strato = screen.getByRole('button', { name: 'Pausa o riprendi' })
  strato.getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 150, right: 300, bottom: 150, x: 0, y: 0, toJSON: () => ({}) })
  return { onAlterna, onSalta, tocca: (x: number) => fireEvent.click(strato, { clientX: x, clientY: 50 }) }
}

describe('ToccoVideo', () => {
  it('un tocco mette in pausa (o fa ripartire) e lo mostra', () => {
    const { onAlterna, onSalta, tocca } = monta(true)
    tocca(150)
    expect(onAlterna).not.toHaveBeenCalled()
    aspetta(ATTESA_DOPPIO_MS)
    expect(onAlterna).toHaveBeenCalledTimes(1)
    expect(onSalta).not.toHaveBeenCalled()
    expect(screen.getByText('⏸')).toBeInTheDocument()
    aspetta(1000)
    expect(screen.queryByText('⏸')).not.toBeInTheDocument()
  })

  it('ripartendo mostra il play', () => {
    const { tocca } = monta(false)
    tocca(150)
    aspetta(ATTESA_DOPPIO_MS)
    expect(screen.getByText('▶')).toBeInTheDocument()
  })

  it('due tocchi a destra vanno avanti di 10 secondi, a sinistra indietro, senza fermare il video', () => {
    const { onAlterna, onSalta, tocca } = monta()
    tocca(280)
    tocca(280)
    aspetta(1000)
    expect(onSalta).toHaveBeenCalledWith(10)
    tocca(20)
    tocca(20)
    aspetta(1000)
    expect(onSalta).toHaveBeenLastCalledWith(-10)
    expect(onAlterna).not.toHaveBeenCalled()
  })

  it('due tocchi al centro non fanno niente', () => {
    const { onAlterna, onSalta, tocca } = monta()
    tocca(150)
    tocca(150)
    aspetta(1000)
    expect(onAlterna).not.toHaveBeenCalled()
    expect(onSalta).not.toHaveBeenCalled()
  })

  it('due tocchi lenti sono due pause', () => {
    const { onAlterna, tocca } = monta()
    tocca(150)
    aspetta(ATTESA_DOPPIO_MS + 50)
    tocca(150)
    aspetta(ATTESA_DOPPIO_MS)
    expect(onAlterna).toHaveBeenCalledTimes(2)
  })

  it('continuando a toccare lo stesso lato si aggiungono altri dieci secondi, e il segnale sta da quel lato', () => {
    const { onSalta, tocca } = monta()
    tocca(280)
    tocca(280)
    expect(screen.getByText('10 s ⏩')).toHaveAttribute('data-lato', 'destra')
    tocca(280)
    tocca(280)
    expect(onSalta).toHaveBeenCalledTimes(3)
    expect(onSalta).toHaveBeenLastCalledWith(10)
    expect(screen.getByText('30 s ⏩')).toBeInTheDocument()
    // Passata la finestra, un tocco solo torna a essere una pausa.
    aspetta(1000)
    tocca(280)
    aspetta(ATTESA_DOPPIO_MS)
    expect(onSalta).toHaveBeenCalledTimes(3)
  })

  it('a sinistra la raffica torna indietro', () => {
    const { onSalta, tocca } = monta()
    tocca(20)
    tocca(20)
    tocca(20)
    expect(onSalta.mock.calls).toEqual([[-10], [-10]])
    expect(screen.getByText('⏪ 20 s')).toHaveAttribute('data-lato', 'sinistra')
  })

  it('tenendo premuto il video va al doppio, e alzando il dito torna com’era senza fermarsi', () => {
    const video = { paused: false, playbackRate: 1 } as HTMLVideoElement
    const onAlterna = vi.fn(() => false)
    render(<ToccoVideo onAlterna={onAlterna} onSalta={vi.fn()} videoRef={{ current: video }} />)
    const strato = screen.getByRole('button', { name: 'Pausa o riprendi' })
    fireEvent.pointerDown(strato)
    aspetta(PRESSIONE_LUNGA_MS)
    expect(video.playbackRate).toBe(2)
    expect(screen.getByRole('status')).toHaveTextContent('2×')
    fireEvent.pointerUp(strato)
    fireEvent.click(strato, { clientX: 150 })
    aspetta(ATTESA_DOPPIO_MS)
    expect(video.playbackRate).toBe(1)
    expect(screen.queryByRole('status')).toBeNull()
    expect(onAlterna).not.toHaveBeenCalled()
  })

  it('un tocco breve non cambia la velocità', () => {
    const video = { paused: false, playbackRate: 1 } as HTMLVideoElement
    render(<ToccoVideo onAlterna={vi.fn(() => true)} onSalta={vi.fn()} videoRef={{ current: video }} />)
    const strato = screen.getByRole('button', { name: 'Pausa o riprendi' })
    fireEvent.pointerDown(strato)
    aspetta(100)
    fireEvent.pointerUp(strato)
    aspetta(PRESSIONE_LUNGA_MS)
    expect(video.playbackRate).toBe(1)
  })
})
