import { useCallback, useEffect, useMemo, useState } from 'react'
import { logFailure } from '../lib/logFailure'
import PageHeader from '../components/PageHeader'
import SavedTitleCard from '../components/SavedTitleCard'
import GuardaOra from '../components/GuardaOra'
import { useVideoteca } from '../lib/useVideoteca'
import { EmptyState, ErrorState } from '../components/States'
import { ScheletroLocandine } from '../components/Scheletri'
import { FilterBar, FilterGroup, ChipGroup, RatingSlider, filterSelectClass } from '../components/FilterBar'
import { useAuth } from '../lib/auth'
import { useToast } from '../lib/toastCtx'
import {
  getWatchlistPublic,
  listByStatus,
  listWatchlist,
  setWatchlistPublic,
  upsertUserTitle,
} from '../lib/userTitles'
import { getGenres, getReleaseYears, getSearchTitles, getTitleDetails } from '../lib/tmdb'
import { corrispondeRicerca, titoloTrovato } from '../lib/ricercaLista'
import { NESSUN_FILTRO, chiaveTitolo, filtriAttivi, opzioniLista, passaFiltri, type DatiTitolo, type FiltriLista } from '../lib/filtriLista'
import { STATUS_LABELS, type TitleStatus, type UserTitle } from '../lib/types'

const ANIME_CARTOON_GENRE = 16 // Animazione

type Kind = 'all' | 'movie' | 'tv' | 'animation'
const KIND_OPTS: { value: Kind; label: string }[] = [
  { value: 'all', label: 'Tutti' },
  { value: 'movie', label: 'Film' },
  { value: 'tv', label: 'Serie TV' },
  { value: 'animation', label: '🎨 Animazione' },
]

type Sort = 'recent' | 'oldest' | 'title' | 'year_desc' | 'year_asc'
const SORT_OPTS: { value: Sort; label: string }[] = [
  { value: 'recent', label: 'Aggiunti di recente' },
  { value: 'oldest', label: 'Aggiunti meno di recente' },
  { value: 'title', label: 'Titolo (A-Z)' },
  { value: 'year_desc', label: 'Anno: più recenti' },
  { value: 'year_asc', label: 'Anno: più vecchi' },
]

// «ko» → «Coreano»: il nome della lingua in italiano, dal browser.
const nomiLingue = typeof Intl !== 'undefined' && 'DisplayNames' in Intl ? new Intl.DisplayNames(['it'], { type: 'language' }) : null
function nomeLingua(codice: string): string {
  const nome = nomiLingue?.of(codice) ?? codice.toUpperCase()
  return nome.charAt(0).toUpperCase() + nome.slice(1)
}

const COPY: Record<TitleStatus, { subtitle: string; icon: string }> = {
  watched: { subtitle: 'Tutti i titoli che hai già guardato.', icon: '✅' },
  to_watch: {
    subtitle: 'La tua watchlist: cosa guardare alla prossima serata.',
    icon: '🎟️',
  },
  in_progress: {
    subtitle: 'Serie e anime che stai seguendo in questo momento.',
    icon: '▶️',
  },
  abandoned: { subtitle: 'Titoli iniziati ma lasciati a metà.', icon: '🚪' },
}

export default function ListPage({ status }: { status: TitleStatus }) {
  const { user } = useAuth()
  const videoteca = useVideoteca()
  const { showToast } = useToast()
  const copy = COPY[status]
  const [items, setItems] = useState<UserTitle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // Condivisione: disponibile solo per la watchlist "Da vedere".
  const shareable = status === 'to_watch'
  const [isPublic, setIsPublic] = useState(false)
  const [updatingShare, setUpdatingShare] = useState(false)
  const shareUrl = user ? `${window.location.origin}/watchlist/${user.id}` : ''
  const [kind, setKind] = useState<Kind>('all')
  const [sort, setSort] = useState<Sort>('recent')
  // Ricerca testuale dentro la lista: filtra per titolo, oltre a Tipo e ordine.
  const [search, setSearch] = useState('')
  // Anno d'uscita per titolo ("mediaType-tmdbId" → anno), caricato in background:
  // user_titles non lo salva, quindi lo recuperiamo da TMDB solo per ordinare/
  // filtrare qui, senza bloccare il rendering della lista.
  const [releaseYears, setReleaseYears] = useState<Map<string, string | null>>(new Map())
  // Titolo originale e inglese per chiave composta, per cercare «Song of the
  // Sea» e trovare «La canzone del mare»: user_titles salva solo l'italiano.
  const [searchTitles, setSearchTitles] = useState<Map<string, string[]>>(new Map())
  // Genere, anno, lingua e voto minimo, come nella ricerca (vedi filtriLista).
  const [filtri, setFiltri] = useState<FiltriLista>(NESSUN_FILTRO)
  const [dettagli, setDettagli] = useState<Map<string, { lingua: string | null; voto: number | null }>>(new Map())
  const [nomiGeneri, setNomiGeneri] = useState<Map<number, string>>(new Map())
  useEffect(() => {
    Promise.all([getGenres('movie'), getGenres('tv')])
      .then(([film, serie]) => setNomiGeneri(new Map([...serie, ...film].map((g) => [g.id, g.name]))))
      .catch(logFailure('Nomi dei generi per i filtri della lista'))
  }, [])

  useEffect(() => {
    if (!user) return
    setLoading(true)
    setError(null)
    setKind('all')
    setSort('recent')
    setReleaseYears(new Map())
    setSearchTitles(new Map())
    setFiltri(NESSUN_FILTRO)
    setDettagli(new Map())
    // La watchlist "Da vedere" include anche i film visti marcati "Da rivedere".
    const load = status === 'to_watch' ? listWatchlist(user.id) : listByStatus(user.id, status)
    load
      .then((data) => {
        setItems(data)
        getReleaseYears(data.map((r) => ({ tmdbId: r.tmdb_id, mediaType: r.media_type === 'tv' ? 'tv' : 'movie' })))
          .then(setReleaseYears)
          .catch(logFailure('anni di uscita non caricati'))
        const refs = data.map((r) => ({ tmdbId: r.tmdb_id, mediaType: r.media_type === 'tv' ? ('tv' as const) : ('movie' as const) }))
        getSearchTitles(refs)
          .then(({ titoli, falliti }) => {
            setSearchTitles(titoli)
            if (falliti > 0) {
              logFailure('Titoli originali per la ricerca nella lista')(new Error(`${falliti} titoli su ${refs.length} non caricati`))
            }
          })
          .catch(logFailure('Titoli originali per la ricerca nella lista'))
        getTitleDetails(refs)
          .then(({ dettagli: d, falliti }) => {
            setDettagli(d)
            if (falliti > 0) logFailure('Lingua e voto per i filtri della lista')(new Error(`${falliti} titoli su ${refs.length} non caricati`))
          })
          .catch(logFailure('Lingua e voto per i filtri della lista'))
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false))
  }, [user, status])

  // Anno (già caricato per l'ordine), lingua e voto di ogni titolo.
  const datiTitoli = useMemo(() => {
    const m = new Map<string, DatiTitolo>()
    for (const r of items) {
      const k = chiaveTitolo(r)
      m.set(k, { anno: releaseYears.get(k) ?? null, lingua: dettagli.get(k)?.lingua ?? null, voto: dettagli.get(k)?.voto ?? null })
    }
    return m
  }, [items, releaseYears, dettagli])
  const opzioni = useMemo(() => opzioniLista(items, datiTitoli), [items, datiTitoli])

  const titoliDi = useCallback(
    (r: UserTitle) => [r.title, ...(searchTitles.get(`${r.media_type === 'tv' ? 'tv' : 'movie'}-${r.tmdb_id}`) ?? [])],
    [searchTitles],
  )
  const filteredSorted = useMemo(() => {
    const list = items
      .filter((r) => {
        const isAnimation = (r.genre_ids ?? []).includes(ANIME_CARTOON_GENRE)
        if (kind === 'movie') return r.media_type === 'movie' && !isAnimation
        if (kind === 'tv') return r.media_type === 'tv' && !isAnimation
        if (kind === 'animation') return isAnimation
        return true
      })
      .filter((r) => passaFiltri(r, datiTitoli.get(chiaveTitolo(r)), filtri))
      .filter((r) => corrispondeRicerca(search, titoliDi(r)))
    const yearOf = (r: UserTitle) => releaseYears.get(`${r.media_type === 'tv' ? 'tv' : 'movie'}-${r.tmdb_id}`) ?? ''
    if (sort === 'title') return [...list].sort((a, b) => a.title.localeCompare(b.title, 'it'))
    if (sort === 'oldest') return [...list].sort((a, b) => a.created_at.localeCompare(b.created_at))
    if (sort === 'year_desc') return [...list].sort((a, b) => yearOf(b).localeCompare(yearOf(a)))
    if (sort === 'year_asc') return [...list].sort((a, b) => {
      const ya = yearOf(a) || '9999'
      const yb = yearOf(b) || '9999'
      return ya.localeCompare(yb)
    })
    return [...list].sort((a, b) => b.created_at.localeCompare(a.created_at)) // recent (default)
  }, [items, kind, sort, search, releaseYears, titoliDi, datiTitoli, filtri])

  useEffect(() => {
    if (!user || !shareable) return
    getWatchlistPublic(user.id).then(setIsPublic).catch(() => setIsPublic(false))
  }, [user, shareable])

  async function copyShareLink() {
    try {
      await navigator.clipboard.writeText(shareUrl)
      showToast('Link copiato negli appunti!', 'success')
    } catch {
      showToast(`Link condivisibile: ${shareUrl}`, 'info')
    }
  }

  // Recupera una serie/film abbandonato: torna "In corso" (o "Da vedere" per i
  // film) e sparisce da questa lista, come chiesto per poterla riprendere.
  async function resume(record: UserTitle) {
    if (!user) return
    // In pratica user_titles.media_type è sempre 'movie' o 'tv' (anime/cartoni
    // sono serie TV filtrate lato client): normalizziamo per TitleRef/TmdbType.
    const isTv = record.media_type === 'tv'
    setItems((prev) => prev.filter((r) => r.id !== record.id)) // ottimistico
    try {
      await upsertUserTitle(
        user.id,
        {
          tmdbId: record.tmdb_id,
          mediaType: isTv ? 'tv' : 'movie',
          title: record.title,
          posterPath: record.poster_path,
          genreIds: record.genre_ids,
        },
        { status: isTv ? 'in_progress' : 'to_watch' },
      )
      showToast('Ripreso! Lo trovi di nuovo tra i tuoi titoli attivi.', 'success')
    } catch (e) {
      setItems((prev) => [...prev, record])
      showToast(`Non sono riuscito a riprenderlo: ${(e as Error).message}`)
    }
  }

  async function toggleShare() {
    if (!user) return
    const next = !isPublic
    setUpdatingShare(true)
    setIsPublic(next) // ottimistico
    try {
      await setWatchlistPublic(user.id, next)
      if (next) await copyShareLink()
      else showToast('Watchlist resa privata.', 'info')
    } catch (e) {
      setIsPublic(!next) // rollback
      showToast(`Non sono riuscito ad aggiornare la condivisione: ${(e as Error).message}`)
    } finally {
      setUpdatingShare(false)
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Le tue liste"
        title={STATUS_LABELS[status]}
        subtitle={copy.subtitle}
      >
        {shareable && (
          <button
            onClick={toggleShare}
            disabled={updatingShare}
            className="btn-ghost"
            title={isPublic ? 'Chiunque con il link può vederla' : 'Solo tu puoi vederla'}
          >
            {isPublic ? '🌍 Pubblica' : '🔒 Condividi'}
          </button>
        )}
      </PageHeader>

      {shareable && isPublic && (
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-projector/30 bg-projector/5 px-4 py-3">
          <span className="text-sm text-zinc-300">🔗 Watchlist condivisibile:</span>
          <code className="flex-1 truncate rounded bg-theatre-950/60 px-2 py-1 text-xs text-projector">
            {shareUrl}
          </code>
          <button onClick={copyShareLink} className="btn-primary px-3 py-1.5 text-sm">
            Copia link
          </button>
        </div>
      )}

      {loading ? (
        <ScheletroLocandine etichetta="Apro la tua collezione…" quante={10} />
      ) : error ? (
        <ErrorState title="Impossibile caricare la lista" message={error} />
      ) : items.length === 0 ? (
        <EmptyState
          title="Lista ancora vuota"
          message="Apri la scheda di un titolo e assegnagli questo stato per vederlo qui."
          icon={copy.icon}
        />
      ) : (
        <>
          <FilterBar>
            <FilterGroup label="Tipo">
              <ChipGroup options={KIND_OPTS} value={kind} onChange={setKind} />
            </FilterGroup>
            <input
              type="search"
              aria-label="Cerca nella lista"
              placeholder="🔍 Cerca un titolo, anche in originale…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input-cine w-full min-w-0 py-1.5 text-sm sm:w-80"
            />
            <select aria-label="Ordina la lista" value={sort} onChange={(e) => setSort(e.target.value as Sort)} className={filterSelectClass}>
              {SORT_OPTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
            <select
              aria-label="Filtra per genere"
              value={filtri.genere ?? ''}
              onChange={(e) => setFiltri((f) => ({ ...f, genere: e.target.value ? Number(e.target.value) : null }))}
              className={filterSelectClass}
            >
              <option value="">Genere: qualsiasi</option>
              {opzioni.generi.map((g) => (
                <option key={g.id} value={g.id}>{nomiGeneri.get(g.id) ?? `Genere ${g.id}`} ({g.quanti})</option>
              ))}
            </select>
            <select aria-label="Filtra per anno" value={filtri.anno} onChange={(e) => setFiltri((f) => ({ ...f, anno: e.target.value }))} className={filterSelectClass}>
              <option value="">Anno: qualsiasi</option>
              {opzioni.anni.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
            <select aria-label="Filtra per lingua" value={filtri.lingua} onChange={(e) => setFiltri((f) => ({ ...f, lingua: e.target.value }))} className={filterSelectClass}>
              <option value="">Lingua: qualsiasi</option>
              {opzioni.lingue.map((l) => <option key={l.codice} value={l.codice}>{nomeLingua(l.codice)} ({l.quanti})</option>)}
            </select>
            <RatingSlider value={filtri.votoMinimo} onChange={(v) => setFiltri((f) => ({ ...f, votoMinimo: v }))} />
            {filtriAttivi(filtri) && (
              <button onClick={() => setFiltri(NESSUN_FILTRO)} className="text-sm text-projector/80 hover:text-projector">
                ✕ Azzera
              </button>
            )}
          </FilterBar>

          {filteredSorted.length === 0 ? (
            <EmptyState title="Nessun titolo" message="Nessun titolo corrisponde al filtro scelto." icon="🔍" />
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
              {filteredSorted.map((record) => (
                <SavedTitleCard
                  key={record.id}
                  record={record}
                  trovatoCome={titoloTrovato(search, titoliDi(record)) === record.title ? null : titoloTrovato(search, titoliDi(record))}
                >
                  <GuardaOra
                    videoteca={videoteca}
                    tmdbId={record.tmdb_id}
                    mediaType={record.media_type === 'tv' ? 'tv' : 'movie'}
                  />
                  {status === 'abandoned' && (
                    <button onClick={() => resume(record)} className="btn-ghost w-full py-1.5 text-sm">
                      ▶️ Riprendi
                    </button>
                  )}
                </SavedTitleCard>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
