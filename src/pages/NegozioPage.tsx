import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useElencoVideoteca } from '../lib/useElencoVideoteca'
import { useInfoTitoli } from '../lib/useInfoTitoli'
import { usePersistedState } from '../lib/usePersistedState'
import { componiVideoteca } from '../lib/elencoVideoteca'
import { custodieDaVideoteca, davantiA, disponiNegozio, REPARTI, scaffaliPer, type Custodia, type Posa, type Reparto } from '../lib/negozio'
import { etichettaCopia } from '../lib/offlineCache'
import Negozio3D from '../components/Negozio3D'
import CustodiaAperta from '../components/CustodiaAperta'
import ScegliCartella from '../components/ScegliCartella'
import { EmptyState, Loader } from '../components/States'

// Il negozio: la videoteca come un videonoleggio in cui si entra. Gli
// scaffali per genere, per anno, in ordine alfabetico o per scheda; si prende
// una custodia, la si apre e cliccando il disco parte il lettore. Gli stessi
// video della pagina Streaming, letti allo stesso modo (useElencoVideoteca):
// qui cambia solo come si sfogliano.
export default function NegozioPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const elenco = useElencoVideoteca(user)
  const { archivio, video, vistiNelDiario } = elenco
  const { info, nomiGeneri } = useInfoTitoli(archivio)
  const [reparto, setReparto] = usePersistedState<Reparto>('ciak:negozio-reparto', 'genere')
  const [presa, setPresa] = useState<Custodia | null>(null)
  const [destinazione, setDestinazione] = useState<{ posa: Posa; n: number } | null>(null)

  const custodie = useMemo(
    () => custodieDaVideoteca(componiVideoteca(video, archivio, info, [], vistiNelDiario), archivio),
    [video, archivio, info, vistiNelDiario],
  )
  const scaffali = useMemo(() => scaffaliPer(custodie, reparto, nomiGeneri), [custodie, reparto, nomiGeneri])
  const pianta = useMemo(() => disponiNegozio(scaffali), [scaffali])

  function vaiAlReparto(nome: string) {
    const modulo = pianta.moduli.find((m) => m.reparto === nome)
    if (modulo) setDestinazione((d) => ({ posa: davantiA(modulo), n: (d?.n ?? 0) + 1 }))
  }

  const collegato = elenco.casaCollegata || elenco.cartella !== null
  // Riaprendo il browser il permesso della cartella va ridato con un clic.
  const riapri = elenco.cartellaDaRiaprire && (
    <ScegliCartella
      riapri
      etichetta={`📂 Riapri la cartella «${elenco.cartella}»`}
      className="btn-primary"
      onFatto={() => void elenco.cartellaPronta()}
      onErrore={elenco.setErrore}
    />
  )
  const uscita = (
    <Link to="/streaming" className="btn-ghost">
      ← Esci dal negozio
    </Link>
  )

  if (video.length === 0) {
    return (
      <div>
        {elenco.caricando ? (
          <Loader label="Apro il negozio…" />
        ) : (
          <EmptyState
            title="Il negozio è vuoto"
            message={
              collegato
                ? 'Nella videoteca non ci sono ancora video da mettere sugli scaffali.'
                : 'Collega la cartella dei film o il server di casa dalla pagina Streaming: i loro video diventano gli scaffali del negozio.'
            }
            icon="🏬"
          />
        )}
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {riapri}
          {uscita}
        </div>
      </div>
    )
  }

  return (
    // A tutto schermo, sopra il menu: si entra in un posto, non in una pagina.
    <div className="fixed inset-0 z-[60] flex flex-col bg-black">
      <header className="flex flex-wrap items-center gap-2 border-b border-theatre-800 bg-theatre-950/95 px-4 py-2">
        <h1 className="mr-2 font-display text-2xl tracking-wide text-projector">Ciak Video</h1>
        <div role="tablist" aria-label="Scaffali per" className="flex flex-wrap gap-1">
          {REPARTI.map((r) => (
            <button
              key={r.value}
              type="button"
              role="tab"
              aria-selected={reparto === r.value}
              onClick={() => setReparto(r.value)}
              className={`rounded-lg px-3 py-1.5 text-sm transition ${reparto === r.value ? 'bg-theatre-800 text-projector' : 'text-zinc-400 hover:text-zinc-100'}`}
            >
              {r.label}
            </button>
          ))}
        </div>
        <select
          aria-label="Vai al reparto"
          value=""
          onChange={(e) => vaiAlReparto(e.target.value)}
          className="rounded-lg border border-theatre-700 bg-theatre-900 px-2 py-1.5 text-sm text-zinc-200"
        >
          <option value="" disabled>
            Vai al reparto…
          </option>
          {scaffali.map((s) => (
            <option key={s.nome} value={s.nome}>
              {s.nome} ({s.custodie.length})
            </option>
          ))}
        </select>
        <div className="ml-auto flex items-center gap-2">
          {riapri}
          {uscita}
        </div>
      </header>
      {(elenco.copiaDel !== null || elenco.errore) && (
        // Un elenco vecchio senza dirlo farebbe cercare un film appena caricato.
        <p role="status" className="bg-theatre-900 px-4 py-1 text-xs text-zinc-400">
          {elenco.errore ?? `🔄 Scaffali dell’elenco ${etichettaCopia(elenco.copiaDel as string)}: ${elenco.caricando ? 'lo aggiorno dalla cartella…' : 'li rifornisco appena la cartella risponde.'}`}
        </p>
      )}
      <div className="relative min-h-0 flex-1">
        <Negozio3D pianta={pianta} ingresso={reparto} destinazione={destinazione} inPausa={presa !== null} onScegli={setPresa} />
        <p className="pointer-events-none absolute bottom-4 left-4 max-w-xs rounded-lg bg-black/60 px-3 py-2 text-xs text-zinc-300">
          <span className="hidden sm:inline">WASD o frecce per camminare (Maiusc per correre), </span>trascina per guardarti intorno, clicca una custodia per prenderla.
        </p>
      </div>
      {presa && (
        <CustodiaAperta
          custodia={presa}
          generi={presa.generi.flatMap((g) => nomiGeneri.get(g) ?? []).slice(0, 3)}
          onChiudi={() => setPresa(null)}
          onGuarda={(c) => navigate(`/streaming/${c.disco.videoId}`, { state: { titolo: c.disco.titoloLettore, file: c.disco.file } })}
        />
      )}
    </div>
  )
}
