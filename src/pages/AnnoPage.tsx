import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import RiquadroAnno from '../components/RiquadroAnno'
import { EmptyState, ErrorState, Loader } from '../components/States'
import { useAuth } from '../lib/auth'
import { listDiary } from '../lib/diary'
import { listAllWatchedEpisodes } from '../lib/episodes'
import { anniConVisioni, riepilogoArchivio, type EpisodioVisto, type Riga } from '../lib/annoArchivio'
import { getCachedFacts } from '../lib/titleFactsCache'
import { posterUrl } from '../lib/tmdb'
import { logFailure } from '../lib/logFailure'
import type { DiaryEntry } from '../lib/types'

// Il tuo anno: il riepilogo di tutto ciò che si è guardato (vedi
// annoArchivio.ts), dal diario e dagli episodi spuntati, un anno alla volta.
// Quello della sola videoteca sta in /streaming/anno.

const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre']
const data = (g: string) => new Date(`${g}T12:00:00`).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })
const plurale = (n: number, uno: string, tanti: string) => `${n} ${n === 1 ? uno : tanti}`

export default function AnnoPage() {
  const { user } = useAuth()
  const [dati, setDati] = useState<{ diario: DiaryEntry[]; episodi: EpisodioVisto[] } | null>(null)
  const [errore, setErrore] = useState(false)
  const [scelto, setScelto] = useState<number | null>(null)

  useEffect(() => {
    if (!user) return
    Promise.all([
      listDiary(user.id),
      // Gli episodi sono un di più: senza, il riepilogo resta quello del diario.
      listAllWatchedEpisodes(user.id).catch((e: unknown) => {
        logFailure('Il tuo anno: episodi')(e)
        return new Map<string, string>()
      }),
    ]).then(
      ([diario, episodi]) => setDati({ diario, episodi: [...episodi].map(([k, quando]) => ({ tv: Number(k.split('-')[0]), quando })) }),
      (e: unknown) => {
        logFailure('Il tuo anno')(e)
        setErrore(true)
      },
    )
  }, [user])

  const anni = useMemo(() => (dati ? anniConVisioni(dati.diario, dati.episodi) : []), [dati])
  const oggi = new Date().getFullYear()
  const anno = scelto ?? (anni.includes(oggi) ? oggi : (anni[0] ?? null))
  const r = useMemo(() => {
    if (!dati || anno === null) return null
    const chiavi = [...dati.diario.map((d) => `${d.media_type === 'movie' ? 'movie' : 'tv'}-${d.tmdb_id}`), ...dati.episodi.map((e) => `tv-${e.tv}`)]
    return riepilogoArchivio(dati.diario, dati.episodi, anno, getCachedFacts([...new Set(chiavi)]))
  }, [dati, anno])

  if (errore) return <ErrorState title="Il riepilogo non si carica" message="Il diario non risponde: riprova tra poco." />
  if (!dati) return <Loader />

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Il tuo registro" title={anno === null ? 'Il tuo anno' : `Il tuo ${anno}`} subtitle="Tutto ciò che hai segnato nel diario e gli episodi spuntati, al cinema, in videoteca o altrove.">
        {anni.length > 1 && (
          <div role="group" aria-label="Anno" className="flex flex-wrap gap-1">
            {anni.map((a) => (
              <button key={a} onClick={() => setScelto(a)} aria-pressed={a === anno} className={a === anno ? 'btn-primary' : 'btn-ghost'}>
                {a}
              </button>
            ))}
          </div>
        )}
      </PageHeader>

      {!r ? (
        <EmptyState title="Ancora niente da raccontare" message="Il riepilogo si riempie con le visioni che segni nel diario e gli episodi che spunti." icon="📅" />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <RiquadroAnno titolo="Davanti allo schermo" grande={r.ore > 0 ? plurale(r.ore, 'ora', 'ore') : plurale(r.visioni, 'visione', 'visioni')}>
              {plurale(r.film, 'film', 'film')}, {plurale(r.serie, 'serie', 'serie')} e {plurale(r.episodi, 'episodio', 'episodi')}
              {r.rivisti > 0 && ` · ${plurale(r.rivisti, 'titolo rivisto', 'titoli rivisti')}`}
            </RiquadroAnno>
            {r.regista && (
              <RiquadroAnno titolo="Il regista dell’anno" grande={r.regista.nome}>
                {plurale(r.regista.titoli, 'titolo', 'titoli')}
              </RiquadroAnno>
            )}
            {r.attore && (
              <RiquadroAnno titolo="Il volto dell’anno" grande={r.attore.nome}>
                {plurale(r.attore.titoli, 'titolo', 'titoli')}
              </RiquadroAnno>
            )}
            {r.genere && (
              <RiquadroAnno titolo="Il genere" grande={r.genere.nome}>
                {plurale(r.genere.titoli, 'titolo', 'titoli')}
              </RiquadroAnno>
            )}
            {r.votoMedio !== null && (
              <RiquadroAnno titolo="Il voto medio" grande={`★ ${String(r.votoMedio).replace('.', ',')}`}>
                sulle visioni votate
              </RiquadroAnno>
            )}
            {r.mese && (
              <RiquadroAnno titolo="Il mese più pieno" grande={MESI[r.mese.mese]}>
                {plurale(r.mese.visioni, 'visione', 'visioni')}
              </RiquadroAnno>
            )}
            {r.primo && (
              <RiquadroAnno titolo="Il primo dell’anno" grande={r.primo.titolo}>
                il {data(r.primo.data)}
                {r.ultimo && ` · l’ultimo: ${r.ultimo.titolo}, il ${data(r.ultimo.data)}`}
              </RiquadroAnno>
            )}
          </div>

          {r.capolavori.length > 0 && <Parete titolo="I più amati" righe={r.capolavori} />}
          {r.locandine.length > 0 && <Parete titolo="Ciò che hai guardato" righe={r.locandine} />}

          <p className="text-sm text-zinc-500">
            Registi, attori, generi e ore vengono dalle <Link to="/statistiche" className="text-projector hover:underline">Statistiche</Link>: un titolo che non hanno ancora letto conta nei numeri, non nei nomi. Solo la videoteca:{' '}
            <Link to="/streaming/anno" className="text-projector hover:underline">
              il tuo anno in videoteca
            </Link>
            .
          </p>
        </>
      )}
    </div>
  )
}

function Parete({ titolo, righe }: { titolo: string; righe: Riga[] }) {
  return (
    <section aria-label={titolo}>
      <h2 className="mb-3 font-display text-2xl tracking-wide text-zinc-100">{titolo}</h2>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {righe.map((l) => (
          <li key={l.titolo}>
            {l.poster ? (
              <img src={posterUrl(l.poster, 'w185') ?? undefined} alt={l.titolo} loading="lazy" className="aspect-[2/3] w-full rounded-lg object-cover shadow-reel" />
            ) : (
              <div className="flex aspect-[2/3] w-full items-center justify-center rounded-lg bg-theatre-800 p-2 text-center text-xs text-zinc-300">{l.titolo}</div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
