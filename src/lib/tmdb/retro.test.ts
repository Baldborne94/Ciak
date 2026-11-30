import { describe, it, expect, vi } from 'vitest'

// Il retro della custodia: una richiesta sola, e la trama inglese dove manca
// quella italiana, invece di un retro vuoto.

const chiamate = vi.hoisted(() => [] as string[])
vi.mock('./client', () => ({
  tmdbFetch: vi.fn(async (path: string, params: Record<string, string> = {}) => {
    chiamate.push(`${path}${params.language ? ` ${params.language}` : ''}`)
    if (path === '/movie/348') return { overview: 'Nello spazio…', tagline: 'Il nono passeggero', backdrop_path: '/b.jpg', runtime: 117 }
    if (path === '/tv/1399') return params.language === 'en-US' ? { overview: 'Seven noble families fight…' } : { overview: '  ', tagline: '', backdrop_path: null, episode_run_time: [55] }
    throw new Error(`inatteso: ${path}`)
  }),
}))

const { getRetroCustodia } = await import('./retro')

describe('getRetroCustodia', () => {
  it('trama, slogan, immagine e durata da una richiesta sola', async () => {
    chiamate.length = 0
    expect(await getRetroCustodia('movie', 348)).toEqual({ trama: 'Nello spazio…', slogan: 'Il nono passeggero', immagine: '/b.jpg', durata: 117 })
    expect(chiamate).toEqual(['/movie/348'])
  })

  it('senza trama italiana prende quella inglese; di una serie, la durata di un episodio', async () => {
    expect(await getRetroCustodia('tv', 1399)).toEqual({ trama: 'Seven noble families fight…', slogan: null, immagine: null, durata: 55 })
  })
})
