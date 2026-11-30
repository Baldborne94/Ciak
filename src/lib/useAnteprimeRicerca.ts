import { useEffect, useState } from 'react'
import { logFailure } from './logFailure'
import { getTrending, resolvePeople, resolveStudios, resolveSagaIds } from './tmdb'
import type { MediaItem, Person, Company, Collection } from './types'
import type { Mode } from './filtriRicerca'

// Elenchi scelti a mano, risolti in entità vere di TMDB per le anteprime di
// Cerca a campo vuoto.
const FAMOUS_STUDIOS = ['Pixar', 'Studio Ghibli', 'A24', 'Marvel Studios', 'Warner Bros. Pictures', 'DreamWorks Animation', 'Universal Pictures', 'Walt Disney Pictures', 'Lucasfilm', 'Columbia Pictures']
// Le saghe per id TMDB: cercate per nome trovavano anche i documentari sul «making of».
// Harry Potter 1241 · Star Wars 10 · LOTR 119 · Avengers 86311 · Jurassic 328
// Fast&Furious 9485 · James Bond 645 · Pirates 295 · Dark Knight 263 · Toy Story 10194
const FAMOUS_SAGAS = [1241, 10, 119, 86311, 328, 9485, 645, 295, 263, 10194]
const FAMOUS_ACTORS = ['Al Pacino', 'Robert De Niro', 'Meryl Streep', 'Leonardo DiCaprio', 'Tom Hanks', 'Denzel Washington', 'Anthony Hopkins', 'Morgan Freeman', 'Cate Blanchett', 'Joaquin Phoenix', 'Christian Bale', 'Daniel Day-Lewis', 'Natalie Portman', 'Gary Oldman', 'Brad Pitt']

// Le anteprime a campo vuoto: si caricano solo per la scheda aperta, e una
// volta sola, perché chi cerca non le vedrà mai.
export function useAnteprimeRicerca(mode: Mode, query: string) {
  const [previewTitles, setPreviewTitles] = useState<MediaItem[]>([])
  const [famousActors, setFamousActors] = useState<Person[]>([])
  const [famousStudios, setFamousStudios] = useState<Company[]>([])
  const [famousSagas, setFamousSagas] = useState<Collection[]>([])

  useEffect(() => {
    if (query.trim()) return
    if (mode === 'titles' && previewTitles.length === 0) {
      getTrending().then(setPreviewTitles).catch(logFailure('tendenze non caricate'))
    }
    if (mode === 'people' && famousActors.length === 0) {
      resolvePeople(FAMOUS_ACTORS).then(setFamousActors).catch(logFailure('attori non caricati'))
    }
    if (mode === 'studios' && famousStudios.length === 0) {
      resolveStudios(FAMOUS_STUDIOS).then(setFamousStudios).catch(logFailure('studi non caricati'))
    }
    if (mode === 'collections' && famousSagas.length === 0) {
      resolveSagaIds(FAMOUS_SAGAS).then(setFamousSagas).catch(logFailure('saghe non caricate'))
    }
  }, [mode, query, previewTitles.length, famousActors.length, famousStudios.length, famousSagas.length])

  return { previewTitles, famousActors, famousStudios, famousSagas }
}
