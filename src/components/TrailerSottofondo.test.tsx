import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import TrailerSottofondo from './TrailerSottofondo'
import { ATTESA_MS, CHIAVE_TRAILER_SOTTOFONDO, ORIGINE_YOUTUBE } from '../lib/trailerSottofondo'

// Il trailer dietro la testata: parte da solo dopo un attimo, si mostra solo
// quando YouTube dice che suona, e chi lo ferma non lo ritrova acceso.

const riquadro = () => document.querySelector('iframe')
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
    render(<TrailerSottofondo chiave="abc123" titolo="Alien" />)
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
    render(<TrailerSottofondo chiave="abc123" titolo="Alien" />)
    aspetta(ATTESA_MS + 10)
    daYoutube({ event: 'onStateChange', info: 1 }, 'https://altrove.example')
    expect(riquadro()).toHaveClass('opacity-0')
  })

  it('l’audio si attiva e si toglie col pulsante, parlando al lettore di YouTube', () => {
    render(<TrailerSottofondo chiave="abc123" titolo="Alien" />)
    aspetta(ATTESA_MS + 10)
    const posta = vi.spyOn(riquadro()!.contentWindow!, 'postMessage').mockImplementation(() => {})
    daYoutube({ event: 'onStateChange', info: 1 })
    fireEvent.click(screen.getByRole('button', { name: 'Attiva l’audio del trailer di Alien' }))
    expect(posta).toHaveBeenLastCalledWith(JSON.stringify({ event: 'command', func: 'unMute', args: [] }), ORIGINE_YOUTUBE)
    fireEvent.click(screen.getByRole('button', { name: 'Togli l’audio del trailer di Alien' }))
    expect(posta).toHaveBeenLastCalledWith(JSON.stringify({ event: 'command', func: 'mute', args: [] }), ORIGINE_YOUTUBE)
  })

  it('a trailer finito, o se il video non va, torna la scena', () => {
    render(<TrailerSottofondo chiave="abc123" titolo="Alien" />)
    aspetta(ATTESA_MS + 10)
    daYoutube({ event: 'onStateChange', info: 1 })
    daYoutube({ event: 'infoDelivery', info: { playerState: 0 } })
    expect(riquadro()).toBeNull()
  })

  it('chi lo ferma non lo ritrova acceso: la scelta si ricorda', () => {
    const { unmount } = render(<TrailerSottofondo chiave="abc123" titolo="Alien" />)
    aspetta(ATTESA_MS + 10)
    fireEvent.click(screen.getByRole('button', { name: 'Trailer in sottofondo' }))
    expect(riquadro()).toBeNull()
    expect(JSON.parse(localStorage.getItem(CHIAVE_TRAILER_SOTTOFONDO) ?? 'null')).toBe(false)
    unmount()
    render(<TrailerSottofondo chiave="altro" titolo="Aliens" />)
    aspetta(ATTESA_MS * 2)
    expect(riquadro()).toBeNull()
    // E si riaccende dallo stesso pulsante.
    expect(screen.getByRole('button', { name: 'Trailer in sottofondo' })).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(screen.getByRole('button', { name: 'Trailer in sottofondo' }))
    aspetta(ATTESA_MS + 10)
    expect(riquadro()).not.toBeNull()
  })

  it('senza trailer, con meno animazioni o su uno schermo piccolo non c’è niente', () => {
    const { unmount } = render(<TrailerSottofondo chiave={null} titolo="Alien" />)
    expect(screen.queryByRole('button')).toBeNull()
    unmount()
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') }))
    const meno = render(<TrailerSottofondo chiave="abc123" titolo="Alien" />)
    aspetta(ATTESA_MS * 2)
    expect(riquadro()).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
    meno.unmount()
    vi.unstubAllGlobals()
    vi.stubGlobal('innerWidth', 390)
    render(<TrailerSottofondo chiave="abc123" titolo="Alien" />)
    aspetta(ATTESA_MS * 2)
    expect(riquadro()).toBeNull()
  })
})
