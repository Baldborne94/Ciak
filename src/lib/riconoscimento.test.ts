import { describe, it, expect, vi } from 'vitest'
import { senzaEpisodio } from './riconoscimento'

// Dopo «Scegli il titolo»: quanti file sono della serie scelta ma non dicono
// che episodio sono, e restano quindi fra gli «Altri episodi».
describe('senzaEpisodio', () => {
  it('conta i file di una serie senza numero d’episodio', () => {
    const salvati = new Map([
      ['a', { media_type: 'tv' as const, stagione: 1, episodio: 2 }],
      ['b', { media_type: 'tv' as const, stagione: 1, episodio: null }],
      ['c', { media_type: 'tv' as const, stagione: null, episodio: null }],
    ])
    expect(senzaEpisodio(salvati)).toBe(2)
  })

  it('un film non ha episodi: non conta', () => {
    expect(senzaEpisodio(new Map([['f', { media_type: 'movie' as const, stagione: null, episodio: null }]]))).toBe(0)
  })
})

// Con la sessione scaduta (il login non ha potuto rinnovarla mentre il NAS si
// riavviava) ogni salvataggio torna 401: il riconoscimento ci provava per ogni
// file, migliaia di richieste e «5454 passaggi su 5454 non riusciti».
describe('riconosciNuovi con la sessione scaduta', () => {
  it('al primo 401 smette, e lo dice una volta', async () => {
    vi.resetModules()
    const memoria = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => memoria.get(k) ?? null,
      setItem: (k: string, v: string) => void memoria.set(k, v),
      removeItem: (k: string) => void memoria.delete(k),
    })
    const registra = vi.fn()
    vi.doMock('./logFailure', () => ({ logFailure: () => registra }))
    vi.doMock('./tmdb', async (originale) => ({
      ...(await originale<object>()),
      searchMulti: vi.fn(async () => []),
    }))
    const salva = vi.fn()
    vi.doMock('./streaming', async (originale) => {
      const vero = await originale<typeof import('./streaming')>()
      salva.mockImplementation(async () => {
        throw new vero.ErroreSessione('JWT expired')
      })
      return { ...vero, salvaStreaming: salva }
    })
    const { riconosciNuovi } = await import('./riconoscimento')
    const video = Array.from({ length: 20 }, (_, i) => ({
      id: `loc-${i}`,
      name: `Film numero ${i} (2001).mkv`,
      size: 1,
      mimeType: 'video/x-matroska',
      cartella: null,
    }))
    await riconosciNuovi('u1', video, new Map())
    // Tre alla volta: al più le tre già partite, non venti.
    expect(salva.mock.calls.length).toBeLessThanOrEqual(3)
    expect(registra).toHaveBeenCalledTimes(1)
    expect(String(registra.mock.calls[0][0])).toMatch(/sessione è scaduta/)
    vi.unstubAllGlobals()
    vi.doUnmock('./logFailure')
    vi.doUnmock('./tmdb')
    vi.doUnmock('./streaming')
  })
})
