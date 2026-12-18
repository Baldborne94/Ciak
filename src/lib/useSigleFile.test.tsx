import { afterEach, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useSigleLettore } from './useSigleLettore'
import type { VoceStreaming } from './streaming'

vi.mock('./sigleOnline', () => ({
  sigleEpisodio: async () => ({ inizio: { da: 80, a: 170 }, finale: { da: 1300 } }),
}))

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

const voce = {
  drive_file_id: 'jf-1', nome_file: 'episodio.mkv', media_type: 'tv', tmdb_id: 1, stagione: 1, episodio: 2,
} as VoceStreaming

it('preferisce i capitoli e mostra la coda anche quando mancano più di 100 secondi', async () => {
  const v = document.createElement('video')
  Object.defineProperty(v, 'duration', { value: 1400 })
  const capitoli = [{ inizio: 345, nome: 'OP' }, { inizio: 435, nome: 'A' }, { inizio: 1250, nome: 'ED' }]
  const { result } = renderHook(() => useSigleLettore({ current: v }, voce, true, vi.fn(), capitoli))
  await act(async () => {})
  const vai = (t: number) => act(() => {
    v.currentTime = t
    result.current.suTempo(v)
  })
  vai(100)
  expect(result.current.siglaSaltabile).toBe(false)
  vai(347)
  expect(result.current.siglaSaltabile).toBe(true)
  act(() => result.current.saltaSigla())
  expect(v.currentTime).toBe(435)
  vai(1249.99)
  expect(result.current.cartelloProssimo).toBe(false)
  vai(1250)
  expect(result.current.cartelloProssimo).toBe(true)
  vai(1200)
  expect(result.current.cartelloProssimo).toBe(false)
})

it('usa la copia NAS solo per il file giusto e non sposta la sigla di tutta la serie', async () => {
  vi.stubGlobal('__CIAK__', {})
  const fetchIndice = vi.fn(async () => Response.json({ durata: 1291, inizio: { da: 0, a: 29.1 }, finale: null }))
  vi.stubGlobal('fetch', fetchIndice)
  const v = document.createElement('video')
  Object.defineProperty(v, 'duration', { value: 1291 })
  const { result } = renderHook(() => useSigleLettore({ current: v }, voce, true, vi.fn()))
  await act(async () => {})
  expect(fetchIndice).toHaveBeenCalledWith('/api/tempi-file', expect.objectContaining({ body: voce.nome_file }))
  act(() => result.current.suTempo(v))
  act(() => result.current.saltaSigla())
  expect(v.currentTime).toBe(29.1)
  v.currentTime = 31
  act(() => result.current.fineSiglaQui())
  expect(result.current.testoEsatte).toContain('0:31')
  expect(localStorage.getItem('ciak:punti-sigla:tv-1')).toBeNull()
})
