import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ATTESA_MASSIMA_MS, daAspettare, dimenticaPreparati, useAttesaSottotitoli, usePreparaProssimo } from './attesaSottotitoli'
import type { StatoSottotitoli } from './useSottotitoli'

vi.mock('./logFailure', () => ({ logFailure: () => vi.fn() }))
vi.mock('./jellyfin', () => ({
  infoVideoJellyfin: vi.fn(async () => ({ sorgente: 's', sottotitoli: [{ indice: 3 }, { indice: 4 }] })),
  sottotitoliDaChiedere: (tutti: unknown[]) => tutti,
  sottotitoloJellyfin: (id: string, _info: unknown, indice: number) => `https://casa/${id}/${indice}.vtt`,
}))

// Il film partiva senza sottotitoli finché Jellyfin non li aveva estratti dal
// file (secondi, la prima volta), e le prime battute si perdevano.
describe('daAspettare', () => {
  it('aspetta chi li tiene accesi, finché non ne arriva nessuno', () => {
    expect(daAspettare('it', 'cerco')).toBe(true)
    expect(daAspettare('it', 'pronti')).toBe(false)
  })

  it('chi li ha spenti, o un video senza, parte subito', () => {
    expect(daAspettare(null, 'cerco')).toBe(false)
    expect(daAspettare('it', 'nessuno')).toBe(false)
    expect(daAspettare('it', 'errore')).toBe(false)
  })
})

describe('useAttesaSottotitoli', () => {
  let video: { paused: boolean; ended: boolean; play: ReturnType<typeof vi.fn>; pause: ReturnType<typeof vi.fn> }
  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
    video = { paused: false, ended: false, play: vi.fn(() => Promise.resolve()), pause: vi.fn(() => (video.paused = true)) }
  })
  afterEach(() => vi.useRealTimers())
  const ref = () => ({ current: video as unknown as HTMLVideoElement })
  const el = () => video as unknown as HTMLVideoElement

  it('la partenza da sola si ferma finché i sottotitoli non arrivano, poi riparte', () => {
    const videoRef = ref()
    const { result, rerender } = renderHook(({ stato }: { stato: StatoSottotitoli }) => useAttesaSottotitoli(videoRef, 'jf-1', stato), {
      initialProps: { stato: 'cerco' },
    })
    expect(result.current.inAttesa).toBe(true)
    expect(result.current.fermo).toBe(false)
    act(() => result.current.suPlay(el()))
    expect(video.pause).toHaveBeenCalledTimes(1)
    expect(result.current.fermo).toBe(true)
    rerender({ stato: 'pronti' })
    expect(result.current.inAttesa).toBe(false)
    expect(result.current.fermo).toBe(false)
    expect(video.play).toHaveBeenCalledTimes(1)
  })

  it('non aspetta più di ATTESA_MASSIMA_MS', () => {
    const { result } = renderHook(() => useAttesaSottotitoli(ref(), 'jf-1', 'cerco'))
    act(() => result.current.suPlay(el()))
    act(() => vi.advanceTimersByTime(ATTESA_MASSIMA_MS))
    expect(result.current.inAttesa).toBe(false)
    expect(video.play).toHaveBeenCalledTimes(1)
  })

  it('«Guarda senza aspettare» riparte subito', () => {
    const { result } = renderHook(() => useAttesaSottotitoli(ref(), 'jf-1', 'cerco'))
    act(() => result.current.suPlay(el()))
    act(() => result.current.guardaSubito())
    expect(result.current.inAttesa).toBe(false)
    expect(video.play).toHaveBeenCalledTimes(1)
  })

  it('chi preme play durante l’attesa vince: niente pausa, niente partenza doppia', () => {
    const videoRef = ref()
    const { result, rerender } = renderHook(({ stato }: { stato: StatoSottotitoli }) => useAttesaSottotitoli(videoRef, 'jf-1', stato), {
      initialProps: { stato: 'cerco' },
    })
    act(() => result.current.suPlay(el()))
    video.paused = false
    act(() => result.current.suPlay(el()))
    expect(result.current.inAttesa).toBe(false)
    expect(video.pause).toHaveBeenCalledTimes(1)
    rerender({ stato: 'pronti' })
    expect(video.play).not.toHaveBeenCalled()
  })

  it('un video che non è partito da solo non si fa partire', () => {
    const videoRef = ref()
    const { rerender } = renderHook(({ stato }: { stato: StatoSottotitoli }) => useAttesaSottotitoli(videoRef, 'jf-1', stato), {
      initialProps: { stato: 'cerco' },
    })
    rerender({ stato: 'pronti' })
    expect(video.play).not.toHaveBeenCalled()
  })

  it('coi sottotitoli spenti non aspetta, e non tocca il video', () => {
    localStorage.setItem('ciak:sottotitoli-lingua', '')
    const { result } = renderHook(() => useAttesaSottotitoli(ref(), 'jf-1', 'cerco'))
    expect(result.current.inAttesa).toBe(false)
    act(() => result.current.suPlay(el()))
    expect(video.pause).not.toHaveBeenCalled()
  })
})

// I sottotitoli dentro il file Jellyfin li estrae la prima volta che li si
// chiede: quelli dell'episodio dopo si chiedono mentre si guarda questo.
describe('usePreparaProssimo', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    dimenticaPreparati()
    vi.stubGlobal('fetch', vi.fn(async () => ({ text: async () => 'WEBVTT' })))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('dopo il primo minuto chiede a Jellyfin i sottotitoli dell’episodio dopo, una volta sola', async () => {
    const video = { currentTime: 30 }
    const videoRef = { current: video as unknown as HTMLVideoElement }
    const { rerender } = renderHook(() => usePreparaProssimo(videoRef, 'jf-dopo'))
    await act(async () => vi.advanceTimersByTime(10_000))
    expect(fetch).not.toHaveBeenCalled()
    video.currentTime = 90
    await act(async () => vi.advanceTimersByTime(5_000))
    expect(vi.mocked(fetch).mock.calls.map((c) => c[0])).toEqual(['https://casa/jf-dopo/3.vtt', 'https://casa/jf-dopo/4.vtt'])
    rerender()
    await act(async () => vi.advanceTimersByTime(20_000))
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('un episodio che non viene dal server di casa non chiede niente', async () => {
    const videoRef = { current: { currentTime: 300 } as unknown as HTMLVideoElement }
    renderHook(() => usePreparaProssimo(videoRef, 'loc-abc'))
    await act(async () => vi.advanceTimersByTime(10_000))
    expect(fetch).not.toHaveBeenCalled()
  })
})
