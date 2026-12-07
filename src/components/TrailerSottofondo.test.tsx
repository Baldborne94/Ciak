import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { useState } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import TrailerSottofondo from './TrailerSottofondo'
import { ATTESA_MS, CHIAVE_TRAILER_SOTTOFONDO, ORIGINE_YOUTUBE } from '../lib/trailerSottofondo'
import { usePersistedState } from '../lib/usePersistedState'

// Il trailer dietro la testata: parte da solo dopo un attimo, si mostra solo
// quando YouTube dice che suona, e chi lo ferma non lo ritrova acceso.

const riquadro = () => document.querySelector('iframe')

// Come lo monta la scheda: la scelta «acceso» ricordata, il cinema nello stato.
const onNonVa = vi.fn()
function Prova({ chiave, titolo }: { chiave: string | null; titolo: string }) {
  const [acceso, setAcceso] = usePersistedState<boolean>(CHIAVE_TRAILER_SOTTOFONDO, true)
  const [cinema, setCinema] = useState(false)
  return (
    <div>
      <TrailerSottofondo chiave={chiave} titolo={titolo} acceso={acceso} onAcceso={setAcceso} cinema={cinema} onCinema={setCinema} onNonVa={onNonVa} />
      <p>{cinema ? 'al cinema' : 'in sottofondo'}</p>
    </div>
  )
}
function daYoutube(dati: unknown, origine = ORIGINE_YOUTUBE) {
  act(() => {
    window.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(dati), origin: origine, source: riquadro()?.contentWindow }))
  })
}
const aspetta = (ms: number) => act(() => void vi.advanceTimersByTime(ms))

describe('TrailerSottofondo', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers()
    vi.stubGlobal('innerWidth', 1280)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('prima la scena ferma, poi il riquadro di YouTube: nascosto finché non suona', () => {
    render(<Prova chiave="abc123" titolo="Alien" />)
    expect(riquadro()).toBeNull()
    aspetta(ATTESA_MS + 10)
    expect(riquadro()?.getAttribute('src')).toContain('youtube-nocookie.com/embed/abc123?autoplay=1&mute=1')
    expect(riquadro()).toHaveClass('opacity-0')
    // Il pulsante dell'audio non c'è finché non c'è niente da sentire.
    expect(screen.queryByRole('button', { name: /audio del trailer/ })).toBeNull()
    daYoutube({ event: 'onStateChange', info: 1 })
    expect(riquadro()).not.toHaveClass('opacity-0')
    expect(screen.getByRole('button', { name: 'Attiva l’audio del trailer di Alien' })).toBeInTheDocument()
  })

  it('un messaggio che non viene da YouTube non conta', () => {
    render(<Prova chiave="abc123" titolo="Alien" />)
    aspetta(ATTESA_MS + 10)
    daYoutube({ event: 'onStateChange', info: 1 }, 'https://altrove.example')
    expect(riquadro()).toHaveClass('opacity-0')
  })

  it('l’audio si attiva e si toglie col pulsante, parlando al lettore di YouTube', () => {
    render(<Prova chiave="abc123" titolo="Alien" />)
    aspetta(ATTESA_MS + 10)
    const posta = vi.spyOn(riquadro()!.contentWindow!, 'postMessage').mockImplementation(() => {})
    daYoutube({ event: 'onStateChange', info: 1 })
    fireEvent.click(screen.getByRole('button', { name: 'Attiva l’audio del trailer di Alien' }))
    expect(posta).toHaveBeenLastCalledWith(JSON.stringify({ event: 'command', func: 'unMute', args: [] }), ORIGINE_YOUTUBE)
    fireEvent.click(screen.getByRole('button', { name: 'Togli l’audio del trailer di Alien' }))
    expect(posta).toHaveBeenLastCalledWith(JSON.stringify({ event: 'command', func: 'mute', args: [] }), ORIGINE_YOUTUBE)
  })

  it('a trailer finito torna la scena; se il video non va, lo si dice a chi la monta', () => {
    onNonVa.mockClear()
    const { unmount } = render(<Prova chiave="abc123" titolo="Alien" />)
    aspetta(ATTESA_MS + 10)
    daYoutube({ event: 'onStateChange', info: 1 })
    daYoutube({ event: 'infoDelivery', info: { playerState: 0 } })
    expect(riquadro()).toBeNull()
    expect(onNonVa).not.toHaveBeenCalled()
    unmount()
    render(<Prova chiave="tolto" titolo="Alien" />)
    aspetta(ATTESA_MS + 10)
    daYoutube({ event: 'onError', info: 150 })
    expect(riquadro()).toBeNull()
    expect(onNonVa).toHaveBeenCalled()
  })

  it('«Guarda il trailer»: subito, da capo e con l’audio appena suona; ✕ o Esc tornano indietro', () => {
    render(<Prova chiave="abc123" titolo="Alien" />)
    // Senza aspettare la scena ferma.
    fireEvent.click(screen.getByRole('button', { name: 'Guarda il trailer di Alien' }))
    aspetta(10)
    expect(screen.getByText('al cinema')).toBeInTheDocument()
    const posta = vi.spyOn(riquadro()!.contentWindow!, 'postMessage').mockImplementation(() => {})
    daYoutube({ event: 'onStateChange', info: 1 })
    expect(posta.mock.calls.map(([m]) => JSON.parse(m as string).func)).toEqual(['seekTo', 'unMute', 'playVideo'])
    expect(screen.getByRole('button', { name: 'Togli l’audio del trailer di Alien' })).toBeInTheDocument()
    // Al cinema il video si vede intero e pieno.
    expect(riquadro()).toHaveClass('opacity-100')
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.getByText('in sottofondo')).toBeInTheDocument()
    // Tornando, di nuovo muto: il trailer continua dietro il testo.
    expect(JSON.parse(posta.mock.calls.at(-1)![0] as string).func).toBe('mute')
    fireEvent.click(screen.getByRole('button', { name: 'Guarda il trailer di Alien' }))
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi il trailer' }))
    expect(screen.getByText('in sottofondo')).toBeInTheDocument()
  })

  it('anche col sottofondo fermato il trailer si guarda', () => {
    localStorage.setItem(CHIAVE_TRAILER_SOTTOFONDO, 'false')
    render(<Prova chiave="abc123" titolo="Alien" />)
    aspetta(ATTESA_MS * 2)
    expect(riquadro()).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Guarda il trailer di Alien' }))
    aspetta(10)
    expect(riquadro()).not.toBeNull()
  })

  it('chi lo ferma non lo ritrova acceso: la scelta si ricorda', () => {
    const { unmount } = render(<Prova chiave="abc123" titolo="Alien" />)
    aspetta(ATTESA_MS + 10)
    fireEvent.click(screen.getByRole('button', { name: 'Trailer in sottofondo' }))
    expect(riquadro()).toBeNull()
    expect(JSON.parse(localStorage.getItem(CHIAVE_TRAILER_SOTTOFONDO) ?? 'null')).toBe(false)
    unmount()
    render(<Prova chiave="altro" titolo="Aliens" />)
    aspetta(ATTESA_MS * 2)
    expect(riquadro()).toBeNull()
    // E si riaccende dallo stesso pulsante.
    expect(screen.getByRole('button', { name: 'Trailer in sottofondo' })).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(screen.getByRole('button', { name: 'Trailer in sottofondo' }))
    aspetta(ATTESA_MS + 10)
    expect(riquadro()).not.toBeNull()
  })

  it('senza trailer, con meno animazioni o su uno schermo piccolo non c’è niente', () => {
    const { unmount } = render(<Prova chiave={null} titolo="Alien" />)
    expect(screen.queryByRole('button')).toBeNull()
    unmount()
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') }))
    const meno = render(<Prova chiave="abc123" titolo="Alien" />)
    aspetta(ATTESA_MS * 2)
    expect(riquadro()).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
    meno.unmount()
    vi.unstubAllGlobals()
    vi.stubGlobal('innerWidth', 390)
    render(<Prova chiave="abc123" titolo="Alien" />)
    aspetta(ATTESA_MS * 2)
    expect(riquadro()).toBeNull()
  })
})
