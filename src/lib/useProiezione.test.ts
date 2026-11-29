// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useProiezione } from './useProiezione'
import { DURATA_PROIEZIONE, inizioDi } from './salaCinema'

// La regia: le fasi arrivano in ordine, si entra in sala al momento giusto e
// alla fine parte il film. Chi ha chiesto meno animazioni va dritto al film.

const movimento = (meno: boolean) =>
  vi.spyOn(window, 'matchMedia').mockImplementation((q: string) => ({ matches: meno && q.includes('reduce'), media: q }) as MediaQueryList)

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('useProiezione', () => {
  it('segue il copione: in sala dopo il buio, il conto alla rovescia, poi il film', () => {
    vi.useFakeTimers()
    movimento(false)
    const inSala = vi.fn()
    const alFilm = vi.fn()
    const allaPartenza = vi.fn()
    const { result } = renderHook(() => useProiezione<string>({ inSala, alFilm, allaPartenza }))
    act(() => result.current.proietta('disco', 'Alien'))
    expect(result.current.proiezione).toMatchObject({ fase: 'buio', titolo: 'Alien', numero: null })
    // Subito, prima del buio: ci si gira verso la sala.
    expect(allaPartenza).toHaveBeenCalledTimes(1)
    expect(inSala).not.toHaveBeenCalled()
    act(() => void vi.advanceTimersByTime(inizioDi('sala')))
    expect(inSala).toHaveBeenCalledTimes(1)
    expect(result.current.proiezione?.fase).toBe('sala')
    act(() => void vi.advanceTimersByTime(inizioDi('conto') - inizioDi('sala')))
    expect(result.current.proiezione).toMatchObject({ fase: 'conto', numero: 3 })
    expect(alFilm).not.toHaveBeenCalled()
    act(() => void vi.advanceTimersByTime(DURATA_PROIEZIONE - inizioDi('conto')))
    expect(alFilm).toHaveBeenCalledWith('disco')
    expect(result.current.proiezione).toBeNull()
  })

  it('con meno animazioni il film parte subito, senza passare dalla sala', () => {
    movimento(true)
    const inSala = vi.fn()
    const alFilm = vi.fn()
    const { result } = renderHook(() => useProiezione<string>({ inSala, alFilm }))
    act(() => result.current.proietta('disco', 'Alien'))
    expect(alFilm).toHaveBeenCalledWith('disco')
    expect(inSala).not.toHaveBeenCalled()
    expect(result.current.proiezione).toBeNull()
  })

  it('uscendo a metà non parte niente', () => {
    vi.useFakeTimers()
    movimento(false)
    const alFilm = vi.fn()
    const { result, unmount } = renderHook(() => useProiezione<string>({ inSala: vi.fn(), alFilm }))
    act(() => result.current.proietta('disco', 'Alien'))
    unmount()
    vi.advanceTimersByTime(DURATA_PROIEZIONE + 100)
    expect(alFilm).not.toHaveBeenCalled()
  })
})
