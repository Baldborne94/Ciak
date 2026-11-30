import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { EmptyState, ErrorState, Loader } from '../components/States'
import { useAuth } from '../lib/auth'
import { elencaStreaming, type VoceStreaming } from '../lib/streaming'
import { anniConVisioni, riepilogoAnno } from '../lib/annoVideoteca'
import { getCachedFacts } from '../lib/titleFactsCache'
import { posterUrl } from '../lib/tmdb'
import { logFailure } from '../lib/logFailure'

// Il tuo anno in videoteca: il riepilogo di ciò che si è guardato dai propri
// file (vedi annoVideoteca.ts), un anno alla volta.

const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre']
const data = (g: string) => new Date(`${g}T12:00:00`).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })
const durata = (minuti: number) => (minuti >= 60 ? `${Math.floor(minuti / 60)} h ${String(minuti % 60).padStart(2, '0')} min` : `${minuti} min`)

export default function AnnoVideotecaPage() {
  const { user } = useAuth()
  const [righe, setRighe] = useState<VoceStreaming[] | null>(null)
  const [errore, setErrore] = useState(false)
  const [scelto, setScelto] = useState<number | null>(null)

  useEffect(() => {
    if (!user) return
    elencaStreaming(user.id).then(setRighe, (e: unknown) => {
      logFailure('Il tuo anno in videoteca')(e)
      setErrore(true)
    })
  }, [user])

  const anni = useMemo(() => anniConVisioni(righe ?? []), [righe])
  // Di partenza l'anno in corso, se c'è qualcosa; se no il più recente.
  const anno = scelto ?? (anni.includes(new Date().getFullYear()) ? new Date().getFullYear() : (anni[0] ?? null))
  const r = useMemo(() => {
    if (!righe || anno === null) return null
    const fatti = getCachedFacts(righe.flatMap((v) => (v.tmdb_id && v.media_type ? [`${v.media_type}-${v.tmdb_id}`] : [])))
    return riepilogoAnno(righe, anno, fatti)
  }, [righe, anno])

  const indietro = (
    <Link to="/streaming" className="text-sm text-zinc-400 hover:text-zinc-200">
      ← Torna ai film
    </Link>
  )
  if (errore) {
    return (
      <div className="space-y-4">
        {indietro}
        <ErrorState title="Il riepilogo non si carica" message="L’archivio della videoteca non risponde: riprova tra poco." />
      </div>
    )
  }
  if (!righe) return <Loader />

  return (
    <div className="space-y-6">
      {indietro}
      <PageHeader eyebrow="Videoteca" title={anno === null ? 'Il tuo anno in videoteca' : `Il tuo ${anno} in videoteca`}>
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
        <EmptyState title="Ancora niente da raccontare" message="Il riepilogo si riempie coi film e gli episodi che finisci di guardare dalla videoteca." />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Riquadro titolo="Davanti allo schermo" grande={`${r.ore} ${r.ore === 1 ? 'ora' : 'ore'}`}>
              {r.film} film e {r.episodi} {r.episodi === 1 ? 'episodio' : 'episodi'} finiti
            </Riquadro>
            {r.serie && (
              <Riquadro titolo="La serie dell’anno" grande={r.serie.titolo}>
                {r.serie.episodi} {r.serie.episodi === 1 ? 'episodio' : 'episodi'}
              </Riquadro>
            )}
            {r.genere && (
              <Riquadro titolo="Il genere" grande={r.genere.nome}>
                {r.genere.titoli} {r.genere.titoli === 1 ? 'titolo' : 'titoli'}
              </Riquadro>
            )}
            {r.mese && (
              <Riquadro titolo="Il mese più pieno" grande={MESI[r.mese.mese]}>
                {r.mese.finiti} {r.mese.finiti === 1 ? 'titolo finito' : 'titoli finiti'}
              </Riquadro>
            )}
            {r.giornoPiuLungo && (
              <Riquadro titolo="La maratona più lunga" grande={data(r.giornoPiuLungo.data)}>
                {r.giornoPiuLungo.titoli} di fila, {durata(r.giornoPiuLungo.minuti)}
              </Riquadro>
            )}
            {r.primo && (
              <Riquadro titolo="Il primo dell’anno" grande={r.primo.titolo}>
                il {data(r.primo.data)}
                {r.ultimo && ` · l’ultimo: ${r.ultimo.titolo}, il ${data(r.ultimo.data)}`}
              </Riquadro>
            )}
          </div>

          {r.locandine.length > 0 && (
            <section aria-label="Ciò che hai guardato">
              <h2 className="mb-3 font-display text-2xl tracking-wide text-zinc-100">Ciò che hai guardato</h2>
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                {r.locandine.map((l) => (
                  <li key={l.poster}>
                    <img src={posterUrl(l.poster, 'w185') ?? undefined} alt={l.titolo} loading="lazy" className="aspect-[2/3] w-full rounded-lg object-cover shadow-reel" />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  )
}

function Riquadro({ titolo, grande, children }: { titolo: string; grande: string; children: ReactNode }) {
  return (
    <section aria-label={titolo} className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.06] to-transparent p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-projector/80">{titolo}</p>
      <p className="mt-2 font-display text-3xl tracking-wide first-letter:uppercase text-zinc-50">{grande}</p>
      <p className="mt-1 text-sm text-zinc-400">{children}</p>
    </section>
  )
}
