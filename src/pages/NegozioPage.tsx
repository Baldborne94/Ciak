import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useElencoVideoteca } from '../lib/useElencoVideoteca'
import { useInfoTitoli } from '../lib/useInfoTitoli'
import { usePersistedState } from '../lib/usePersistedState'
import { componiVideoteca } from '../lib/elencoVideoteca'
import { arredaSala, chiaviPerLoghi, chiaviTitoli, custodieDaVideoteca, davantiA, disponiNegozio, filtraCustodie, moduloDi, REPARTI, schedeNegozio, sezioniPer, type Custodia, type Posa, type Reparto } from '../lib/negozio'
import { raccolteUtente } from '../lib/lists'
import { logFailure } from '../lib/logFailure'
import type { Raccolta } from '../lib/raccolte'
import { usePersoneTitoli } from '../lib/usePersoneTitoli'
import { arredoPer } from '../lib/negozioArredo'
import { listAll } from '../lib/userTitles'
import { useIdentityCtx } from '../lib/identityCtx'
import type { UserTitle } from '../lib/types'
import { schedeCategorie } from '../lib/fileVideo'
import { etichettaCopia } from '../lib/offlineCache'
import Negozio3D from '../components/Negozio3D'
import CustodiaAperta from '../components/CustodiaAperta'
import ScegliCartella from '../components/ScegliCartella'
import { EmptyState, Loader } from '../components/States'

// Il negozio: la videoteca come un videonoleggio in cui si entra. Una corsia
// per scheda (Film, Serie TV, Anime…), e dentro gli scaffali per genere, per
// anno, in ordine alfabetico, per regista o per attore; i film di una saga
// stanno in un cofanetto. Si sceglie una scheda sola, se si vuole, e si cerca
// per titolo o per nome, come in un catalogo. Si prende una custodia, la si
// apre e cliccando il disco parte il lettore. Gli stessi
// video della pagina Streaming, letti allo stesso modo (useElencoVideoteca):
// qui cambia solo come si sfogliano.
const SEPARATORE = ' › '

export default function NegozioPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const elenco = useElencoVideoteca(user)
  const { archivio, video, vistiNelDiario } = elenco
  const { info, nomiGeneri } = useInfoTitoli(archivio)
  const [reparto, setReparto] = usePersistedState<Reparto>('ciak:negozio-reparto', 'genere')
  const [presa, setPresa] = useState<Custodia | null>(null)
  const [destinazione, setDestinazione] = useState<{ posa: Posa; n: number } | null>(null)

  // Cosa c'è sugli scaffali: una scheda sola (null = tutte), ricordata, e
  // ciò che risponde alla ricerca, che riaprendo il negozio riparte vuota.
  const [scheda, setScheda] = usePersistedState<string | null>('ciak:negozio-scheda', null)
  const [cerca, setCerca] = useState('')

  // Le saghe fatte a mano (le «Mie liste» segnate come saga), che diventano
  // cofanetti come quelle di TMDB.
  const [raccolte, setRaccolte] = useState<Raccolta[]>([])
  useEffect(() => {
    if (!user) return
    raccolteUtente(user.id).then(setRaccolte, logFailure('Saghe fatte a mano per il negozio'))
  }, [user])

  // L'archivio (preferiti, voti) e il nickname: arredano il negozio coi tuoi
  // gusti. Senza, la sala resta nuda ma funziona.
  const { nickname } = useIdentityCtx()
  const [titoli, setTitoli] = useState<UserTitle[]>([])
  useEffect(() => {
    if (!user) return
    listAll(user.id).then(setTitoli, logFailure('Archivio per arredare il negozio'))
  }, [user])

  const composta = useMemo(() => componiVideoteca(video, archivio, info, raccolte, vistiNelDiario), [video, archivio, info, raccolte, vistiNelDiario])
  const chiavi = useMemo(() => chiaviTitoli(composta, archivio), [composta, archivio])
  const conStudi = useMemo(() => chiaviPerLoghi(composta, archivio), [composta, archivio])
  const { persone, mancanti } = usePersoneTitoli(chiavi, conStudi)
  const custodie = useMemo(() => custodieDaVideoteca(composta, archivio, persone), [composta, archivio, persone])
  const schede = useMemo(() => schedeNegozio(custodie, schedeCategorie(video).map((c) => c.nome)), [custodie, video])
  // Una scheda che non c'è più (cartella rinominata) vale «tutto».
  const schedaValida = scheda !== null && schede.some((c) => c.nome === scheda) ? scheda : null
  const mostrate = useMemo(() => filtraCustodie(custodie, { scheda: schedaValida, cerca }), [custodie, schedaValida, cerca])
  const sezioni = useMemo(() => sezioniPer(mostrate, reparto, nomiGeneri, schede.map((c) => c.nome)), [mostrate, reparto, nomiGeneri, schede])
  const arredo = useMemo(() => arredoPer({ custodie: mostrate, titoli, nickname }), [mostrate, titoli, nickname])
  const pianta = useMemo(
    () => arredaSala(disponiNegozio(sezioni), { consigliati: arredo.consigliati.length, quadri: arredo.quadri.length, candele: arredo.tema.candele, ragnatele: arredo.tema.ragnatele }),
    [sezioni, arredo],
  )
  const perPersona = reparto === 'regista' || reparto === 'attore'

  // «Film › Horror»: la sezione e il reparto, che da solo non basta (anche le
  // serie hanno il loro Horror).
  function vaiAlReparto(valore: string) {
    const [sezione, reparto] = valore.split(SEPARATORE)
    const modulo = moduloDi(pianta, sezione, reparto)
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
        {schede.length > 1 && (
          <select
            aria-label="Mostra"
            value={schedaValida ?? ''}
            onChange={(e) => setScheda(e.target.value || null)}
            className="rounded-lg border border-theatre-700 bg-theatre-900 px-2 py-1.5 text-sm text-zinc-200"
          >
            <option value="">Tutto ({custodie.length})</option>
            {schede.map((c) => (
              <option key={c.nome} value={c.nome}>
                {c.nome} ({c.quante})
              </option>
            ))}
          </select>
        )}
        <input
          type="search"
          aria-label="Cerca nel negozio"
          placeholder="Cerca titolo, regista, attore…"
          value={cerca}
          onChange={(e) => setCerca(e.target.value)}
          className="w-56 rounded-lg border border-theatre-700 bg-theatre-900 px-2 py-1.5 text-sm text-zinc-200 placeholder:text-zinc-500"
        />
        <select
          aria-label="Vai al reparto"
          value=""
          onChange={(e) => vaiAlReparto(e.target.value)}
          className="rounded-lg border border-theatre-700 bg-theatre-900 px-2 py-1.5 text-sm text-zinc-200"
        >
          <option value="" disabled>
            Vai al reparto…
          </option>
          {sezioni.map((z) => (
            <optgroup key={z.nome} label={z.nome}>
              {z.scaffali.map((s) => (
                <option key={s.nome} value={`${z.nome}${SEPARATORE}${s.nome}`}>
                  {s.nome} ({s.custodie.length})
                </option>
              ))}
            </optgroup>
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
      {perPersona && mancanti > 0 && (
        // Senza dirlo, lo scaffale «Altri registi» pieno sembrerebbe un errore.
        <p role="status" className="bg-theatre-900 px-4 py-1 text-xs text-zinc-400">
          {navigator.onLine
            ? `Chiedo al catalogo registi e attori di ${mancanti === 1 ? '1 titolo' : `${mancanti} titoli`}: gli scaffali si riempiono man mano.`
            : `Senza rete non so registi e attori di ${mancanti === 1 ? '1 titolo' : `${mancanti} titoli`}: stanno fra gli «Altri».`}
        </p>
      )}
      <div className="relative min-h-0 flex-1">
        {/* Cambiando cosa c'è sugli scaffali la sala è un'altra: si riparte dall'ingresso. */}
        <Negozio3D pianta={pianta} ingresso={`${reparto}|${schedaValida ?? ''}|${cerca.trim()}`} destinazione={destinazione} inPausa={presa !== null} onScegli={setPresa} arredo={arredo} />
        {mostrate.length === 0 && (
          <p role="status" className="pointer-events-none absolute left-1/2 top-1/3 -translate-x-1/2 rounded-xl bg-black/80 px-5 py-3 text-center text-zinc-200">
            Nessun titolo corrisponde{cerca.trim() ? ` a «${cerca.trim()}»` : ''}: gli scaffali sono vuoti.
          </p>
        )}
        <p className="pointer-events-none absolute bottom-4 left-4 max-w-xs rounded-lg bg-black/60 px-3 py-2 text-xs text-zinc-300">
          <span className="hidden sm:inline">WASD o frecce per camminare (Maiusc per correre). </span>Clicca una custodia per prenderla.
        </p>
      </div>
      {presa && (
        <CustodiaAperta
          custodia={presa}
          generi={presa.generi.flatMap((g) => nomiGeneri.get(g) ?? []).slice(0, 3)}
          onChiudi={() => setPresa(null)}
          onGuarda={(d) => navigate(`/streaming/${d.videoId}`, { state: { titolo: d.titoloLettore, file: d.file } })}
        />
      )}
    </div>
  )
}
