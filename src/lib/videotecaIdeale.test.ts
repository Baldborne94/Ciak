import { it, expect } from 'vitest'
import { filmDaCercare } from './sottotitoli'
import { scegliAbbinamento, abbinamentoDa } from './streaming'
import type { MediaItem, UserTitle } from './types'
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

it('mostra Gangs of New York tra i presenti dopo la ricerca con anno duplicato', () => {
  const name = 'Gangs.Of.New.York.2002.REMASTERED.2002.1080p.BrRip.x264.BOKUTOX.YIFY.mp4'
  const nome = filmDaCercare(name, 'Gangs of New York REMASTERED (2002) [1080p]', null)
  const title = 'Gangs of New York'
  expect(nome.titolo.toLowerCase()).toBe(title.toLowerCase())
  expect(nome.anno).toBe(2002)
  const risultato = { id: 3131, title, mediaType: 'movie', releaseDate: '2002-12-20' } as MediaItem
  const scelto = scegliAbbinamento(nome, [risultato])
  expect(scelto).toBe(risultato)
  const archivio = new Map([[name, abbinamentoDa(scelto!, nome) as VoceStreaming]])
  expect(confrontaIdeale([{ ...film(3131, null, true), title }], [{ id: name }], archivio))
    .toMatchObject([{ presente: true, storico: false }])
})
