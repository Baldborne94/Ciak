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
import { posterUrl } from '../lib/tmdb'
import { etichettaDisco, nomeStagione, type Custodia, type Disco } from '../lib/negozio'

// La custodia presa dallo scaffale, come un Blu-ray: arriva in mano, la si
// apre, e dentro a sinistra c'è la vaschetta coi dischi (cliccando il disco
// parte il film), a destra il libretto con le informazioni. La si può anche
// girare: sul retro, di cosa parla (vedi RetroCustodia). Un cofanetto ha un
// disco per film: il primo clic su un disco lo sceglie (accanto, e sul retro,
// di cosa parla e il trailer), il secondo lo fa partire. Il disco gira un attimo prima di partire, come nel lettore;
// chi ha chiesto meno animazioni parte subito.

// La custodia di un Blu-ray: 135 × 171 mm. Larga quanto ci sta, due facce
// affiancate da aperta, fino a LARGHEZZA.
const LARGHEZZA = 230
const PROPORZIONE = 171 / 135
function larghezzaCustodia(): number {
  const schermo = typeof window !== 'undefined' ? window.innerWidth : 1024
  return Math.max(140, Math.min(LARGHEZZA, Math.floor((schermo - 64) / 2)))
}
const ATTESA_DISCO = 650
// Lo spessore della custodia: il retro sta dietro la copertina di tanto.
const SPESSORE = 12
// Girata la si avvicina: il retro è scritto piccolo, come quello vero.
const DA_VICINO = 1.35
// Rimessa sullo scaffale: prima si richiude (il coperchio, o la si rigira
// sul davanti), poi vola via come era arrivata (.custodia-riposta).
const RICHIUDI = 450
const VOLA_VIA = 500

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
}) {
  const [L] = useState(larghezzaCustodia)
  const A = Math.round(L * PROPORZIONE)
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
  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current)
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
  const copertina = <CopertinaCustodia custodia={c} misura="w342" grande />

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
    setAperta(false)
    setGirata(false)
    setTrailer(null)
    setRiponi('chiude')
    const vola = daRichiudere ? RICHIUDI : 0
    timerRiponi.current = [window.setTimeout(() => setRiponi('vola'), vola), window.setTimeout(onChiudi, vola + VOLA_VIA)]
  }

  function avvia(d: Disco) {
    if (parte || riponi !== 'no') return
    setParte(d.videoId)
    if (menoMovimento()) onGuarda(d)
    else timer.current = window.setTimeout(() => onGuarda(d), ATTESA_DISCO)
  }

  const statoDi = (d: Disco) => (d.stato === 'visto' ? '✓ Visto' : d.stato === 'riprendi' ? 'Lasciato a metà' : null)
  // Con più stagioni lo dice l'elenco, accanto alla stagione.
  const stato = cofanetto || stagioni ? null : statoDi(c.disco)
  const anni = c.dischi.map((d) => d.anno?.slice(0, 4)).filter((a): a is string => !!a)
  const periodo = cofanetto && anni.length > 1 && anni[0] !== anni[anni.length - 1] ? `${anni[0]}–${anni[anni.length - 1]}` : c.anno?.slice(0, 4)
  // I dischi più piccoli quando sono tanti: nella vaschetta ne stanno due per fila.
  const misura = c.dischi.length + vuoti.length === 1 ? Math.round(L * 0.75) : Math.round(L * 0.36)

  // Il libretto, a destra a custodia aperta: cosa c'è dentro, chi l'ha fatto,
  // a che punto si è. In un cofanetto, il disco scelto.
  const libretto = (
    <div className="space-y-2 text-xs leading-snug">
      <div>
        <p className="font-display text-lg leading-tight text-zinc-100">{c.titolo}</p>
        <p className="text-zinc-400">
          {[stagioni ? `Serie · ${c.dischi.length} stagioni` : c.tipo === 'serie' ? 'Serie' : cofanetto ? `Cofanetto · ${c.dischi.length} film` : 'Film', periodo, ...generi].filter(Boolean).join(' · ')}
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
          onTrailer={setTrailer}
          onTutti={() => scegli(null)}
        />
      )}
      {cofanetto && !scelto && (
        <ol aria-label="Dischi del cofanetto" className="space-y-0.5 text-zinc-300">
          {c.dischi.map((d) => (
            <li key={d.videoId}>
              <button type="button" onClick={() => scegli(d)} className="text-left hover:text-projector" title="Di cosa parla, e il trailer">
                {d.titolo}
                {d.anno && <span className="text-zinc-500"> · {d.anno.slice(0, 4)}</span>}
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

  return (
    <Modal title={c.titolo} onClose={rimetti} largo>
      <div className="flex flex-col items-center gap-4">
        {/* Girata, la custodia cresce verso il basso e lo spazio con lei: crescendo
            dal centro usciva dalla finestra e copriva il titolo. */}
        <div className="relative shrink-0 transition-[height] duration-700 ease-in-out motion-reduce:transition-none" style={{ width: 2 * L, height: (girata ? A * DA_VICINO : A) + 16, perspective: 1400 }}>
          {/* Arriva in mano dallo scaffale, e ci torna (vedi .custodia-presa e
              .custodia-riposta in index.css). */}
          <div className={riponi === 'vola' ? 'custodia-riposta' : 'custodia-presa'}>
            <div
              className="relative transition-transform duration-700 ease-in-out motion-reduce:transition-none"
              style={{
                width: L,
                height: A,
                transformStyle: 'preserve-3d',
                transformOrigin: '50% 0',
                transform: `translateX(${aperta ? L : L / 2}px) rotateY(${girata ? 180 : 0}deg) scale(${girata ? DA_VICINO : 1})`,
              }}
            >
              {/* Il dorso, sul cardine, girato verso fuori: col titolo, come sullo scaffale di casa. */}
              <div
                aria-hidden="true"
                className="absolute inset-y-0 left-0 flex items-center justify-center overflow-hidden bg-sky-800 text-[9px] font-bold uppercase tracking-widest text-white"
                style={{ width: SPESSORE, transformOrigin: 'left center', transform: `translateZ(-${SPESSORE}px) rotateY(-90deg)`, writingMode: 'vertical-rl' }}
              >
                <span className="truncate">{c.titolo}</span>
              </div>
              {/* Il retro: dietro il libretto, girato verso il fondo. Di cosa parla. */}
              <section
                aria-label="Retro della custodia"
                aria-hidden={!girata}
                className="absolute inset-0"
                style={{ transform: `translateZ(-${SPESSORE}px) rotateY(180deg)`, backfaceVisibility: 'hidden' }}
              >
                {retroVisto &&
                  (scelto && cofanetto ? (
                    <RetroCustodia
                      custodia={{ ...c, tipo: 'film', titolo: scelto.titolo, anno: scelto.anno, registi: scelto.registi ?? [], attori: scelto.attori ?? [], dischi: [scelto], disco: scelto }}
                      generi={[]}
                      retro={retroDisco}
                      onTrailer={setTrailer}
                      onIndietro={() => scegli(null)}
                    />
                  ) : (
                    <RetroCustodia custodia={c} generi={generi} retro={retro} onTrailer={setTrailer} onScegli={cofanetto ? scegli : undefined} />
                  ))}
              </section>
              {/* Dentro, a destra: il libretto con le informazioni, come quello
                  infilato nella custodia di un Blu-ray. */}
              <section
                aria-label="Libretto della custodia"
                style={{ backfaceVisibility: 'hidden' }}
                className="absolute inset-0 overflow-y-auto rounded-r-md border border-zinc-700 bg-gradient-to-b from-zinc-900 to-black p-3 shadow-2xl"
              >
                {libretto}
              </section>
              {/* Il coperchio: davanti la copertina; dentro, aperto a sinistra, la
                  vaschetta coi dischi. Si apre verso chi guarda, sul cardine a sinistra. */}
              <div
                className="absolute inset-0 transition-transform duration-700 ease-in-out motion-reduce:transition-none"
                style={{ transformStyle: 'preserve-3d', transformOrigin: 'left center', transform: `rotateY(${aperta ? -178 : 0}deg)` }}
              >
                <button
                  type="button"
                  aria-label="Apri la custodia"
                  disabled={aperta || girata}
                  onClick={() => setAperta(true)}
                  className="absolute inset-0 overflow-hidden rounded-r-md border-l-[10px] border-zinc-900 bg-zinc-900 shadow-2xl outline-none ring-projector focus-visible:ring-4"
                  style={{ backfaceVisibility: 'hidden' }}
                >
                  {copertina}
                  {/* La plastica lucida sopra la copertina. */}
                  <span className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/10 to-transparent" />
                </button>
                {/* L'interno del coperchio: la vaschetta vuota. I dischi veri stanno
                    in un pannello piatto sopra di lei (sotto): su una faccia girata
                    in 3D il browser sbagliava a capire cosa si clicca, e il clic
                    finiva sul coperchio invece che sul disco. */}
                <div
                  aria-hidden="true"
                  style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
                  className="absolute inset-0 rounded-l-md border border-zinc-700 bg-gradient-to-br from-zinc-800 via-zinc-900 to-black shadow-2xl"
                />
              </div>
            </div>
          </div>
          {/* La vaschetta coi dischi, a sinistra a custodia aperta: compare quando il
              coperchio arriva giù, e se ne va prima che si richiuda. */}
          <div
            className={`absolute left-0 top-0 transition-opacity duration-300 motion-reduce:transition-none ${aperta && !girata && riponi === 'no' ? 'opacity-100 delay-500' : 'pointer-events-none opacity-0'}`}
            style={{ width: L, height: A }}
          >
            <div
              className={`flex h-full w-full rounded-l-md ${
                c.dischi.length + vuoti.length === 1 ? 'items-center justify-center' : 'flex-wrap content-start justify-center gap-2 overflow-y-auto p-2'
              }`}
            >
              {c.dischi.map((d) => (
                    <button
                      key={d.videoId}
                      ref={d.videoId === c.disco.videoId ? disco : undefined}
                      type="button"
                      aria-label={piuDischi && scelto?.videoId !== d.videoId ? `Scegli il disco «${cofanetto ? d.titolo : nomeStagione(d.stagione)}»` : etichettaDisco(d)}
                      title={cofanetto ? d.titolo : stagioni ? nomeStagione(d.stagione) : 'Metti il disco nel lettore'}
                      data-da-vedere={stagioni && d.videoId === c.disco.videoId ? '' : undefined}
                      disabled={!aperta}
                      onClick={() => (piuDischi && scelto?.videoId !== d.videoId ? scegli(d) : avvia(d))}
                      className={`relative shrink-0 rounded-full outline-none ring-projector ring-offset-2 ring-offset-black transition duration-500 focus-visible:ring-4 motion-reduce:transition-none ${
                        parte === d.videoId ? 'z-10 -translate-y-6 scale-110' : scelto?.videoId === d.videoId ? '-translate-y-1 scale-105' : 'hover:scale-105'
                      } ${scelto?.videoId === d.videoId ? 'ring-4' : stagioni && d.videoId === c.disco.videoId ? 'ring-2' : ''}`}
                      style={{
                        width: misura,
                        height: misura,
                        boxShadow: '0 6px 18px rgba(0,0,0,0.7)',
                        order: ordine.get(d.videoId),
                      }}
                    >
                      {/* Il disco vero e proprio, che gira: in un involucro suo,
                          perché la rotazione (una `transform`) sul pulsante si
                          mangiava il sollevamento, e il disco girava fermo e poi
                          spariva di colpo. */}
                      <span
                        className={`absolute inset-0 rounded-full ${parte === d.videoId ? 'animate-spin' : ''}`}
                        style={{ background: `conic-gradient(from 30deg, #d4d4d8, #a5b4fc, #f9a8d4, #fde68a, #a7f3d0, #d4d4d8)`, animationDuration: '0.6s' }}
                      >
                        {/* La serigrafia del disco: la locandina, col buco in mezzo. */}
                        <span className="absolute inset-[6%] overflow-hidden rounded-full opacity-90">
                          {cofanetto ? <Immagine url={posterUrl(d.poster, 'w185')} titolo={d.titolo} /> : copertina}
                        </span>
                        <span className="absolute inset-[6%] rounded-full bg-[radial-gradient(circle,transparent_30%,rgba(0,0,0,0.25)_31%,transparent_60%)]" />
                        <span className="absolute left-1/2 top-1/2 h-1/4 w-1/4 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-zinc-300/80 bg-zinc-900" />
                      </span>
                      {d.episodio && <span className="absolute inset-x-0 bottom-5 text-center text-xs font-bold text-white drop-shadow-[0_1px_2px_black]">{d.episodio}</span>}
                      {(cofanetto || stagioni) && d.stato === 'visto' && <span className="absolute bottom-0 right-0 rounded-full bg-black/80 px-1 text-xs text-emerald-300">✓</span>}
                      {/* Il disco scelto: il prossimo clic lo guarda. */}
                      {scelto?.videoId === d.videoId && <span className="absolute left-0 top-0 rounded-full bg-projector px-1 text-xs font-bold text-black">▶</span>}
                      {stagioni && !scelto && d.videoId === c.disco.videoId && <span className="absolute left-0 top-0 rounded-full bg-projector px-1 text-xs font-bold text-black">▶</span>}
                    </button>
                  ))}
                  {/* Il posto vuoto del film che manca: si vede, ma non c'è niente da far partire. */}
                  {vuoti.map((f) => (
                    <span
                      key={f.id}
                      role="img"
                      aria-label={`Manca: ${f.title}`}
                      title={`${f.title}: nella videoteca non c’è`}
                      className="flex shrink-0 items-center justify-center rounded-full border-2 border-dashed border-zinc-600 p-2 text-center text-[9px] leading-tight text-zinc-500"
                      style={{ width: misura, height: misura, order: ordine.get(`manca-${f.id}`) }}
                    >
                      {f.title}
                    </span>
                  ))}
            </div>
          </div>
        </div>

        <div className="w-full space-y-2 text-sm">
          {onSottogenere && <SottogenereCustodia custodia={c} onSalva={onSottogenere} />}
          {trailer && (
            <div className="space-y-1">
              <div className="aspect-video w-full overflow-hidden rounded-lg border border-theatre-800 bg-black">
                <iframe src={`https://www.youtube.com/embed/${trailer}?autoplay=1`} title={`Trailer di ${scelto?.titolo ?? c.titolo}`} className="h-full w-full" allow="autoplay; encrypted-media; fullscreen" allowFullScreen />
              </div>
              <button type="button" onClick={() => setTrailer(null)} className="text-xs text-zinc-400 hover:text-projector">
                ✕ Chiudi il trailer
              </button>
            </div>
          )}
          <p role="status" className="text-center text-zinc-500">
            {parte
              ? 'Il disco va in sala…'
              : riponi !== 'no'
                ? 'La custodia torna sullo scaffale…'
              : girata
                ? 'Sul retro: di cosa parla.'
                : !aperta
                ? 'Clicca la custodia per aprirla.'
                : cofanetto
                  ? scelto
                    ? 'Clicca di nuovo il disco per guardarlo, o scegline un altro.'
                    : 'Clicca un disco per sapere di cosa parla, di nuovo per guardarlo.'
                  : stagioni
                    ? scelto
                      ? 'Clicca di nuovo il disco per guardarla, o scegline un’altra.'
                      : 'Clicca il disco di una stagione per vederne gli episodi, di nuovo per guardarla.'
                    : 'Clicca il disco per guardarlo.'}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {/* Aperta, prima si richiude: il retro è dietro la copertina. */}
            <button
              type="button"
              aria-pressed={girata}
              disabled={parte !== null}
              onClick={() => {
                setAperta(false)
                setRetroVisto(true)
                setGirata((g) => !g)
              }}
              className="btn-ghost"
            >
              {girata ? '↺ Torna alla copertina' : '↻ Gira la custodia'}
            </button>
            <button type="button" onClick={rimetti} disabled={parte !== null} className="btn-ghost">
              Rimetti sullo scaffale
            </button>
          </div>
        </div>
      </div>
    </Modal>
  )
}

// Una locandina, o il titolo scritto dove manca.
function Immagine({ url, titolo, grande = false }: { url: string | null; titolo: string; grande?: boolean }) {
  return url ? (
    <img src={url} alt="" draggable={false} className="h-full w-full object-cover" />
  ) : (
    <span
      className={`flex h-full w-full items-center justify-center bg-gradient-to-b from-theatre-700 to-curtain-dark p-2 text-center font-display text-zinc-100 ${grande ? 'text-2xl' : 'text-[10px] leading-tight'}`}
    >
      {titolo}
    </span>
  )
}
