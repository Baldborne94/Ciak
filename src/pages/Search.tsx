import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import StudioCard from '../components/StudioCard'
import PersonCard from '../components/PersonCard'
import CollectionCard from '../components/CollectionCard'
import PageHeader from '../components/PageHeader'
import MediaGrid from '../components/MediaGrid'
import BarraFiltriTitoli from '../components/BarraFiltriTitoli'
import SfogliaAnimazione from '../components/SfogliaAnimazione'
import AnteprimaTitoli from '../components/AnteprimaTitoli'
import { EmptyState, ErrorState } from '../components/States'
import { ScheletroLocandine } from '../components/Scheletri'
import {
  ROLES,
  filtraEOrdina,
  filtraPerRuolo,
  filtraRisultati,
  filtraSenzaOrdinare,
  isAnimazione,
  tendenzePerTipo,
  type FiltriTitoli,
  type Mode,
  type TitleSort,
} from '../lib/filtriRicerca'
import type { MediaItem } from '../lib/types'
import { usePersistedState } from '../lib/usePersistedState'
import { useRicercaCatalogo } from '../lib/useRicercaCatalogo'
import { useAnteprimeRicerca } from '../lib/useAnteprimeRicerca'
import { useGeneriRicerca } from '../lib/useGeneriRicerca'

// Gli strumenti AI (Canzone, Foto) vivono ora nell'hub "/ai"; qui Cerca fa
// solo ricerca nel catalogo: titoli, persone, studi, saghe.
const MODES: { value: Mode; label: string; icon: string; placeholder?: string }[] = [
  { value: 'titles', label: 'Titoli', icon: '🎬', placeholder: 'Cerca un film, una serie, un anime… (IT o EN)' },
  { value: 'people', label: 'Persone', icon: '🌟', placeholder: 'Cerca attore, regista, compositore…' },
  { value: 'studios', label: 'Studi', icon: '🏛️', placeholder: 'Cerca uno studio… (es. Pixar, A24, Ghibli)' },
  { value: 'collections', label: 'Saghe', icon: '📚', placeholder: 'Cerca una saga… (es. Harry Potter, Marvel)' },
]

export default function Search() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const rawMode = params.get('mode')
  // Old links used mode=anime / mode=cartoons; those now live under Titoli.
  const mode: Mode = MODES.some((m) => m.value === rawMode) ? (rawMode as Mode) : 'titles'

  // Vecchi link agli strumenti AI (un tempo schede di Cerca) → hub /ai.
  useEffect(() => {
    if (rawMode === 'song') navigate('/ai?tab=song', { replace: true })
    else if (rawMode === 'image') navigate('/ai?tab=image', { replace: true })
  }, [rawMode, navigate])

  const [input, setInput] = useState(query)
  const { loading, error, titles, people, studios, collections } = useRicercaCatalogo(query, mode)

  const [filtri, setFiltri] = useState<FiltriTitoli>({
    kind: rawMode === 'anime' || rawMode === 'cartoons' ? rawMode : 'all',
    minRating: 0,
    year: '',
    lang: '',
  })
  const [sortBy, setSortBy] = useState<TitleSort>('relevance')
  const [role, setRole] = useState('all')
  const { kind } = filtri
  const cambiaFiltri = useCallback((cambio: Partial<FiltriTitoli>) => setFiltri((f) => ({ ...f, ...cambio })), [])

  const { genreBrowseType, genres, tvGenres, browseGenre, setBrowseGenre } = useGeneriRicerca(mode, kind)
  // Recent search terms (persisted), shown as quick chips when the field is empty.
  const [recentSearches, setRecentSearches] = usePersistedState<string[]>('ciak.search.recents', [])
  const { previewTitles, famousActors, famousStudios, famousSagas } = useAnteprimeRicerca(mode, query)

  const activeMode = MODES.find((m) => m.value === mode) ?? MODES[0]
  const isAnimationKind = isAnimazione(kind)

  // Debounced auto-search: update URL params 400ms after the user stops typing.
  useEffect(() => {
    const trimmed = input.trim()
    if (trimmed === query) return // no actual change
    const timer = setTimeout(() => {
      setParams((prev) => {
        const next = new URLSearchParams(prev)
        if (trimmed) next.set('q', trimmed)
        else next.delete('q')
        return next
      })
    }, 400)
    return () => clearTimeout(timer)
  }, [input, query]) // eslint-disable-line react-hooks/exhaustive-deps

  // Remember committed searches (most recent first, deduped, capped at 8).
  useEffect(() => {
    const q = query.trim()
    if (!q) return
    setRecentSearches((prev) => [q, ...prev.filter((t) => t.toLowerCase() !== q.toLowerCase())].slice(0, 8))
  }, [query]) // eslint-disable-line react-hooks/exhaustive-deps

  // Le liste di anime e cartoni filtrano senza riordinare: le loro pagine
  // arrivano già ordinate dal server (vedi filtraSenzaOrdinare).
  const filtraBrowse = useCallback((items: MediaItem[]) => filtraSenzaOrdinare(items, filtri), [filtri])
  const filteredTitles = useMemo(() => filtraRisultati(titles, filtri, sortBy), [titles, filtri, sortBy])
  const filteredTrending = useMemo(
    () => filtraEOrdina(tendenzePerTipo(previewTitles, kind), filtri, sortBy),
    [previewTitles, kind, filtri, sortBy],
  )
  const filteredPeople = useMemo(() => filtraPerRuolo(people, role), [people, role])

  function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    const next = new URLSearchParams(params)
    if (input.trim()) next.set('q', input.trim())
    else next.delete('q')
    next.set('mode', mode)
    setParams(next)
  }

  function switchMode(m: Mode) {
    const next = new URLSearchParams(params)
    next.set('mode', m)
    setParams(next)
  }

  // Clear the field and return to the idle preview state.
  function clearSearch() {
    setInput('')
    const next = new URLSearchParams(params)
    next.delete('q')
    setParams(next)
  }

  // Re-run a saved recent search immediately.
  function runRecent(term: string) {
    setInput(term)
    const next = new URLSearchParams(params)
    next.set('q', term)
    setParams(next)
  }

  return (
    <div>
      <PageHeader
        eyebrow="Catalogo"
        title="Cerca & Esplora"
        subtitle="Titoli, anime, cartoni, persone, studi e saghe."
      />

      {/* Mode selector — catalog/entity tabs */}
      <div className="mb-4 flex items-stretch gap-1 overflow-x-auto border-b border-theatre-800 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {MODES.map((m) => (
          <button
            key={m.value}
            onClick={() => switchMode(m.value)}
            className={`-mb-px whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition ${
              mode === m.value
                ? 'border-projector text-projector'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {m.icon} {m.label}
          </button>
        ))}
      </div>

      {/* Search bar */}
      <form onSubmit={onSubmit} className="mb-6 flex gap-2">
        <div className="relative flex-1">
          <input
            aria-label={activeMode.placeholder}
            value={input}
            onChange={(e) => {
              const v = e.target.value
              setInput(v)
              // Emptying the field resets to the idle preview state.
              if (v === '' && query) {
                const next = new URLSearchParams(params)
                next.delete('q')
                setParams(next)
              }
            }}
            placeholder={activeMode.placeholder}
            className="input-cine w-full pr-10"
            autoFocus
          />
          {input && (
            <button
              type="button"
              onClick={clearSearch}
              aria-label="Pulisci ricerca"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-lg text-zinc-500 transition hover:text-zinc-200"
            >
              ✕
            </button>
          )}
        </div>
        <button type="submit" aria-label="Cerca" className="btn-ghost whitespace-nowrap px-4">
          🔍
        </button>
      </form>

      {/* Recent searches — quick chips when the field is empty */}
      {!query.trim() && recentSearches.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-2">
          <span className="text-xs uppercase tracking-wider text-zinc-500">Ricerche recenti</span>
          {recentSearches.map((term) => (
            <button
              key={term}
              onClick={() => runRecent(term)}
              className="rounded-full border border-theatre-700 bg-theatre-900/60 px-3 py-1 text-sm text-zinc-300 transition hover:border-projector/40 hover:text-projector"
            >
              {term}
            </button>
          ))}
          <button
            onClick={() => setRecentSearches([])}
            className="text-xs text-zinc-500 hover:text-zinc-300"
          >
            ✕ Cancella
          </button>
        </div>
      )}

      {mode === 'titles' && (
        <BarraFiltriTitoli
          filtri={filtri}
          sortBy={sortBy}
          affinamenti={query.trim() !== '' || isAnimationKind}
          onFiltri={cambiaFiltri}
          onSort={setSortBy}
        />
      )}

      {/* People-mode role filter */}
      {mode === 'people' && query.trim() && people.length > 0 && (
        <div className="mb-8 flex flex-wrap items-center gap-2 rounded-xl border border-theatre-800 bg-theatre-900/40 p-4">
          <span className="text-xs uppercase tracking-wider text-zinc-500">Ruolo</span>
          {ROLES.map((r) => (
            <button
              key={r.value}
              onClick={() => setRole(r.value)}
              className={`rounded-md px-3 py-1.5 text-sm transition ${
                role === r.value
                  ? 'bg-projector text-theatre-950'
                  : 'bg-theatre-800 text-zinc-300 hover:bg-theatre-700'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      )}

      {/* ── Search modes (titoli, persone, studi, saghe) ── */}
      {loading ? (
        <ScheletroLocandine etichetta="Sfoglio la pellicola…" />
      ) : error ? (
        <ErrorState title="Ricerca non riuscita" message={error} />
      ) : !query.trim() ? (
        mode === 'titles' ? (
          isAnimazione(kind) ? (
            <SfogliaAnimazione
              kind={kind}
              sortBy={sortBy}
              tvGenres={tvGenres}
              browseGenre={browseGenre}
              onGenre={setBrowseGenre}
              filterFn={filtraBrowse}
            />
          ) : (
            <AnteprimaTitoli trending={filteredTrending} kind={kind} genreBrowseType={genreBrowseType} genres={genres} />
          )
        ) : mode === 'people' ? (
          <div>
            <h2 className="mb-4 font-display text-xl tracking-wide text-zinc-100">
              🌟 Attori celebri
            </h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
              {famousActors.map((p) => <PersonCard key={p.id} p={p} />)}
            </div>
          </div>
        ) : mode === 'studios' ? (
          <div>
            <h2 className="mb-4 font-display text-xl tracking-wide text-zinc-100">
              🏛️ Studi celebri
            </h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
              {famousStudios.map((c) => <StudioCard key={c.id} c={c} />)}
            </div>
          </div>
        ) : (
          <div>
            <h2 className="mb-4 font-display text-xl tracking-wide text-zinc-100">
              📚 Saghe celebri
            </h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
              {famousSagas.map((c) => <CollectionCard key={c.id} c={c} />)}
            </div>
          </div>
        )
      ) : mode === 'titles' ? (
        filteredTitles.length === 0 ? (
          <EmptyState title="Nessun risultato" message={`Nessun titolo per "${query}" con i filtri attuali.`} />
        ) : (
          <MediaGrid items={filteredTitles} />
        )
      ) : mode === 'people' ? (
        filteredPeople.length === 0 ? (
          <EmptyState title="Nessuna persona trovata" message={`Nessun risultato per "${query}" in questo ruolo.`} />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
            {filteredPeople.map((p) => <PersonCard key={p.id} p={p} />)}
          </div>
        )
      ) : mode === 'studios' ? (
        studios.length === 0 ? (
          <EmptyState title="Nessuno studio trovato" message={`Nessun risultato per "${query}".`} />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
            {studios.map((c) => <StudioCard key={c.id} c={c} />)}
          </div>
        )
      ) : (
        // collections
        collections.length === 0 ? (
          <EmptyState title="Nessuna saga trovata" message={`Nessun risultato per "${query}".`} />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
            {collections.map((c) => <CollectionCard key={c.id} c={c} />)}
          </div>
        )
      )}
    </div>
  )
}
