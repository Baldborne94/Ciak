import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import type { TitleFacts } from './types'

// Registi e attori dei titoli del negozio: dalla cache delle Statistiche
// quando ci sono, dal catalogo una volta sola quando mancano, e un titolo che
// non risponde non deve né fermare gli altri né sparire in silenzio.

const fetchTitleFacts = vi.fn<(tipo: string, id: number) => Promise<TitleFacts>>()
vi.mock('./tmdb', () => ({ fetchTitleFacts: (tipo: string, id: number) => fetchTitleFacts(tipo, id) }))
const registra = vi.fn()
vi.mock('./logFailure', () => ({ logFailure: (contesto: string) => (e: unknown) => registra(contesto, e) }))

import { usePersoneTitoli } from './usePersoneTitoli'
import { cacheFacts, getCachedFacts } from './titleFactsCache'

const fatti = (regista: string, cast: string[], runtime: number | null = null): TitleFacts => ({ genres: [], directors: [regista], cast, runtime, year: null, episodes: null })

beforeEach(() => {
  localStorage.clear()
  fetchTitleFacts.mockReset()
  registra.mockReset()
})

describe('usePersoneTitoli', () => {
  it('ciò che è già in cache non si richiede; con la durata, per il commesso', () => {
    cacheFacts(new Map([['movie-348', fatti('Ridley Scott', ['Sigourney Weaver'], 117)]]))
    const { result } = renderHook(() => usePersoneTitoli(['movie-348']))
    expect(result.current.persone.get('movie-348')).toEqual({ registi: ['Ridley Scott'], attori: ['Sigourney Weaver'], durata: 117 })
    expect(result.current.mancanti).toBe(0)
    expect(fetchTitleFacts).not.toHaveBeenCalled()
  })

  it('chiede al catalogo solo i titoli che mancano, col tipo giusto, e li mette in cache', async () => {
    cacheFacts(new Map([['movie-348', fatti('Ridley Scott', [])]]))
    fetchTitleFacts.mockImplementation(async (tipo, id) => fatti(`${tipo} ${id}`, ['Attrice']))
    const { result } = renderHook(() => usePersoneTitoli(['movie-348', 'movie-679', 'tv-126308']))
    // Subito dice quanti ne mancano: gli scaffali si riempiono man mano.
    expect(result.current.mancanti).toBe(2)
    await waitFor(() => expect(result.current.mancanti).toBe(0))
    expect(fetchTitleFacts.mock.calls.sort()).toEqual([
      ['movie', 679],
      ['tv', 126308],
    ])
    expect(result.current.persone.get('tv-126308')).toEqual({ registi: ['tv 126308'], attori: ['Attrice'], durata: null })
    expect(result.current.persone.get('movie-348')?.registi).toEqual(['Ridley Scott'])
    // La prossima visita, e le Statistiche, non li richiedono.
    expect(getCachedFacts(['movie-679']).get('movie-679')?.directors).toEqual(['movie 679'])
  })

  it('un titolo che non risponde non ferma gli altri, e lo si dice una volta col totale', async () => {
    fetchTitleFacts.mockImplementation(async (_tipo, id) => {
      if (id !== 1) throw new Error('TMDB 500')
      return fatti('Uno', [])
    })
    const { result } = renderHook(() => usePersoneTitoli(['movie-1', 'movie-2', 'movie-3']))
    await waitFor(() => expect(registra).toHaveBeenCalled())
    expect(result.current.persone.get('movie-1')?.registi).toEqual(['Uno'])
    expect(result.current.persone.has('movie-2')).toBe(false)
    expect(result.current.mancanti).toBe(2)
    expect(registra).toHaveBeenCalledTimes(1)
    expect(String(registra.mock.calls[0][1])).toContain('2 titoli su 3')
  })

  it('senza titoli non chiede niente', () => {
    const { result } = renderHook(() => usePersoneTitoli([]))
    expect(result.current.persone.size).toBe(0)
    expect(fetchTitleFacts).not.toHaveBeenCalled()
  })
})
