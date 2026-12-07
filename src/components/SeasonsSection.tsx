import { useEffect, useRef, useState } from 'react'
import { logFailure } from '../lib/logFailure'
import { useSearchParams } from 'react-router-dom'
import { getSeason } from '../lib/tmdb'
import { useAuth } from '../lib/auth'
import { useToast } from '../lib/toastCtx'
import {
  epKey,
  listWatchedEpisodes,
  markEpisode,
  markSeason,
  unmarkEpisode,
  unmarkSeason,
  syncSeriesStatus,
  type SeriesRef,
} from '../lib/episodes'
import { episodiNascosti } from '../lib/senzaSpoiler'
import { episodioDaRiprendere } from '../lib/prossimoEpisodio'
import { usePersistedState } from '../lib/usePersistedState'
import EpisodioRiga from './EpisodioRiga'
import { fileDellEpisodio, type VoceStreaming } from '../lib/streaming'
import type { Episode, Season } from '../lib/types'

export default function SeasonsSection({
  tvId,
  seasons,
  series,
  videoteca = [],
}: {
  tvId: number
  seasons: Season[]
  series: SeriesRef
  // I file della videoteca: gli episodi che ci sono si guardano da qui.
  videoteca?: VoceStreaming[]
}) {
  const { user } = useAuth()
  const { showToast } = useToast()
  // Episodi totali della serie (escludendo gli "Speciali", stagione 0): serve a
  // capire quando la serie è completa e va segnata "Vista".
  const totalEpisodes = seasons
    .filter((s) => s.seasonNumber > 0)
    .reduce((sum, s) => sum + s.episodeCount, 0)
  const firstReal = seasons.find((s) => s.seasonNumber > 0) ?? seasons[0]

  // Deep-link da "Riprendi a guardare": ?season=&episode= preseleziona la
  // stagione e fa scorrere/evidenziare l'episodio da riprendere.
  const [searchParams] = useSearchParams()
  const deepSeason = Number(searchParams.get('season')) || null
  const deepEpisode = Number(searchParams.get('episode')) || null
  const hasDeepSeason = deepSeason != null && seasons.some((s) => s.seasonNumber === deepSeason)

  const [selected, setSelected] = useState<number>(
    hasDeepSeason ? (deepSeason as number) : (firstReal?.seasonNumber ?? 1),
  )
  const sectionRef = useRef<HTMLElement>(null)
  const didScrollRef = useRef(false)
  const [episodes, setEpisodes] = useState<Episode[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [watched, setWatched] = useState<Set<string>>(new Set())
  // Senza spoiler: acceso di partenza, perché chi apre una serie a metà non ha
  // ancora scelto niente, e una trama letta per sbaglio non si dimentica.
  const [senzaSpoiler, setSenzaSpoiler] = usePersistedState('ciak:senza-spoiler', true)
  // Gli episodi scoperti a mano, valgono per questa visita della scheda.
  const [rivelati, setRivelati] = useState<Set<string>>(new Set())
  useEffect(() => setRivelati(new Set()), [tvId])

  useEffect(() => {
    setLoading(true)
    setError(null)
    getSeason(tvId, selected)
      .then(setEpisodes)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false))
  }, [tvId, selected])

  // Load all watched episodes for the series once (per user).
  useEffect(() => {
    if (!user) {
      setWatched(new Set())
      return
    }
    listWatchedEpisodes(user.id, tvId)
      .then(setWatched)
      .catch((e: unknown) => {
        logFailure('episodi visti non caricati')(e)
        setWatched(new Set())
      })
  }, [user, tvId])

  // Una volta caricati gli episodi della stagione richiesta, scorri alla sezione
  // (una sola volta) così l'episodio da riprendere è subito visibile.
  useEffect(() => {
    if (!deepEpisode || didScrollRef.current) return
    if (episodes.length === 0 || selected !== deepSeason) return
    didScrollRef.current = true
    sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [episodes, selected, deepSeason, deepEpisode])

  if (seasons.length === 0) return null

  const seasonWatched = episodes.filter((e) => watched.has(epKey(selected, e.episodeNumber))).length
  const allWatched = episodes.length > 0 && seasonWatched === episodes.length
  const nascosti = episodiNascosti(episodes, selected, { attivo: senzaSpoiler, visti: watched, rivelati })
  // L'episodio da cui riprendere, in tutta la serie: può stare in una stagione
  // che non è quella mostrata, e allora lo si dice accanto all'avanzamento.
  const daRiprendere = episodioDaRiprendere(seasons, watched)
  const nomeStagione = (s: Season) => (s.seasonNumber === 0 ? 'Speciali' : s.name || `Stagione ${s.seasonNumber}`)

  async function toggleEpisode(e: Episode) {
    if (!user) return
    const key = epKey(selected, e.episodeNumber)
    const prev = watched // snapshot per il rollback
    const next = new Set(watched)
    const removing = watched.has(key)
    if (removing) next.delete(key)
    else next.add(key)
    setWatched(next)
    try {
      if (removing) await unmarkEpisode(user.id, tvId, selected, e.episodeNumber)
      else await markEpisode(user.id, tvId, selected, e.episodeNumber)
      // Allinea lo stato della serie (In corso / Vista) al progresso reale.
      await syncSeriesStatus(user.id, series, next.size, totalEpisodes).catch(
        logFailure('stato della serie non allineato'),
      )
    } catch {
      setWatched(prev) // ripristina: il DB non è cambiato
      showToast('Non sono riuscito a salvare l’episodio. Riprova.', 'error')
    }
  }

  async function toggleSeason() {
    if (!user) return
    const prev = watched // snapshot per il rollback
    const next = new Set(watched)
    if (allWatched) {
      for (const e of episodes) next.delete(epKey(selected, e.episodeNumber))
    } else {
      for (const e of episodes) next.add(epKey(selected, e.episodeNumber))
    }
    setWatched(next)
    try {
      if (allWatched) await unmarkSeason(user.id, tvId, selected)
      else await markSeason(user.id, tvId, selected, episodes.map((e) => e.episodeNumber))
      // Allinea lo stato della serie (In corso / Vista) al progresso reale.
      await syncSeriesStatus(user.id, series, next.size, totalEpisodes).catch(
        logFailure('stato della serie non allineato'),
      )
    } catch {
      setWatched(prev) // ripristina: il DB non è cambiato
      showToast('Non sono riuscito a salvare la stagione. Riprova.', 'error')
    }
  }

  return (
    <section ref={sectionRef} id="episodi" className="scroll-mt-20">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl tracking-wide text-zinc-100">📺 Episodi</h2>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSenzaSpoiler((v) => !v)}
            aria-pressed={senzaSpoiler}
            title="Nasconde trama e fotogramma degli episodi che non hai ancora visto"
            className={`rounded-full border px-3 py-2 text-xs transition ${
              senzaSpoiler
                ? 'border-projector/50 bg-projector/10 text-projector'
                : 'border-theatre-700 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            🙈 Senza spoiler
          </button>
          {/* La stagione si sceglie da una tendina, come sulle piattaforme: un
              pulsante per stagione, con South Park, erano ventisette pulsanti
              su tre righe prima del primo episodio. Con una stagione sola non
              c'è niente da scegliere. */}
          {seasons.length > 1 && (
            <label className="relative">
              <span className="sr-only">Stagione</span>
              <select
                value={selected}
                onChange={(e) => setSelected(Number(e.target.value))}
                className="appearance-none rounded-full border border-theatre-700 bg-theatre-900 py-2 pl-4 pr-9 text-sm font-medium text-zinc-100 transition hover:bg-theatre-800 focus:border-projector/50 focus:outline-none focus:ring-2 focus:ring-projector/30"
              >
                {seasons.map((s) => (
                  <option key={s.id} value={s.seasonNumber}>
                    {nomeStagione(s)}
                  </option>
                ))}
              </select>
              <span aria-hidden="true" className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-zinc-400">
                ▾
              </span>
            </label>
          )}
        </div>
      </div>

      {/* Quanti episodi, e per chi ha fatto il login l'avanzamento e «segna la stagione». */}
      {episodes.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          {user ? (
            <>
              <div className="h-2 w-40 overflow-hidden rounded-full bg-theatre-800">
                <div
                  className="h-full rounded-full bg-projector transition-all"
                  style={{ width: `${(seasonWatched / episodes.length) * 100}%` }}
                />
              </div>
              <span className="text-xs text-zinc-400">
                {seasonWatched}/{episodes.length} visti
              </span>
              <button onClick={toggleSeason} className="btn-ghost px-3 py-1.5 text-xs">
                {allWatched ? 'Segna stagione come da vedere' : 'Segna tutta la stagione come vista'}
              </button>
            </>
          ) : (
            <span className="text-xs text-zinc-400">
              {episodes.length} {episodes.length === 1 ? 'episodio' : 'episodi'}
            </span>
          )}
          {/* Il «Prossimo» è in un'altra stagione: qui nessuna riga lo porta,
              e senza questo non si saprebbe dove andare a cercarlo. */}
          {daRiprendere && daRiprendere.season !== selected && (
            <button
              type="button"
              onClick={() => setSelected(daRiprendere.season)}
              className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-theatre-950 transition hover:bg-white"
            >
              Prossimo: S{daRiprendere.season} · E{daRiprendere.episode} →
            </button>
          )}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-zinc-500">Carico gli episodi…</p>
      ) : error ? (
        <p className="text-sm text-curtain-light">{error}</p>
      ) : episodes.length === 0 ? (
        <p className="text-sm text-zinc-500">Nessun episodio disponibile per questa stagione.</p>
      ) : (
        <ol className="-mx-3 space-y-1 sm:-mx-4">
          {episodes.map((e) => {
            const key = epKey(selected, e.episodeNumber)
            const file = fileDellEpisodio(videoteca, tvId, selected, e.episodeNumber)
            return (
              <li key={e.id}>
                <EpisodioRiga
                  episodio={e}
                  visto={watched.has(key)}
                  evidenziato={selected === deepSeason && e.episodeNumber === deepEpisode}
                  nascosto={nascosti.has(e.episodeNumber)}
                  prossimo={daRiprendere?.season === selected && daRiprendere.episode === e.episodeNumber}
                  onRivela={() => setRivelati((r) => new Set(r).add(key))}
                  onSegna={user ? () => toggleEpisode(e) : undefined}
                  guarda={file ? { to: `/streaming/${file.drive_file_id}`, titolo: `${series.title} · S${selected}E${e.episodeNumber}`, file: file.nome_file } : undefined}
                />
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
