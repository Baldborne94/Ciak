import { it, expect } from 'vitest'
import type { UserTitle } from './types'
import type { VoceStreaming } from './streaming'
import { confrontaIdeale } from './videotecaIdeale'

const film = (tmdb_id: number, personal_rating: number | null, is_favorite = false) =>
  ({ tmdb_id, personal_rating, is_favorite, media_type: 'movie', title: '9' } as UserTitle)
const voce = (tmdb_id: number, media_type = 'movie') => ({ tmdb_id, media_type } as VoceStreaming)

it('include preferiti senza voto e voti da quattro, esclude serie e voti inferiori', () => {
  const titoli = [film(1, 4), film(2, 3.5), film(3, null, true), film(4, 5, true), { ...film(5, 5), media_type: 'tv' as const }]
  expect(confrontaIdeale(titoli, [], new Map()).map(r => r.film.tmdb_id)).toEqual([4, 3, 1])
})

it('segue aggiunte e rimozioni senza confondere omonimi, serie o vecchie copie', () => {
  const titoli = [film(1, 5), film(2, 4)]
  const archivio = new Map([['vecchio', voce(1)], ['nuovo', voce(1)], ['serie', voce(2, 'tv')]])
  const leggi = (...ids: string[]) => confrontaIdeale(titoli, ids.map(id => ({ id })), archivio)
  expect(leggi('serie')).toMatchObject([{ presente: false, storico: true }, { presente: false, storico: false }])
  expect(leggi('nuovo', 'serie')).toMatchObject([{ presente: true, storico: false }, { presente: false }])
  expect(leggi('nuovo', 'vecchio').filter(r => r.presente)).toHaveLength(1)
  expect(leggi()[0].presente).toBe(false)
})
