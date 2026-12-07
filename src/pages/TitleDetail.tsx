import { POCHI_VOTI } from '../lib/votiFreschi'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRicordaAperto } from '../lib/useRicordaAperto'
import { Link, useParams } from 'react-router-dom'
import { ErrorState, Loader } from '../components/States'
import MediaGrid from '../components/MediaGrid'
import TitleActions from '../components/TitleActions'
import GuardaOra from '../components/GuardaOra'
import { useVideoteca } from '../lib/useVideoteca'
import AddToListButton from '../components/AddToListButton'
import LogDiaryButton from '../components/LogDiaryButton'
import ShareTitleButton from '../components/ShareTitleButton'
import SeasonsSection from '../components/SeasonsSection'
import TestataLocandina from '../components/TestataLocandina'
import TrailerSottofondo from '../components/TrailerSottofondo'
import LogoTitolo from '../components/LogoTitolo'
import DoveGuardarlo from '../components/DoveGuardarlo'
import RecensioniUtenti from '../components/RecensioniUtenti'
import ListeUtenti from '../components/ListeUtenti'
import PremiVinti from '../components/PremiVinti'
import TrailerTitolo from '../components/TrailerTitolo'
import { useTrailerScelto } from '../lib/useTrailerScelto'
import { usePersistedState } from '../lib/usePersistedState'
import { CHIAVE_TRAILER_SOTTOFONDO, sottofondoConsentito } from '../lib/trailerSottofondo'
import IndiceScheda from '../components/IndiceScheda'
import {
  backdropUrl,
  displayTitle,
  titoloOriginale,
  getDetail,
  logoUrl,
  posterUrl,
  profileUrl,
} from '../lib/tmdb'
import { useAuth } from '../lib/auth'
import type { MediaDetail, TmdbType } from '../lib/types'

const LANG_NAMES: Record<string, string> = {
  en: 'Inglese', it: 'Italiano', ja: 'Giapponese', fr: 'Francese',
  es: 'Spagnolo', de: 'Tedesco', ko: 'Coreano', zh: 'Cinese',
  hi: 'Hindi', ru: 'Russo', pt: 'Portoghese', sv: 'Svedese',
  da: 'Danese', no: 'Norvegese', nl: 'Olandese', tr: 'Turco',
}

const STATUS_NAMES: Record<string, string> = {
  Released: 'Uscito', 'Post Production': 'Post-produzione',
  'In Production': 'In produzione', Planned: 'Pianificato',
  'Returning Series': 'In corso', Ended: 'Conclusa', Canceled: 'Cancellata',
}

function formatMoney(n: number): string {
  return new Intl.NumberFormat('it-IT', {
    style: 'currency', currency: 'USD', maximumFractionDigits: 0,
  }).format(n)
}

export default function TitleDetail() {
  const { mediaType, id } = useParams<{ mediaType: TmdbType; id: string }>()
  const { user } = useAuth()
  const videoteca = useVideoteca()
  const [detail, setDetail] = useState<MediaDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // Sort for the "Se ti è piaciuto, guarda anche" list.
  const [recSort, setRecSort] = useState<'default' | 'date_desc' | 'date_asc' | 'rating_desc'>('default')

  // Il trailer: quello scelto a mano vince su quello di TMDB, anche in
  // testata. `acceso` è la scelta di farlo partire da solo (vale per ogni
  // scheda); `cinema` è la testata che diventa lo schermo per guardarlo;
  // `nonVa` se YouTube non lo lascia incorporare, e allora torna il riquadro
  // della sezione.
  const scelta = useTrailerScelto(id ? Number(id) : null, mediaType ?? null)
  const [sottofondoAcceso, setSottofondoAcceso] = usePersistedState<boolean>(CHIAVE_TRAILER_SOTTOFONDO, true)
  const [cinema, setCinema] = useState(false)
  const [trailerNonVa, setTrailerNonVa] = useState(false)
  const nonVa = useCallback(() => setTrailerNonVa(true), [])
  const guardaTrailer = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setCinema(true)
  }, [])

  // Reset per-title UI state when navigating to a different title (il
  // trailer riparte da sé: TrailerTitolo ha per chiave il titolo).
  useEffect(() => {
    setRecSort('default')
    setCinema(false)
    setTrailerNonVa(false)
  }, [mediaType, id])

  // Recommendations sorted by the chosen order ('default' keeps our relevance rank).
  const sortedRecs = useMemo(() => {
    const recs = detail?.recommendations ?? []
    if (recSort === 'date_desc') {
      return [...recs].sort((a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''))
    }
    if (recSort === 'date_asc') {
      return [...recs].sort((a, b) => (a.releaseDate || '9999').localeCompare(b.releaseDate || '9999'))
    }
    if (recSort === 'rating_desc') {
      return [...recs].sort((a, b) => b.voteAverage - a.voteAverage)
    }
    return recs
  }, [detail, recSort])

  useEffect(() => {
    if (!mediaType || !id) return
    setLoading(true)
    // Guardia contro le risposte fuori ordine: passando in fretta da una scheda
    // all'altra, la richiesta più vecchia può arrivare per ultima e sovrascrive
    // la pagina col titolo sbagliato. Senza questo, ciò che vedi dipende da
    // quale risposta è arrivata dopo.
    let annullata = false
    getDetail(mediaType, Number(id))
      .then((d) => { if (!annullata) setDetail(d) })
      .catch((e: Error) => { if (!annullata) setError(e.message) })
      .finally(() => { if (!annullata) setLoading(false) })
    return () => { annullata = true }
  }, [mediaType, id])
  useRicordaAperto(detail)


  if (loading) return <Loader label="Carico la scheda…" />
  if (error) return <ErrorState title="Scheda non disponibile" message={error} />
  if (!detail) return null

  const backdrop = backdropUrl(detail.backdropPath)
  const poster = posterUrl(detail.posterPath, 'w500')
  const year = detail.releaseDate ? detail.releaseDate.slice(0, 4) : '—'
  const originale = titoloOriginale(detail)
  const chiaveTrailer = scelta.scelto ?? detail.trailerKey
  // In testata il trailer c'è: sotto non si ripete.
  const trailerInTestata = !!chiaveTrailer && !trailerNonVa && sottofondoConsentito()

  return (
    <div className="space-y-10">
      {/* Testata col fotogramma di fondo e i colori della locandina. */}
      <TestataLocandina
        posterPath={detail.posterPath}
        sfondo={
          <>
            {backdrop && (
              <div className="absolute inset-0 overflow-hidden rounded-2xl">
                <img src={backdrop} alt="" className="h-full w-full object-cover object-top opacity-50" />
              </div>
            )}
            {/* Il trailer parte da solo dietro la testata, muto; la chiave lo fa ripartire a ogni titolo. */}
            <TrailerSottofondo
              key={`${detail.mediaType}-${detail.id}`}
              chiave={chiaveTrailer}
              titolo={displayTitle(detail)}
              acceso={sottofondoAcceso}
              onAcceso={setSottofondoAcceso}
              cinema={cinema}
              onCinema={setCinema}
              onNonVa={nonVa}
            />
            {/* I veli stanno sopra scena e trailer: a sinistra e in basso, dove c'è il testo. Al cinema si alzano. */}
            <div aria-hidden="true" className={`pointer-events-none absolute inset-0 rounded-2xl bg-gradient-to-r from-theatre-950 via-theatre-950/75 to-transparent transition-opacity duration-700 ${cinema ? 'opacity-0' : ''}`} />
            <div aria-hidden="true" className={`pointer-events-none absolute inset-0 rounded-2xl bg-gradient-to-t from-theatre-950 via-theatre-950/50 to-transparent transition-opacity duration-700 ${cinema ? 'opacity-0' : ''}`} />
          </>
        }
      >

        {/* Al cinema il testo si fa da parte (e non si raggiunge): resta il trailer. */}
        <div
          aria-hidden={cinema || undefined}
          // Al cinema la testata cresce fino alla forma del video (16:9, al più l'80% dello schermo), che non resti un francobollo fra le bande nere.
          className={`relative flex flex-col gap-6 p-6 transition-[opacity,min-height] duration-500 sm:flex-row sm:items-end sm:p-8 ${cinema ? 'pointer-events-none opacity-0 sm:min-h-[min(calc((100vw-5rem)*0.5625),80vh)]' : 'sm:min-h-[30rem]'}`}
          {...(cinema ? { inert: '' } : {})}
        >
          <div className="w-40 flex-shrink-0 sm:w-52">
            {poster ? (
              <img
                src={poster}
                alt={detail.title}
                className="w-full rounded-xl border border-theatre-700 shadow-reel"
              />
            ) : (
              <div className="flex aspect-[2/3] items-center justify-center rounded-xl bg-theatre-800 text-5xl">
                🎞️
              </div>
            )}
          </div>

          <div className="flex-1">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-projector/80">
              {detail.mediaType === 'tv' ? 'Serie TV' : 'Film'} · {year}
            </p>
            {/* Il titolo disegnato (il logo di TMDB) quando c'è: si chiama comunque come il titolo. */}
            <h1 className="mt-1 font-display text-4xl tracking-wide text-zinc-100 sm:text-5xl">
              <LogoTitolo titolo={displayTitle(detail)} logo={detail.logoPath} className="max-h-24 max-w-[min(26rem,90%)] sm:max-h-32">
                {displayTitle(detail)}
              </LogoTitolo>
            </h1>
            {/* Il titolo originale sotto quello italiano, sempre che dica altro. */}
            {originale && (
              <p className="mt-1 text-lg italic text-zinc-400" lang={detail.originalLanguage ?? undefined}>
                {originale}
              </p>
            )}
            {detail.tagline && (
              <p className="mt-2 italic text-zinc-400">«{detail.tagline}»</p>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
              <span
                className="rounded-md bg-projector/15 px-2 py-1 font-semibold text-projector"
                title={detail.voteCount ? `${detail.voteCount} voti su TMDB` : undefined}
              >
                ★ {detail.voteAverage.toFixed(1)}
                {(detail.voteCount ?? 0) < POCHI_VOTI && <span className="ml-1 font-normal text-zinc-400">· pochi voti</span>}
              </span>
              {detail.runtime && (
                <span className="text-zinc-400">⏱️ {detail.runtime} min</span>
              )}
              {detail.mediaType === 'tv' && !!detail.numberOfSeasons && (
                <span className="text-zinc-400">{detail.numberOfSeasons === 1 ? '1 stagione' : `${detail.numberOfSeasons} stagioni`}</span>
              )}
              {detail.eta !== null && (
                <span className="rounded border border-zinc-500 px-1.5 py-0.5 text-xs font-semibold text-zinc-200" title="Età consigliata">
                  {detail.eta === 0 ? 'Per tutti' : `${detail.eta}+`}
                </span>
              )}
              {detail.genres.map((g) => (
                <span
                  key={g.id}
                  className="rounded-md bg-theatre-800 px-2 py-1 text-zinc-300"
                >
                  {g.name}
                </span>
              ))}
            </div>

            {detail.directors.length > 0 && (
              <p className="mt-4 text-sm text-zinc-400">
                <span className="text-zinc-500">
                  {detail.mediaType === 'tv' ? 'Creata da: ' : 'Regia: '}
                </span>
                {detail.directors.map((d, i) => (
                  <span key={d.id}>
                    {i > 0 && <span className="text-zinc-500">, </span>}
                    <Link
                      to={`/person/${d.id}`}
                      className="text-zinc-200 hover:text-projector transition-colors"
                    >
                      {d.name}
                    </Link>
                  </span>
                ))}
              </p>
            )}

            {/* Raccolta/saga: chiarisce quando un titolo è parte di un insieme
                (es. Planet Terror / Death Proof dentro Grindhouse). */}
            {detail.collection && (
              <Link
                to={`/collection/${detail.collection.id}`}
                className="mt-3 inline-flex items-center gap-2 rounded-lg border border-projector/30 bg-projector/5 px-3 py-1.5 text-sm text-projector transition hover:bg-projector/10"
              >
                🎬 Fa parte di: <span className="font-semibold">{detail.collection.name}</span> →
              </Link>
            )}

            <p className="mt-5 max-w-2xl text-zinc-300">
              {detail.overview || 'Nessuna trama disponibile.'}
            </p>

            {/* Il titolo è nella videoteca (un file della cartella): si guarda da qui. */}
            <div className="mt-5">
              <GuardaOra videoteca={videoteca} tmdbId={detail.id} mediaType={detail.mediaType} grande />
            </div>

            {/* Personal actions — persisted to Supabase (user_titles). */}
            <TitleActions
              titleRef={{
                tmdbId: detail.id,
                mediaType: detail.mediaType,
                title: detail.title,
                posterPath: detail.posterPath,
                genreIds: detail.genreIds,
              }}
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <AddToListButton
                item={{
                  tmdbId: detail.id,
                  mediaType: detail.mediaType,
                  title: detail.title,
                  posterPath: detail.posterPath,
                }}
              />
              <LogDiaryButton
                item={{
                  tmdbId: detail.id,
                  mediaType: detail.mediaType,
                  title: detail.title,
                  posterPath: detail.posterPath,
                }}
              />
              <ShareTitleButton
                tmdbId={detail.id}
                mediaType={detail.mediaType}
                title={detail.title}
              />
            </div>
          </div>
        </div>
      </TestataLocandina>

      <IndiceScheda
        voci={[
          ...(detail.mediaType === 'tv' && detail.seasons.length > 0 ? [{ id: 'episodi', label: '📺 Episodi' }] : []),
          ...(detail.trailerKey || user ? [{ id: 'trailer', label: '🎬 Trailer' }] : []),
          ...(detail.cast.length > 0 ? [{ id: 'cast', label: '🎭 Cast' }] : []),
          { id: 'scheda-tecnica', label: '📋 Scheda tecnica' },
          ...(detail.recommendations.length > 0 ? [{ id: 'consigliati', label: '🍿 Simili' }] : []),
        ]}
      />

      {/* Dove guardarlo, in Italia e all'estero: la chiave riparte dall'Italia
          passando a un altro titolo. */}
      <DoveGuardarlo key={`${detail.mediaType}-${detail.id}`} paesi={detail.watchProvidersByCountry} titolo={detail.title} />

      {/* Stagioni ed episodi, per una serie la cosa che si cerca di più: stavano
          sotto trailer e scheda tecnica, a due schermate dalla testata. */}
      {detail.mediaType === 'tv' && detail.seasons.length > 0 && (
        <SeasonsSection
          tvId={detail.id}
          seasons={detail.seasons}
          videoteca={videoteca}
          series={{
            tmdbId: detail.id,
            title: displayTitle(detail),
            posterPath: detail.posterPath,
            genreIds: detail.genreIds,
          }}
        />
      )}

      {/* Trailer — quello scelto da te vince su quello di TMDB. La sezione
          compare anche se TMDB non ne ha nessuno: così puoi metterlo tu. */}
      {(detail.trailerKey || user) && (
        <TrailerTitolo
          key={`${detail.mediaType}-${detail.id}`}
          titolo={detail.title}
          trailerTmdb={detail.trailerKey}
          scelta={scelta}
          inTestata={trailerInTestata}
          onGuarda={guardaTrailer}
        />
      )}

      {/* Cast */}
      {detail.cast.length > 0 && (
        <section id="cast" className="scroll-mt-20">
          <h2 className="mb-4 font-display text-2xl tracking-wide text-zinc-100">
            🎭 Cast principale
          </h2>
          <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 md:grid-cols-6">
            {detail.cast.map((member) => {
              const photo = profileUrl(member.profilePath)
              return (
                <Link
                  to={`/person/${member.id}`}
                  key={member.id}
                  className="group text-center"
                >
                  <div className="aspect-square overflow-hidden rounded-full border border-theatre-700 bg-theatre-800 transition group-hover:border-projector/50">
                    {photo ? (
                      <img
                        src={photo}
                        alt={member.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-2xl opacity-30">
                        👤
                      </div>
                    )}
                  </div>
                  <p className="mt-2 line-clamp-1 text-sm font-medium text-zinc-200 group-hover:text-projector">
                    {member.name}
                  </p>
                  <p className="line-clamp-1 text-xs text-zinc-500">
                    {member.character}
                  </p>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      {/* Technical details */}
      <section id="scheda-tecnica" className="scroll-mt-20">
        <h2 className="mb-4 font-display text-2xl tracking-wide text-zinc-100">
          📋 Scheda tecnica
        </h2>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {detail.originalLanguage && (
            <Info
              label="Lingua originale"
              value={LANG_NAMES[detail.originalLanguage] ?? detail.originalLanguage.toUpperCase()}
            />
          )}
          {detail.status && (
            <Info label="Stato" value={STATUS_NAMES[detail.status] ?? detail.status} />
          )}
          {detail.productionCountries.length > 0 && (
            <Info label="Paese" value={detail.productionCountries.join(', ')} />
          )}
          {detail.numberOfSeasons != null && (
            <Info label="Stagioni" value={String(detail.numberOfSeasons)} />
          )}
          {detail.numberOfEpisodes != null && (
            <Info label="Episodi" value={String(detail.numberOfEpisodes)} />
          )}
          {detail.runtime != null && (
            <Info label="Durata" value={`${detail.runtime} min`} />
          )}
          {detail.budget != null && detail.budget > 0 && (
            <Info label="Budget" value={formatMoney(detail.budget)} />
          )}
          {detail.revenue != null && detail.revenue > 0 && (
            <Info label="Incassi" value={formatMoney(detail.revenue)} />
          )}
        </dl>

        {detail.productionCompanies.length > 0 && (
          <div className="mt-6">
            <p className="mb-3 text-xs uppercase tracking-wider text-zinc-500">
              Studi di produzione
            </p>
            <div className="flex flex-wrap gap-3">
              {detail.productionCompanies.map((c) => {
                const logo = logoUrl(c.logoPath)
                return (
                  <Link
                    key={c.id}
                    to={`/studio/${c.id}`}
                    className="flex items-center gap-2 rounded-lg border border-theatre-700 bg-theatre-900/60 px-3 py-2 text-sm text-zinc-300 transition hover:border-projector/40 hover:text-projector"
                  >
                    {logo ? (
                      <img src={logo} alt={c.name} className="max-h-6 bg-white/90 px-1" />
                    ) : (
                      <span>🏛️</span>
                    )}
                    {c.name}
                  </Link>
                )
              })}
            </div>
          </div>
        )}

        {detail.homepage && (
          <a
            href={detail.homepage}
            target="_blank"
            rel="noreferrer"
            className="mt-6 inline-block text-sm text-projector/80 hover:text-projector"
          >
            🔗 Sito ufficiale
          </a>
        )}
      </section>

      {/* Recommendations */}
      {detail.recommendations.length > 0 && (
        <section id="consigliati" className="scroll-mt-20">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl tracking-wide text-zinc-100">
              🍿 Se ti è piaciuto, guarda anche
            </h2>
            <select
              value={recSort}
              onChange={(e) => setRecSort(e.target.value as typeof recSort)}
              className="input-cine w-auto py-1.5 text-sm"
              aria-label="Ordina i consigliati"
            >
              <option value="default">Ordina: pertinenza</option>
              <option value="date_desc">Più recenti</option>
              <option value="date_asc">Meno recenti</option>
              <option value="rating_desc">Voto più alto</option>
            </select>
          </div>
          <MediaGrid items={sortedRecs} />
        </section>
      )}

      <PremiVinti type={detail.mediaType} id={detail.id} />
      <RecensioniUtenti type={detail.mediaType} id={detail.id} />
      <ListeUtenti type={detail.mediaType} id={detail.id} />

    </div>
  )
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-theatre-800 bg-theatre-900/40 p-3">
      <dt className="text-xs uppercase tracking-wider text-zinc-500">{label}</dt>
      <dd className="mt-1 text-sm font-medium text-zinc-200">{value}</dd>
    </div>
  )
}
