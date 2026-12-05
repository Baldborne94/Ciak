import { useEffect, useRef, useState } from 'react'
import Modal from './Modal'
import CopertinaCustodia from './CopertinaCustodia'
import RetroCustodia from './RetroCustodia'
import DiscoScelto from './DiscoScelto'
import StagioneScelta from './StagioneScelta'
import { useEpisodiStagione } from '../lib/useEpisodiStagione'
import { useRetroCustodia, useRetroDi } from '../lib/useRetroCustodia'
import { descriviMancanti, type BucoStagione } from '../lib/stagioniTmdb'
import { useFilmMancantiSaga } from '../lib/sagaMancanti'
import { logFailure } from '../lib/logFailure'
import type { MediaItem, TitleStatus } from '../lib/types'
import SottogenereCustodia from './SottogenereCustodia'
import VaschettaDischi, { type PostoDisco } from './VaschettaDischi'
import { misureCustodia, PROPORZIONE } from '../lib/misureCustodia'
import { useVoloScaffale, variabiliVolo } from '../lib/useVoloScaffale'
import type { Volo } from '../lib/postoSulloScaffale'
import { etichettaDisco, nomeStagione, type Custodia, type Disco } from '../lib/negozio'
import { daDoveCominciare } from '../lib/maratona'

// La custodia presa dallo scaffale, come un Blu-ray tenuto in mano: niente
// finestra intorno, è lei che riempie lo schermo. La si apre, e dentro a
// sinistra c'è la vaschetta coi dischi (cliccando il disco parte il film), a
// destra il libretto con le informazioni. La si gira: sul retro, di cosa
// parla e il trailer (vedi RetroCustodia). Un cofanetto ha un
// disco per film: il primo clic su un disco lo sceglie (accanto, e sul retro,
// di cosa parla e il trailer), il secondo lo fa partire. Il disco gira un attimo prima di partire, come nel lettore;
// chi ha chiesto meno animazioni parte subito. Un film in più parti (Memories)
// è un cofanetto con un disco per parte, che si chiama film.

// Le facce sono disegnate per una larghezza di riferimento e ingrandite con
// `zoom` (che rifà l'impaginazione, non stira l'immagine): il testo resta
// nitido a ogni misura.
const BASE_RETRO = 243
const BASE_LIBRETTO = 340
const PLASTICA = 'linear-gradient(135deg, #1e40af 0%, #1d4ed8 35%, #1e3a8a 70%, #172554 100%)'
// Quanto ci mette il coperchio a chiudersi (la `duration-700` qui sotto):
// girandola da aperta, il giro aspetta tanto.
const CHIUSURA = 700
const ATTESA_DISCO = 650
// Lo spessore della custodia: il retro sta dietro la copertina di tanto.
const SPESSORE = 14
// Rimessa sullo scaffale: prima si richiude (il coperchio, o la si rigira
// sul davanti), poi torna al suo posto (.custodia-sullo-scaffale; o, se il
// posto non si vede, vola via: .custodia-riposta).
const RICHIUDI = CHIUSURA
const VOLA_VIA = 650

function menoMovimento(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

export default function CustodiaAperta({
  custodia: c,
  generi,
  onChiudi,
  onGuarda,
  onSottogenere,
  buchi = [],
  statoTitolo,
  onDaVedere,
  scaffale,
}: {
  custodia: Custodia
  // I nomi dei generi, già tradotti.
  generi: string[]
  onChiudi: () => void
  onGuarda: (d: Disco) => void
  // Scegliere a mano il sottogenere (lo scaffale per sottogenere). Senza, non
  // si offre.
  onSottogenere?: (sottogenere: string | null) => Promise<void>
  // Di una serie, gli episodi usciti che nella cartella non ci sono (vedi
  // buchiDelleSerie): si scoprivano solo guardando.
  buchi?: BucoStagione[]
  // Dei film della saga che mancano nella videoteca: cosa ne dice l'archivio
  // (visto, già in «Da vedere»), e come metterli in «Da vedere».
  statoTitolo?: (chiave: string) => TitleStatus | null
  onDaVedere?: (film: MediaItem) => Promise<void>
  // Dove sta sugli scaffali, e come andarci: presa da un espositore non si
  // sapeva dove ritrovarla.
  scaffale?: { reparto: string; onVai: () => void }
}) {
  const [{ L, verticale }] = useState(() => misureCustodia(typeof window !== 'undefined' ? window.innerWidth : 1024, typeof window !== 'undefined' ? window.innerHeight : 768))
  const A = Math.round(L * PROPORZIONE)
  // Dal suo posto sullo scaffale alla mano, e ritorno.
  const scatola = useRef<HTMLDivElement>(null)
  const { andata, ritorno } = useVoloScaffale(c.id, scatola, L, A, verticale)
  const [volo, setVolo] = useState<Volo | null>(null)
  const [aperta, setAperta] = useState(false)
  const [girata, setGirata] = useState(false)
  // Il retro si scrive la prima volta che lo si gira, e poi resta (rigirando
  // non deve sparire a metà giro).
  const [retroVisto, setRetroVisto] = useState(false)
  const retro = useRetroCustodia(c, girata)
  // Il trailer, dal retro: si guarda accanto alla custodia.
  const [trailer, setTrailer] = useState<string | null>(null)
  // In un cofanetto, il disco scelto: se ne legge il retro come di un film solo.
  const [scelto, setScelto] = useState<Disco | null>(null)
  const retroDisco = useRetroDi(scelto?.chiave, scelto !== null)
  const scegli = (d: Disco | null) => {
    setScelto(d)
    setTrailer(null)
  }
  // Il disco che sta entrando nel lettore.
  const [parte, setParte] = useState<string | null>(null)
  const timer = useRef<number | null>(null)
  // Rimessa a posto: prima si richiude, poi vola via.
  const [riponi, setRiponi] = useState<'no' | 'chiude' | 'vola'>('no')
  const timerRiponi = useRef<number[]>([])
  // Girata da aperta: si sta richiudendo, e poi si gira.
  const [siGira, setSiGira] = useState(false)
  const timerGiro = useRef<number | null>(null)
  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current)
    if (timerGiro.current !== null) window.clearTimeout(timerGiro.current)
    timerRiponi.current.forEach((t) => window.clearTimeout(t))
  }, [])
  const disco = useRef<HTMLButtonElement>(null)
  // Aperta la custodia, il focus passa al disco da guardare (in un cofanetto,
  // il primo film non ancora visto): Invio di nuovo, e parte.
  useEffect(() => {
    if (aperta) disco.current?.focus()
  }, [aperta])

  const cofanetto = c.tipo === 'cofanetto'
  // I film della saga che nella videoteca non ci sono. In un cofanetto sono
  // dischi vuoti al loro posto, nell'ordine d'uscita (`order` del flex: i
  // dischi veri restano dove sono nel codice).
  const mancanti = useFilmMancantiSaga(c.saga, c.chiavi)
  const [aggiunti, setAggiunti] = useState<Set<number>>(new Set())
  const vuoti = cofanetto ? mancanti : []
  const ordine = new Map(
    [...c.dischi.map((d, i) => ({ chiave: d.videoId, anno: d.anno?.slice(0, 4) ?? '9999', i })), ...vuoti.map((f, i) => ({ chiave: `manca-${f.id}`, anno: f.releaseDate?.slice(0, 4) ?? '9999', i: c.dischi.length + i }))]
      .sort((a, b) => a.anno.localeCompare(b.anno) || a.i - b.i)
      .map((x, posto) => [x.chiave, posto]),
  )
  // Una serie con più stagioni: un disco per stagione, quello da vedere segnato.
  // Come in un cofanetto, il primo clic sceglie il disco (nel libretto la
  // stagione e i suoi episodi), il secondo lo guarda.
  const stagioni = c.tipo === 'serie' && c.dischi.length > 1
  const piuDischi = cofanetto || stagioni
  const tvId = c.tipo === 'serie' && c.chiavi[0]?.startsWith('tv-') ? Number(c.chiavi[0].slice(3)) : null
  const episodi = useEpisodiStagione(tvId, stagioni ? scelto?.stagione : null, stagioni && scelto !== null)
  // Grande quanto lo schermo: la locandina più definita.
  const copertina = <CopertinaCustodia custodia={c} misura="w500" grande />

  // «Rimetti sullo scaffale», anche con Esc: la custodia si richiude e torna al
  // suo posto, invece di sparire di colpo. Chi ha chiesto meno animazioni la
  // posa subito.
  function rimetti() {
    if (riponi !== 'no' || parte) return
    if (menoMovimento()) {
      onChiudi()
      return
    }
    const daRichiudere = aperta || girata
    if (timerGiro.current !== null) window.clearTimeout(timerGiro.current)
    timerGiro.current = null
    setSiGira(false)
    setAperta(false)
    setGirata(false)
    setTrailer(null)
    setRiponi('chiude')
    const vola = daRichiudere ? RICHIUDI : 0
    timerRiponi.current = [
      window.setTimeout(() => {
        setVolo(ritorno())
        setRiponi('vola')
      }, vola),
      window.setTimeout(onChiudi, vola + VOLA_VIA),
    ]
  }

  function avvia(d: Disco) {
    if (parte || riponi !== 'no') return
    setParte(d.videoId)
    if (menoMovimento()) onGuarda(d)
    else timer.current = window.setTimeout(() => onGuarda(d), ATTESA_DISCO)
  }

  // «▶ Guarda di fila», come sulla saga dell'elenco: parte dal film a metà (o
  // dal primo non visto) e il lettore riceve la coda dei dischi (vedi
  // codaDiDischi). La maratona c'era già, ma solo per chi sapeva che bastava
  // far partire un disco: il pulsante stava solo nell'elenco.
  const diFila = cofanetto && c.dischi.length > 1 ? daDoveCominciare(c.dischi.map((d) => ({ id: d.videoId, titolo: d.titolo })), (id) => c.dischi.find((d) => d.videoId === id)?.stato ?? 'nuovo') : null
  const primoDiFila = diFila ? (c.dischi.find((d) => d.videoId === diFila.id) ?? null) : null
  function guardaDiFila() {
    if (!primoDiFila) return
    // Si vede il disco entrare nel lettore: se è chiusa, la si apre.
    if (!girata) setAperta(true)
    avvia(primoDiFila)
  }

  const statoDi = (d: Disco) => (d.stato === 'visto' ? '✓ Visto' : d.stato === 'riprendi' ? 'Lasciato a metà' : null)
  // Con più stagioni lo dice l'elenco, accanto alla stagione.
  const stato = cofanetto || stagioni ? null : statoDi(c.disco)
  const anni = c.dischi.map((d) => d.anno?.slice(0, 4)).filter((a): a is string => !!a)
  const periodo = cofanetto && anni.length > 1 && anni[0] !== anni[anni.length - 1] ? `${anni[0]}–${anni[anni.length - 1]}` : c.anno?.slice(0, 4)
  // La vaschetta: un posto per disco, e uno vuoto per ogni film che manca.
  const posti: PostoDisco[] = [
    ...c.dischi.map((d, i): PostoDisco => {
      const daScegliere = piuDischi && scelto?.videoId !== d.videoId
      const nome = d.parte ?? (cofanetto ? d.titolo : stagioni ? nomeStagione(d.stagione) : c.titolo)
      return {
        chiave: d.videoId,
        ordine: ordine.get(d.videoId) ?? i,
        sopra: piuDischi ? `Disco ${i + 1}` : 'Cineteca · HD',
        scritta: nome,
        sotto: d.episodio,
        poster: d.poster ?? c.poster,
        etichetta: daScegliere ? `Scegli il disco «${cofanetto ? d.titolo : nomeStagione(d.stagione)}»` : etichettaDisco(d),
        suggerimento: cofanetto ? d.titolo : stagioni ? nomeStagione(d.stagione) : 'Metti il disco nel lettore',
        onClick: () => (daScegliere ? scegli(d) : avvia(d)),
        scelto: scelto?.videoId === d.videoId,
        segnato: stagioni && !scelto && d.videoId === c.disco.videoId,
        daVedere: stagioni && d.videoId === c.disco.videoId,
        visto: piuDischi && d.stato === 'visto',
        parte: parte === d.videoId,
      }
    }),
    ...vuoti.map(
      (f, i): PostoDisco => ({
        chiave: `manca-${f.id}`,
        ordine: ordine.get(`manca-${f.id}`) ?? c.dischi.length + i,
        sopra: '',
        scritta: f.title,
        sotto: null,
        poster: null,
        manca: true,
        etichetta: `Manca: ${f.title}`,
        suggerimento: `${f.title}: nella videoteca non c’è`,
      }),
    ),
  ]
  // Girarla: il retro è dietro la copertina, quindi da aperta prima si chiude
  // il coperchio e solo dopo si gira, come si fa con una custodia vera. Le due
  // cose insieme, a metà giro, erano un groviglio di facce una dentro l'altra.
  function gira(sulRetro: boolean) {
    if (siGira || parte || riponi !== 'no') return
    setRetroVisto(true)
    if (!sulRetro || !aperta || menoMovimento()) {
      setAperta(false)
      setGirata(sulRetro)
      return
    }
    setAperta(false)
    setSiGira(true)
    timerGiro.current = window.setTimeout(() => {
      timerGiro.current = null
      setSiGira(false)
      setGirata(true)
    }, CHIUSURA)
  }
  // Il trailer sta sul retro, come la trama: chiesto da dentro (il disco scelto
  // di un cofanetto), la custodia si richiude e si gira.
  const mostraTrailer = (chiave: string) => {
    setTrailer(chiave)
    gira(true)
  }

  // Il libretto, a destra a custodia aperta: cosa c'è dentro, chi l'ha fatto,
  // a che punto si è. In un cofanetto, il disco scelto.
  const libretto = (
    <div className="space-y-2 text-xs leading-snug">
      <div>
        <p className="font-display text-lg leading-tight text-zinc-100">{c.titolo}</p>
        <p className="text-zinc-400">
          {[stagioni ? `Serie · ${c.dischi.length} stagioni` : c.tipo === 'serie' ? 'Serie' : c.parti ? `Film in ${c.dischi.length} parti` : cofanetto ? `Cofanetto · ${c.dischi.length} film` : 'Film', periodo, ...generi].filter(Boolean).join(' · ')}
        </p>
      </div>
      {c.registi.length > 0 && (
        <p className="text-zinc-300">
          {c.tipo === 'serie' ? 'Di' : 'Regia di'} {c.registi.slice(0, 2).join(', ')}
        </p>
      )}
      {c.attori.length > 0 && <p className="text-zinc-400">Con {c.attori.slice(0, 3).join(', ')}</p>}
      {stato && <p className="text-zinc-200">{stato}</p>}
      {cofanetto && scelto && (
        <DiscoScelto
          disco={scelto}
          numero={c.dischi.findIndex((d) => d.videoId === scelto.videoId) + 1}
          totale={c.dischi.length}
          retro={retroDisco}
          onGuarda={() => avvia(scelto)}
          onTrailer={mostraTrailer}
          onTutti={() => scegli(null)}
        />
      )}
      {cofanetto && !scelto && (
        <ol aria-label={c.parti ? 'Parti del film' : 'Dischi del cofanetto'} className="space-y-0.5 text-zinc-300">
          {c.dischi.map((d) => (
            <li key={d.videoId}>
              <button type="button" onClick={() => scegli(d)} className="text-left hover:text-projector" title="Di cosa parla, e il trailer">
                {d.parte ?? d.titolo}
                {d.anno && !d.parte && <span className="text-zinc-500"> · {d.anno.slice(0, 4)}</span>}
                {statoDi(d) && <span className="text-zinc-500"> · {statoDi(d)}</span>}
              </button>
            </li>
          ))}
        </ol>
      )}
      {stagioni && scelto && (
        <StagioneScelta
          disco={scelto}
          numero={c.dischi.findIndex((d) => d.videoId === scelto.videoId) + 1}
          totale={c.dischi.length}
          episodi={episodi}
          buco={buchi.find((b) => b.stagione === scelto.stagione)}
          onGuarda={() => avvia(scelto)}
          onTutte={() => scegli(null)}
        />
      )}
      {stagioni && !scelto && (
        <ol aria-label="Stagioni della serie" className="space-y-0.5 text-zinc-300">
          {c.dischi.map((d) => (
            <li key={d.videoId}>
              <button type="button" onClick={() => scegli(d)} className="text-left hover:text-projector" title="Gli episodi di questa stagione">
                {nomeStagione(d.stagione)}
                <span className={d.videoId === c.disco.videoId ? 'text-projector' : 'text-zinc-500'}>
                  {' · '}
                  {d.videoId === c.disco.videoId
                    ? `da qui: ${d.episodio}${d.stato === 'riprendi' ? ', lasciato a metà' : ''}`
                    : d.stato === 'visto'
                      ? '✓ Vista'
                      : `da ${d.episodio}`}
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
      {c.disco.episodio && !stagioni && <p className="text-zinc-300">Sul disco: {c.disco.episodio}</p>}
      {mancanti.length > 0 && c.saga && (
        <div>
          <p className="text-zinc-400">Della saga «{c.saga.nome.replace(/\s+Collection$/i, '')}» nella videoteca manca:</p>
          <ul aria-label="Film della saga che mancano" className="mt-1 space-y-1">
            {mancanti.map((f) => {
              const stato = aggiunti.has(f.id) ? 'to_watch' : (statoTitolo?.(`movie-${f.id}`) ?? null)
              return (
                <li key={f.id} className="flex flex-wrap items-center justify-between gap-1 text-zinc-300">
                  <span>
                    {f.title}
                    {f.releaseDate && <span className="text-zinc-500"> · {f.releaseDate.slice(0, 4)}</span>}
                  </span>
                  {stato === 'to_watch' ? (
                    <span className="text-emerald-300">✓ In «Da vedere»</span>
                  ) : stato === 'watched' ? (
                    <span className="text-zinc-500">Visto, ma qui non c’è</span>
                  ) : onDaVedere ? (
                    <button
                      type="button"
                      className="rounded-md bg-theatre-800 px-2 py-0.5 text-zinc-200 hover:bg-theatre-700"
                      aria-label={`Metti «${f.title}» in Da vedere`}
                      onClick={() =>
                        void onDaVedere(f)
                          .then(() => setAggiunti((a) => new Set(a).add(f.id)))
                          .catch(logFailure('Film della saga in «Da vedere»'))
                      }
                    >
                      + Da vedere
                    </button>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </div>
      )}
      {onSottogenere && (
        <div className="border-t border-white/10 pt-2">
          <SottogenereCustodia custodia={c} onSalva={onSottogenere} />
        </div>
      )}
      {buchi.length > 0 && !(stagioni && scelto) && (
        <ul aria-label="Episodi mancanti" className="space-y-0.5 text-amber-300">
          {buchi.map((b) => (
            <li key={b.stagione}>
              ⚠ {nomeStagione(b.stagione)}: {b.nellaCartella === 0 ? 'uscita, ma nella cartella non c’è' : descriviMancanti(b.mancanti)}
            </li>
          ))}
        </ul>
      )}
    </div>
  )

  const ruota = verticale ? 'rotateX' : 'rotateY'
  const faccia = { background: PLASTICA, backfaceVisibility: 'hidden' as const }
  const pillola = 'rounded-full border border-white/15 bg-black/60 px-4 py-2 text-sm text-zinc-100 transition hover:bg-white/15 disabled:opacity-40'

  return (
    // Tornando sullo scaffale il velo si alza: la si vede posarsi al suo posto.
    <Modal title={c.titolo} onClose={rimetti} nudo velo={riponi !== 'vola'}>
      <div className="flex flex-col items-center gap-3">
        <div
          ref={scatola}
          className="relative shrink-0 transition-[height] duration-700 ease-in-out motion-reduce:transition-none"
          style={{ width: verticale ? L : 2 * L, height: verticale && aperta ? 2 * A : A, perspective: 2400 }}
        >
          {/* Arriva in mano dal suo posto sullo scaffale, e ci torna (vedi
              useVoloScaffale e le animazioni in index.css). Se il posto non si
              vede, arriva e se ne va come prima. */}
          <div
            className={riponi === 'vola' ? (volo ? 'custodia-sullo-scaffale' : 'custodia-riposta') : andata ? 'custodia-dallo-scaffale' : 'custodia-presa'}
            style={variabiliVolo(riponi === 'vola' ? volo : andata)}
          >
            <div
              className="relative transition-transform duration-700 ease-in-out motion-reduce:transition-none"
              style={{
                width: L,
                height: A,
                transformStyle: 'preserve-3d',
                transform: `${verticale ? `translateY(${aperta ? A : 0}px)` : `translateX(${aperta ? L : L / 2}px)`} rotateY(${girata ? 180 : 0}deg)`,
              }}
            >
              {/* Il dorso, sul cardine, girato verso fuori: col titolo, come sullo scaffale di casa. */}
              <div
                aria-hidden="true"
                className="absolute inset-y-0 left-0 flex items-center justify-center overflow-hidden text-[10px] font-bold uppercase tracking-widest text-white"
                style={{ width: SPESSORE, background: '#1e3a8a', transformOrigin: 'left center', transform: `translateZ(-${SPESSORE}px) rotateY(-90deg)`, writingMode: 'vertical-rl' }}
              >
                <span className="truncate">{c.titolo}</span>
              </div>
              {/* Il retro: dietro il libretto, girato verso il fondo. Di cosa
                  parla, e il trailer. */}
              <section
                aria-label="Retro della custodia"
                aria-hidden={!girata}
                className="absolute inset-0 rounded-[10px] p-[2.2%] shadow-2xl"
                style={{ ...faccia, transform: `translateZ(-${SPESSORE}px) rotateY(180deg)` }}
              >
                <div className="h-full w-full" style={{ zoom: L / BASE_RETRO }}>
                  {retroVisto &&
                    (scelto && cofanetto ? (
                      <RetroCustodia
                        custodia={{ ...c, tipo: 'film', titolo: scelto.titolo, anno: scelto.anno, registi: scelto.registi ?? [], attori: scelto.attori ?? [], dischi: [scelto], disco: scelto }}
                        generi={[]}
                        retro={retroDisco}
                        onTrailer={setTrailer}
                        trailer={trailer}
                        onIndietro={() => scegli(null)}
                      />
                    ) : (
                      <RetroCustodia custodia={c} generi={generi} retro={retro} onTrailer={setTrailer} trailer={trailer} onScegli={cofanetto ? scegli : undefined} />
                    ))}
                </div>
              </section>
              {/* Dentro, a destra: il libretto con le informazioni, infilato sotto
                  le linguette come in un Blu-ray. */}
              <section aria-label="Libretto della custodia" className="absolute inset-0 rounded-[10px] p-[3%] shadow-2xl" style={faccia}>
                <div className="relative h-full w-full overflow-hidden rounded-md border border-black/60 bg-gradient-to-b from-zinc-900 to-black">
                  <div className="h-full w-full overflow-y-auto p-3" style={{ zoom: Math.max(0.8, L / BASE_LIBRETTO) }}>
                    {libretto}
                  </div>
                </div>
                {/* Le linguette che tengono il libretto. */}
                {['22%', '70%'].map((top) => (
                  <span key={top} aria-hidden="true" className="absolute left-[1.2%] h-[8%] w-[3.5%] rounded-r-md bg-blue-950/90 shadow" style={{ top }} />
                ))}
              </section>
              {/* Il coperchio: davanti la copertina sotto la plastica; dentro,
                  aperto, la vaschetta coi dischi. Si apre verso chi guarda, sul
                  cardine (a sinistra; in alto sul telefono in verticale). */}
              <div
                className="absolute inset-0 transition-transform duration-700 ease-in-out motion-reduce:transition-none"
                style={{ transformStyle: 'preserve-3d', transformOrigin: verticale ? 'center top' : 'left center', transform: `${ruota}(${aperta ? (verticale ? 180 : -180) : 0}deg)` }}
              >
                <button
                  type="button"
                  aria-label="Apri la custodia"
                  disabled={aperta || girata || siGira}
                  onClick={() => setAperta(true)}
                  className="absolute inset-0 flex flex-col overflow-hidden rounded-[10px] p-[2.2%] shadow-2xl outline-none ring-projector focus-visible:ring-4"
                  style={faccia}
                >
                  {/* La fascia in alto, come su ogni Blu-ray. */}
                  <span aria-hidden="true" className="flex h-[6%] shrink-0 items-center justify-center font-bold uppercase tracking-[0.35em] text-white/90" style={{ fontSize: Math.max(8, L * 0.035) }}>
                    Cineteca · HD
                  </span>
                  <span className="relative min-h-0 w-full flex-1 overflow-hidden rounded-[5px] bg-zinc-900">{copertina}</span>
                  {/* La plastica lucida sopra la copertina. */}
                  <span className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/15 to-transparent" />
                </button>
                {/* L'interno del coperchio: la vaschetta coi dischi già al loro
                    posto, solo disegnati. Quelli che si premono stanno in un
                    pannello piatto sopra di lei (sotto): su una faccia girata in
                    3D il browser sbagliava a capire cosa si clicca, e il clic
                    finiva sul coperchio invece che sul disco. Aperto fino in
                    fondo (180°) il coperchio è piatto, e i due combaciano. */}
                <div className="absolute inset-0 rounded-[10px] shadow-2xl" style={{ backfaceVisibility: 'hidden', transform: `${ruota}(180deg)` }}>
                  <VaschettaDischi L={L} posti={posti} inerte />
                </div>
              </div>
            </div>
          </div>
          {/* I dischi da premere (a sinistra, o in alto): lo stesso disegno,
              sopra quello del coperchio quando è arrivato giù; se ne va prima
              che si richiuda. */}
          <div
            className={`absolute left-0 top-0 transition-opacity duration-200 motion-reduce:transition-none ${aperta && !girata && riponi === 'no' ? 'opacity-100 delay-700' : 'pointer-events-none opacity-0'}`}
            style={{ width: L, height: A }}
          >
            <VaschettaDischi L={L} posti={posti} attiva={aperta} fuoco={{ chiave: c.disco.videoId, ref: disco }} />
          </div>
        </div>

        <p role="status" className={`max-w-md px-4 text-center text-sm text-zinc-300 drop-shadow transition-opacity duration-300 ${riponi === 'vola' ? 'opacity-0' : ''}`}>
          {parte
              ? 'Il disco va in sala…'
              : riponi !== 'no'
                ? 'La custodia torna sullo scaffale…'
              : siGira
                ? 'La custodia si richiude, e si gira…'
              : girata
                ? 'Sul retro: di cosa parla.'
                : !aperta
                ? 'Clicca la custodia per aprirla.'
                : cofanetto
                  ? scelto
                    ? 'Clicca di nuovo il disco per guardarlo, o scegline un altro.'
                    : c.parti
                      ? 'Un film in più parti: clicca un disco per sceglierlo, di nuovo per guardarlo.'
                      : 'Clicca un disco per sapere di cosa parla, di nuovo per guardarlo.'
                  : stagioni
                    ? scelto
                      ? 'Clicca di nuovo il disco per guardarla, o scegline un’altra.'
                      : 'Clicca il disco di una stagione per vederne gli episodi, di nuovo per guardarla.'
                    : 'Clicca il disco per guardarlo.'}
        </p>
        <div className={`flex flex-wrap justify-center gap-2 transition-opacity duration-300 ${riponi === 'vola' ? 'opacity-0' : ''}`}>
          {/* Aperta, la si può anche solo richiudere, come una custodia vera. */}
          {aperta && !girata && (
            <button type="button" onClick={() => setAperta(false)} disabled={parte !== null || riponi !== 'no'} className={pillola}>
              ▭ Chiudi la custodia
            </button>
          )}
          {/* Aperta, prima si richiude: il retro è dietro la copertina. */}
          <button
            type="button"
            aria-pressed={girata}
            disabled={parte !== null || siGira}
            onClick={() => {
              setTrailer(null)
              gira(!girata)
            }}
            className={pillola}
          >
            {girata ? '↺ Torna alla copertina' : '↻ Gira la custodia'}
          </button>
          {primoDiFila && (
            <button
              type="button"
              onClick={guardaDiFila}
              disabled={parte !== null || riponi !== 'no' || siGira}
              className={pillola}
              title={`Da «${primoDiFila.titolo}», poi gli altri uno dopo l’altro`}
            >
              ▶ Guarda di fila
            </button>
          )}
          <button type="button" onClick={rimetti} disabled={parte !== null} className={pillola}>
            Rimetti sullo scaffale
          </button>
          {scaffale && (
            <button type="button" onClick={scaffale.onVai} disabled={parte !== null} className={pillola} title="Portami davanti al suo scaffale">
              📍 Sullo scaffale: {scaffale.reparto}
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}
