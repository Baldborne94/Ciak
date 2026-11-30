import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'
import { searchMulti, searchPerson, searchCompany, searchCollection } from './tmdb'
import type { MediaItem, Person, Company, Collection } from './types'
import type { Mode } from './filtriRicerca'
import { getPageState, setPageState } from './pageStateCache'

interface SearchCache {
  titles: MediaItem[]
  people: Person[]
  studios: Company[]
  collections: Collection[]
}

// I risultati di Cerca per la query e la scheda correnti. Tornando indietro
// si riprendono dalla cache della pagina, così i risultati ci sono subito e
// ScrollManager può ritrovare la posizione invece di scorrere su una pagina vuota.
export function useRicercaCatalogo(query: string, mode: Mode) {
  const location = useLocation()
  const navType = useNavigationType()
  const cached = navType === 'POP' ? getPageState<SearchCache>(location.key) : undefined
  const restoredFromCache = useRef(!!cached)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [titles, setTitles] = useState<MediaItem[]>(cached?.titles ?? [])
  const [people, setPeople] = useState<Person[]>(cached?.people ?? [])
  const [studios, setStudios] = useState<Company[]>(cached?.studios ?? [])
  const [collections, setCollections] = useState<Collection[]>(cached?.collections ?? [])

  useEffect(() => {
    if (!titles.length && !people.length && !studios.length && !collections.length) return
    setPageState<SearchCache>(location.key, { titles, people, studios, collections })
  }, [location.key, titles, people, studios, collections])

  useEffect(() => {
    // Appena ripresi dalla cache non si richiede niente.
    if (restoredFromCache.current) {
      restoredFromCache.current = false
      return
    }
    if (!query.trim()) {
      setTitles([]); setPeople([]); setStudios([]); setCollections([])
      return
    }
    setLoading(true)
    setError(null)
    // Flag di cancellazione: digitando in fretta più richieste partono in
    // parallelo; senza questo, una risposta lenta di una query vecchia potrebbe
    // sovrascrivere i risultati di quella corrente.
    let cancelled = false
    const run =
      mode === 'people' ? searchPerson(query).then((r) => { if (!cancelled) setPeople(r) })
      : mode === 'studios' ? searchCompany(query).then((r) => { if (!cancelled) setStudios(r) })
      : mode === 'collections' ? searchCollection(query).then((r) => { if (!cancelled) setCollections(r) })
      // Titoli (anche anime/cartoni): cerca per nome; il filtro "kind" è applicato lato client.
      : searchMulti(query).then((r) => { if (!cancelled) setTitles(r) })
    run
      .catch((e: Error) => { if (!cancelled) setError(e.message) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [query, mode])

  return { loading, error, titles, people, studios, collections }
}
