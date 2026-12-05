import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useElencoVideoteca } from '../lib/useElencoVideoteca'
import { useInfoTitoli } from '../lib/useInfoTitoli'
import { usePersistedState } from '../lib/usePersistedState'
import { componiVideoteca } from '../lib/elencoVideoteca'
import { arredaSala, chiaviPerLoghi, chiaviTitoli, custodieDaVideoteca, davantiA, disponiNegozio, filtraCustodie, moduloCon, moduloDi, postoDi, REPARTI, schedeNegozio, sezioniPer, type Custodia, type Reparto } from '../lib/negozio'
import { raccolteUtente } from '../lib/lists'
import { logFailure } from '../lib/logFailure'
import type { Raccolta } from '../lib/raccolte'
import { usePersoneTitoli } from '../lib/usePersoneTitoli'
import { leggiSottogeneri, salvaSottogenere } from '../lib/sottogeneriSalvati'
import { arredoPer } from '../lib/negozioArredo'
import { CHIAVE_TOLTI, senzaTolti, type Tolti } from '../lib/continuaAGuardare'
import { CHIAVE_ADDOBBI } from '../lib/stagioneCineteca'
import { listAll, upsertUserTitle } from '../lib/userTitles'
import { useIdentityCtx } from '../lib/identityCtx'
import type { UserTitle } from '../lib/types'
import { schedeCategorie } from '../lib/fileVideo'
import { etichettaCopia } from '../lib/offlineCache'
import { posterUrl } from '../lib/tmdb'
import Negozio3D from '../components/Negozio3D'
import SchermoCheSiAllarga from '../components/SchermoCheSiAllarga'
import { conSalaCinema, durataDi, versoLaPorta } from '../lib/salaCinema'
import type { Destinazione } from '../lib/useCamminata'
import { menoMovimento, useProiezione } from '../lib/useProiezione'
import { codaDiDischi, statoPerLettore, type FilmInCoda } from '../lib/maratona'
import { indicaSulloScaffale } from '../lib/postoSulloScaffale'
import type { Disco, Posa } from '../lib/negozio'
import CustodiaAperta from '../components/CustodiaAperta'
import VistaVideoteca from '../components/VistaVideoteca'
import PiantaDallAlto from '../components/PiantaDallAlto'
import CommessoNegozio from '../components/CommessoNegozio'
import Modal from '../components/Modal'
import { usePrendiDallaCineteca } from '../lib/usePrendiDallaCineteca'
import { useStagioniSerie } from '../lib/useStagioniSerie'
import { buchiDelleSerie, idSerieTmdb } from '../lib/stagioniTmdb'
import { dimenticaRitorno, leggiRitorno, salvaRitorno } from '../lib/viaggioCineteca'
import ScegliCartella from '../components/ScegliCartella'
import { EmptyState } from '../components/States'
import IngressoCineteca from '../components/IngressoCineteca'
import { ATTESA_MASSIMA, cinetecaPronta, passiAllestimento } from '../lib/prontezzaCineteca'
import { usePrecaricaImmagini } from '../lib/usePrecaricaImmagini'

// La cineteca: la videoteca come la collezione di un appassionato, in cui si
// entra e si cammina, con la sala cinema in fondo. (Nel codice si chiama
// ancora «negozio»: è nata come videonoleggio.) Una corsia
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
  const { info, nomiGeneri, pronto: catalogoPronto } = useInfoTitoli(archivio)
  const [reparto, setReparto] = usePersistedState<Reparto>('ciak:negozio-reparto', 'genere')
  const [presa, setPresa] = useState<Custodia | null>(null)
  // Tornando da un film preso qui si riparte davanti allo scaffale di prima,
  // con la stessa ricerca (vedi viaggioCineteca.ts). Il ritorno vale una volta.
  const [ritorno] = useState(leggiRitorno)
  useEffect(dimenticaRitorno, [])
  const [destinazione, setDestinazione] = useState<Destinazione | null>(ritorno?.posa ? { posa: ritorno.posa, n: 1 } : null)

  // Cosa c'è sugli scaffali: una scheda sola (null = tutte), ricordata, e
  // ciò che risponde alla ricerca, che riaprendo il negozio riparte vuota.
  const [scheda, setScheda] = usePersistedState<string | null>('ciak:negozio-scheda', null)
  const [cerca, setCerca] = useState(ritorno?.cerca ?? '')
  // Sul telefono la testata era quattro righe (un terzo dello schermo): in
  // fila restano 🏠, la ricerca, pianta e commesso; il resto sta in «Filtri».
  const [strumenti, setStrumenti] = useState(false)
  const filtriAttivi = (reparto !== 'genere' ? 1 : 0) + (scheda ? 1 : 0)

  // Le saghe fatte a mano (le «Mie liste» segnate come saga), che diventano
  // cofanetti come quelle di TMDB.
  const [raccolte, setRaccolte] = useState<Raccolta[]>([])
  // Quante delle tre letture dell'arredo (saghe, archivio, sottogeneri) sono
  // arrivate, anche fallite: la sala aspetta loro prima di accendersi.
  const [arredoLetto, setArredoLetto] = useState(0)
  const letto = () => setArredoLetto((n) => n + 1)
  useEffect(() => {
    if (!user) return
    raccolteUtente(user.id).then(setRaccolte, logFailure('Saghe fatte a mano per il negozio')).finally(letto)
  }, [user])

  // L'archivio (preferiti, voti) e il nickname: arredano il negozio coi tuoi
  // gusti. Senza, la sala resta nuda ma funziona.
  const { nickname } = useIdentityCtx()
  const [titoli, setTitoli] = useState<UserTitle[]>([])
  useEffect(() => {
    if (!user) return
    listAll(user.id).then(setTitoli, logFailure('Archivio per arredare il negozio')).finally(letto)
  }, [user])

  // I sottogeneri scelti a mano, per chiave composta: vincono su quelli che
  // Ciak ricava dalle parole chiave di TMDB.
  const [sottogeneri, setSottogeneri] = useState<Map<string, string>>(new Map())
  useEffect(() => {
    if (!user) return
    leggiSottogeneri(user.id).then(setSottogeneri, logFailure('Sottogeneri scelti a mano per il negozio')).finally(letto)
  }, [user])

  const composta = useMemo(() => componiVideoteca(video, archivio, info, raccolte, vistiNelDiario), [video, archivio, info, raccolte, vistiNelDiario])
  const chiavi = useMemo(() => chiaviTitoli(composta, archivio), [composta, archivio])
  const conStudi = useMemo(() => chiaviPerLoghi(composta, archivio), [composta, archivio])
  const { persone, mancanti } = usePersoneTitoli(chiavi, conStudi, reparto === 'sottogenere')
  // Ciò che si è tolto da «Continua a guardare» nella videoteca non sta
  // nemmeno sul suo espositore qui (vedi continuaAGuardare.ts).
  const [tolti] = usePersistedState<Tolti>(CHIAVE_TOLTI, {})
  const custodie = useMemo(
    () => senzaTolti(custodieDaVideoteca(composta, archivio, persone, info.saghe, elenco.miniature), tolti).map((c) => ({ ...c, sottogenere: c.chiavi.map((k) => sottogeneri.get(k)).find((s) => s) ?? null })),
    [composta, archivio, persone, sottogeneri, info.saghe, tolti, elenco.miniature],
  )
  // Gli episodi usciti che mancano nella cartella, serie per serie.
  const stagioniTmdb = useStagioniSerie(useMemo(() => idSerieTmdb(composta.serieGruppi), [composta]))
  const buchi = useMemo(() => buchiDelleSerie(composta.serieGruppi, stagioniTmdb), [composta, stagioniTmdb])
  const schede = useMemo(() => schedeNegozio(custodie, schedeCategorie(video).map((c) => c.nome)), [custodie, video])
  // Una scheda che non c'è più (cartella rinominata) vale «tutto».
  const schedaValida = scheda !== null && schede.some((c) => c.nome === scheda) ? scheda : null
  const mostrate = useMemo(() => filtraCustodie(custodie, { scheda: schedaValida, cerca }), [custodie, schedaValida, cerca])
  const sezioni = useMemo(() => sezioniPer(mostrate, reparto, nomiGeneri, schede.map((c) => c.nome)), [mostrate, reparto, nomiGeneri, schede])
  // Gli addobbi di stagione si spengono dalle Impostazioni.
  const [addobbi] = usePersistedState<boolean>(CHIAVE_ADDOBBI, true)
  const arredo = useMemo(() => arredoPer({ custodie: mostrate, titoli, nickname, addobbi }), [mostrate, titoli, nickname, addobbi])
  const pianta = useMemo(
    () =>
      arredaSala(conSalaCinema(disponiNegozio(sezioni)), {
        consigliati: arredo.consigliati.length,
        novita: arredo.novita.length,
        inCorso: arredo.inCorso.length,
        quadri: arredo.quadri.length,
        tabellone: true,
      }),
    [sezioni, arredo],
  )
  const perPersona = reparto === 'regista' || reparto === 'attore'

  // Il disco preso dalla custodia va in sala: dalla porta si cammina al posto,
  // il disco va nel lettore DVD, tende, conto alla rovescia, e lo schermo si
  // allarga nel lettore (vedi salaCinema.ts).
  // Il disco porta con sé la coda del suo cofanetto: finito, parte il film dopo (vedi maratona.ts).
  const { proiezione, proietta } = useProiezione<Disco & { coda?: FilmInCoda[] }>({
    allaPartenza: () =>
      setDestinazione((d) => ({
        da: 'qui',
        posa: (qui) => {
          // Dove si è adesso, davanti allo scaffale: è lì che si torna dopo il film.
          salvaRitorno({ posa: qui, cerca })
          return versoLaPorta(qui, pianta)
        },
        ms: durataDi('buio'),
        n: (d?.n ?? 0) + 1,
      })),
    inSala: () => {
      // Lo schermo intero si chiede qui, al buio: chiesto al clic sul disco
      // la pagina cambiava misura mentre ci si girava verso la porta, e tutta
      // la sala si ridisegnava a metà del movimento. Al buio non si vede, ed è
      // ancora entro i cinque secondi in cui il browser lo concede dopo il clic.
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.()?.catch(logFailure('Schermo intero per il film'))
      const c = pianta.cinema
      if (c) setDestinazione((d) => ({ da: c.entrata, posa: c.posto, ms: durataDi('sala'), n: (d?.n ?? 0) + 1 }))
    },
    alFilm: (d) => navigate(`/streaming/${d.videoId}`, { state: statoPerLettore({ id: d.videoId, titolo: d.titoloLettore, file: d.file }, d.coda) }),
  })
  const chiedeAlCatalogo = perPersona || reparto === 'sottogenere'

  // Il sottogenere scelto a mano vale per ogni titolo della custodia (tutti i
  // film di un cofanetto). La custodia in mano si aggiorna subito.
  // «📍 Sullo scaffale»: davanti al suo modulo, con la custodia indicata.
  function scaffaleDi(c: Custodia) {
    const posto = postoDi(pianta, c.id)
    if (!posto) return undefined
    return {
      reparto: posto.reparto,
      onVai: () => {
        setPresa(null)
        setDestinazione((d) => ({ posa: davantiA(posto.modulo), n: (d?.n ?? 0) + 1 }))
        indicaSulloScaffale(posto.modulo.chiave, c.id)
      },
    }
  }

  async function scegliSottogenere(c: Custodia, sottogenere: string | null) {
    if (!user) return
    await Promise.all(c.chiavi.map((k) => salvaSottogenere(user.id, k, sottogenere)))
    setSottogeneri((prima) => {
      const dopo = new Map(prima)
      for (const k of c.chiavi) {
        if (sottogenere?.trim()) dopo.set(k, sottogenere.trim())
        else dopo.delete(k)
      }
      return dopo
    })
    setPresa((p) => (p && p.id === c.id ? { ...p, sottogenere: sottogenere?.trim() || null } : p))
  }

  // «Film › Horror»: la sezione e il reparto, che da solo non basta (anche le
  // serie hanno il loro Horror).
  // Stabile: la sala (memorizzata) non si ridisegna per una funzione nuova.
  const vaiAlReparto = useCallback(
    (sezione: string, reparto: string) => {
      const modulo = moduloDi(pianta, sezione, reparto)
      if (modulo) setDestinazione((d) => ({ posa: davantiA(modulo), n: (d?.n ?? 0) + 1 }))
    },
    [pianta],
  )

  // L'allestimento (vedi prontezzaCineteca.ts): la sala si accende quando il
  // negozio è pronto, con le locandine dell'ingresso già scaricate.
  const [scaduto, setScaduto] = useState(false)
  useEffect(() => {
    const t = window.setTimeout(() => setScaduto(true), ATTESA_MASSIMA)
    return () => window.clearTimeout(t)
  }, [])
  const elencoPronto = video.length > 0 && (elenco.caricato || elenco.copiaDel !== null)
  const daPrecaricare = useMemo(
    () =>
      [...arredo.inCorso.slice(0, 8), ...arredo.consigliati.slice(0, 8), ...arredo.novita.slice(0, 8), ...sezioni.flatMap((z) => z.scaffali.flatMap((sc) => sc.custodie)).slice(0, 24)]
        .map((c) => c.copertina ?? posterUrl(c.poster, 'w185'))
        .filter((u): u is string => !!u),
    [arredo, sezioni],
  )
  const stato = { elenco: elencoPronto, catalogo: catalogoPronto, arredo: arredoLetto >= 3 || !user, scaduto, locandine: false }
  const locandine = usePrecaricaImmagini(daPrecaricare, elencoPronto && stato.catalogo && stato.arredo)
  stato.locandine = locandine
  // Una volta accesa resta accesa: un dato che arriva dopo non la rispegne.
  const [accesa, setAccesa] = useState(false)
  const pronta = cinetecaPronta(stato)
  useEffect(() => {
    if (pronta) setAccesa(true)
  }, [pronta])

  // Arrivando da «Prendilo dalla cineteca» nella scheda di un titolo.
  const { assente } = usePrendiDallaCineteca({
    custodie,
    mostrate,
    pianta,
    pronta: elenco.caricato && !elenco.caricando,
    mostraTutto: () => {
      setScheda(null)
      setCerca('')
    },
    vai: (posa) => setDestinazione((d) => ({ posa, n: (d?.n ?? 0) + 1 })),
    prendi: setPresa,
  })

  // La pianta vista dall'alto, con dove si è. La posa vive in una ref dentro
  // la camminata (si scrive a ogni passo senza passare da React): la si legge
  // con una destinazione che lascia dove si è.
  const [mappa, setMappa] = useState<{ qui: Posa | null } | null>(null)
  // Il commesso: «stasera cosa guardo?» fra ciò che c'è sugli scaffali (commesso.ts).
  const [commesso, setCommesso] = useState(false)
  function apriMappa() {
    setMappa({ qui: null })
    setDestinazione((d) => ({
      posa: (qui) => {
        setMappa({ qui })
        return qui
      },
      n: (d?.n ?? 0) + 1,
    }))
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
  const uscita = <VistaVideoteca attuale="cineteca" />

  if (video.length === 0 && elenco.caricando) {
    return (
      <div className="fixed inset-0 z-[60] bg-black">
        <IngressoCineteca passi={passiAllestimento(stato)} />
      </div>
    )
  }
  if (video.length === 0) {
    return (
      <div>
        <EmptyState
          title="La cineteca è vuota"
          message={
            collegato
              ? 'Nella videoteca non ci sono ancora video da mettere sugli scaffali.'
              : 'Collega la cartella dei film o il server di casa dalla pagina Streaming: i loro video diventano gli scaffali della cineteca.'
          }
          icon="🎞️"
        />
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
        {/* La Cineteca copre il menu: senza questa porta, per tornare alla Sala
            si passava dall'Elenco. Solo l'icona sotto i 1536 pixel, perché la
            testata stia su una riga (per farle posto, la ricerca è più stretta). */}
        <Link
          to="/"
          aria-label="Torna alla Sala"
          title="Torna alla Sala"
          className="rounded-lg px-1.5 py-1.5 text-sm text-zinc-400 transition hover:bg-theatre-800 hover:text-zinc-100"
        >
          <span aria-hidden="true">🏠</span>
          <span className="hidden 2xl:inline"> Sala</span>
        </Link>
        <h1 className="sr-only mr-2 font-display text-2xl tracking-wide text-projector sm:not-sr-only">Cineteca</h1>
        {/* Da sm in su l'involucro sparisce (`sm:contents`) e tutto sta in fila
            come prima; sul telefono va in fondo, sotto la riga, quando si apre. */}
        <div id="strumenti-cineteca" className={`${strumenti ? 'flex' : 'hidden'} order-last w-full flex-wrap items-center gap-2 sm:contents`}>
        <div role="tablist" aria-label="Scaffali per" className="flex flex-wrap gap-1">
          {REPARTI.map((r) => (
            <button
              key={r.value}
              type="button"
              role="tab"
              aria-selected={reparto === r.value}
              onClick={() => setReparto(r.value)}
              className={`rounded-lg px-2 py-1.5 text-sm transition 2xl:px-3 ${reparto === r.value ? 'bg-theatre-800 text-projector' : 'text-zinc-400 hover:text-zinc-100'}`}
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
        </div>
        <input
          type="search"
          aria-label="Cerca nella cineteca"
          placeholder="Titolo, regista, attore…"
          value={cerca}
          onChange={(e) => setCerca(e.target.value)}
          className="min-w-0 flex-1 rounded-lg border border-theatre-700 sm:w-36 sm:flex-none 2xl:w-56 bg-theatre-900 px-2 py-1.5 text-sm text-zinc-200 placeholder:text-zinc-500"
        />
        <div className={`${strumenti ? 'flex' : 'hidden'} order-last w-full sm:contents`}>
        <select
          aria-label="Vai al reparto"
          value=""
          onChange={(e) => {
            const [sezione, reparto] = e.target.value.split(SEPARATORE)
            vaiAlReparto(sezione, reparto)
          }}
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
        </div>
        {/* Stretto: in una riga sola con tutto il resto, la sala resta più alta. */}
        <button type="button" onClick={apriMappa} aria-label="Pianta" title="La cineteca vista dall’alto" className="rounded-lg px-2 py-1.5 text-sm tocco:px-3 tocco:py-2 text-zinc-300 transition hover:bg-theatre-800 hover:text-projector">
          🗺️<span className="hidden 2xl:inline"> Pianta</span>
        </button>
        <button type="button" onClick={() => setCommesso(true)} aria-label="Il commesso" title="Stasera cosa guardo? Te lo dice il commesso" className="rounded-lg px-2 py-1.5 text-sm tocco:px-3 tocco:py-2 text-zinc-300 transition hover:bg-theatre-800 hover:text-projector">
          🧑‍💼<span className="hidden 2xl:inline"> Il commesso</span>
        </button>
        <button
          type="button"
          aria-expanded={strumenti}
          aria-controls="strumenti-cineteca"
          onClick={() => setStrumenti((a) => !a)}
          className={`rounded-lg border px-3 py-1.5 text-sm transition sm:hidden ${filtriAttivi > 0 ? 'border-projector/60 text-projector' : 'border-theatre-700 text-zinc-300'}`}
        >
          Filtri{filtriAttivi > 0 ? ` (${filtriAttivi})` : ''}
        </button>
        {riapri && <div className="flex items-center">{riapri}</div>}
        <div className={`${strumenti ? 'flex' : 'hidden'} order-last items-center gap-2 sm:ml-auto sm:flex`}>{uscita}</div>
      </header>
      {(elenco.copiaDel !== null || elenco.errore) && (
        // Un elenco vecchio senza dirlo farebbe cercare un film appena caricato.
        <p role="status" className="bg-theatre-900 px-4 py-1 text-xs text-zinc-400">
          {elenco.errore ?? `🔄 Scaffali dell’elenco ${etichettaCopia(elenco.copiaDel as string)}: ${elenco.caricando ? 'lo aggiorno dalla cartella…' : 'li rifornisco appena la cartella risponde.'}`}
        </p>
      )}
      {assente && (
        <p role="status" className="bg-theatre-900 px-4 py-1 text-xs text-zinc-400">
          Quel titolo non è sugli scaffali: il suo file non è nella cartella collegata né sul server di casa.
        </p>
      )}
      {chiedeAlCatalogo && mancanti > 0 && (
        // Senza dirlo, lo scaffale «Altri registi» pieno, o un genere senza
        // sottogeneri, sembrerebbe un errore.
        <p role="status" className="bg-theatre-900 px-4 py-1 text-xs text-zinc-400">
          {(() => {
            const cosa = perPersona ? 'registi e attori' : 'le parole chiave'
            const quanti = mancanti === 1 ? '1 titolo' : `${mancanti} titoli`
            return navigator.onLine
              ? `Chiedo al catalogo ${cosa} di ${quanti}: gli scaffali si riempiono man mano.`
              : `Senza rete non so ${cosa} di ${quanti}: ${perPersona ? 'stanno fra gli «Altri»' : 'restano nello scaffale del loro genere'}.`
          })()}
        </p>
      )}
      <div className="relative min-h-0 flex-1">
        {/* Cambiando cosa c'è sugli scaffali la sala è un'altra: si riparte dall'ingresso. */}
        {accesa ? (
          <div className="cineteca-accesa absolute inset-0">
          <Negozio3D
            pianta={pianta}
            ingresso={`${reparto}|${schedaValida ?? ''}|${cerca.trim()}`}
            destinazione={destinazione}
            inPausa={presa !== null || proiezione !== null || mappa !== null || commesso}
            onScegli={setPresa}
            onVai={vaiAlReparto}
            arredo={arredo}
            proiezione={proiezione}
          />
          </div>
        ) : (
          <div className="absolute inset-0">
            <IngressoCineteca passi={passiAllestimento(stato)} />
          </div>
        )}
        {/* Il passaggio in sala: il buio, poi le luci basse durante la proiezione. */}
        {proiezione && (
          <>
            <div aria-hidden="true" className={`pointer-events-none absolute inset-0 bg-black ${proiezione.fase === 'buio' ? 'cinema-buio' : 'cinema-luce'}`} />
            {proiezione.fase !== 'buio' && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 40%, transparent 35%, rgba(0,0,0,0.65) 100%)' }} />
            )}
            <p role="status" className="sr-only">
              In sala: {proiezione.titolo}
            </p>
          </>
        )}
        {proiezione?.fase === 'schermo' && <SchermoCheSiAllarga />}
        {mostrate.length === 0 && (
          <p role="status" className="pointer-events-none absolute left-1/2 top-1/3 -translate-x-1/2 rounded-xl bg-black/80 px-5 py-3 text-center text-zinc-200">
            Nessun titolo corrisponde{cerca.trim() ? ` a «${cerca.trim()}»` : ''}: gli scaffali sono vuoti.
          </p>
        )}
        <p className="pointer-events-none absolute bottom-4 left-4 max-w-xs rounded-lg bg-black/60 px-3 py-2 text-xs text-zinc-300 [@media(hover:none)_and_(pointer:coarse)]:hidden">
          <span className="hidden sm:inline">WASD o frecce per camminare (Maiusc per correre). </span>Clicca una custodia per prenderla.
        </p>
      </div>
      {commesso && (
        <Modal title="Stasera cosa guardo?" onClose={() => setCommesso(false)} largo>
          <CommessoNegozio
            custodie={mostrate}
            titoli={titoli}
            nomiGeneri={nomiGeneri}
            onPrendi={(c) => {
              // Il commesso ti porta allo scaffale e ti mette la custodia in mano.
              setCommesso(false)
              const modulo = moduloCon(pianta, c.id)
              if (modulo) setDestinazione((d) => ({ posa: davantiA(modulo), n: (d?.n ?? 0) + 1 }))
              setPresa(c)
            }}
          />
        </Modal>
      )}
      {mappa && (
        <Modal title="La cineteca vista dall’alto" onClose={() => setMappa(null)} largo>
          <PiantaDallAlto
            pianta={pianta}
            qui={mappa.qui}
            onVai={(sezione, r) => {
              setMappa(null)
              vaiAlReparto(sezione, r)
            }}
          />
        </Modal>
      )}
      {presa && (
        <CustodiaAperta
          custodia={presa}
          scaffale={scaffaleDi(presa)}
          buchi={buchi.get(presa.id)}
          statoTitolo={(chiave) => titoli.find((t) => `${t.media_type}-${t.tmdb_id}` === chiave)?.status ?? null}
          onDaVedere={async (f) => {
            if (!user) return
            const salvato = await upsertUserTitle(user.id, { tmdbId: f.id, mediaType: 'movie', title: f.title, posterPath: f.posterPath, genreIds: f.genreIds }, { status: 'to_watch' })
            setTitoli((prima) => [...prima.filter((t) => t.id !== salvato.id), salvato])
          }}
          generi={presa.generi.flatMap((g) => nomiGeneri.get(g) ?? []).slice(0, 3)}
          onChiudi={() => setPresa(null)}
          onGuarda={(d) => {
            setPresa(null)
            // Il film parte a schermo intero: lo si chiede entrando in sala
            // (vedi inSala), o subito senza animazioni, che non entrano in sala.
            if (menoMovimento() && !document.fullscreenElement) document.documentElement.requestFullscreen?.()?.catch(logFailure('Schermo intero per il film'))
            // Senza animazioni non si cammina verso la sala: si torna almeno
            // alla stessa ricerca.
            salvaRitorno({ posa: null, cerca })
            proietta({ ...d, coda: codaDiDischi(presa) }, d.titolo)
          }}
          onSottogenere={presa.chiavi.length > 0 && user ? (s) => scegliSottogenere(presa, s) : undefined}
        />
      )}
    </div>
  )
}
