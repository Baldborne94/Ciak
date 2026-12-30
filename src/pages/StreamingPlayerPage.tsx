import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { ErrorState } from '../components/States'
import PannelloArchivio from '../components/PannelloArchivio'
import MenuSottotitoli from '../components/MenuSottotitoli'
import MenuAudio from '../components/MenuAudio'
import SottotitoliVideo from '../components/SottotitoliVideo'
import BarraLettore from '../components/BarraLettore'
import IndicatoreCaricamento from '../components/IndicatoreCaricamento'
import AvvisoRipresa from '../components/AvvisoRipresa'
import ComeArriva from '../components/ComeArriva'
import SigleSerie from '../components/SigleSerie'
import ComandiSigla from '../components/ComandiSigla'
import PulsantiEpisodi from '../components/PulsantiEpisodi'
import ToccoVideo from '../components/ToccoVideo'
import FileDaRiaprire from '../components/FileDaRiaprire'
import FileSulDisco from '../components/FileSulDisco'
import CopiaDaCasa from '../components/CopiaDaCasa'
import QualitaCasa from '../components/QualitaCasa'
import RigaSottotitoli from '../components/RigaSottotitoli'
import NoteLettore from '../components/NoteLettore'
import TornaAllaVideoteca from '../components/TornaAllaVideoteca'
import TastoNotte from '../components/TastoNotte'
import Ambilight from '../components/Ambilight'
import SincronizzaDaSolo from '../components/SincronizzaDaSolo'
import AiutoTastiera from '../components/AiutoTastiera'
import PuntatePrecedenti from '../components/PuntatePrecedenti'
import { DIMENSIONI_SOTTOTITOLI, testoSottotitoli } from '../lib/sceltaSottotitoli'
import { useComandiVisibili } from '../lib/useComandiVisibili'
import { SALTO_TASTIERA } from '../lib/comandiLettore'
import { idFileValido, titoloVideo } from '../lib/fileVideo'
import { ATTESA_AVVIO_MS, MESSAGGI, rilasciaVideo, senzaAudio, TENTATIVI_MAX, vigilanzaSalto, type Problema } from '../lib/lettore'
import { useSottotitoliCopia } from '../lib/useSottotitoliCopia'
import { registraErrore } from '../lib/errorLog'
import { logFailure } from '../lib/logFailure'
import { filmDaCercare, titoloNoto } from '../lib/sottotitoli'
import { PUNTI_VUOTI } from '../lib/sigle'
import { titoloDaMostrare } from '../lib/streaming'
import type { StatoLettore } from '../lib/maratona'
import { useViciniNelLettore } from '../lib/useViciniNelLettore'
import { useArchivioStreaming } from '../lib/useArchivioStreaming'
import { useSottotitoli } from '../lib/useSottotitoli'
import { useElementoVideo } from '../lib/useElementoVideo'
import { collegaAudio } from '../lib/sincroniaAudio'
import { nomiTracceAudio, siglaTracciaAudio } from '../lib/tracceAudio'
import { eJellyfin } from '../lib/jellyfin'
import { useInfoCasa } from '../lib/useLettoreCasa'
import { useSottotitoliServer } from '../lib/useSottotitoliServer'
import { useFlussoCasa } from '../lib/useFlussoCasa'
import { formatoLeggibile } from '../lib/filmLocali'
import { useFileDelDisco } from '../lib/useFileDelDisco'
import { useSchermoInteroLettore, useUscitaDalLettore } from '../lib/useSchermoInteroLettore'
import { useSigleLettore } from '../lib/useSigleLettore'
import { useSceltaSottotitoli } from '../lib/useSceltaSottotitoli'
import { useSceltaAudio } from '../lib/useSceltaAudio'
import { useSessioneMedia, useTastiera } from '../lib/useComandiEsterni'
import { useModalitaNotte } from '../lib/useModalitaNotte'
import { suTouch } from '../lib/dispositivo'
import { sorgenteAnteprime } from '../lib/anteprime'
import { useIndiceDialoghi } from '../lib/useIndiceDialoghi'
import { useAttesaSottotitoli, usePreparaProssimo } from '../lib/attesaSottotitoli'
import AttesaSottotitoli from '../components/AttesaSottotitoli'

// Il lettore di Ciak: un <video> che legge il file dal disco (la cartella
// collegata, un file scelto a mano o la copia salvata in Ciak) o dal server di
// casa, coi sottotitoli che Ciak trova da sé e le lingue dell'audio. Se il
// browser non legge il file, o l'audio resta muto (il Dolby E-AC3 degli MKV),
// lo si dice col rimedio: convertirlo con prepara-ciak.

// Un lettore per file: passando all'episodio dopo (stessa pagina, altro file)
// si riparte da zero, invece di trascinarsi posizione, errori e sottotitoli
// dell'episodio precedente.
export default function StreamingPlayerPage() {
  const { fileId = '' } = useParams()
  useUscitaDalLettore()
  // Anche dopo un ricaricamento la prova resta separata dalla visione normale.
  const prova = new URLSearchParams(useLocation().search).get('prova') === '1'
  return <LettoreStreaming key={fileId + (prova ? ':prova' : '')} prova={prova} />
}

function LettoreStreaming({ prova }: { prova: boolean }) {
  const { fileId = '' } = useParams()
  // `da`: il secondo da cui partire (una battuta trovata nei dialoghi).
  const stato = useLocation().state as (StatoLettore & { aperto?: number; da?: number }) | null
  const valido = idFileValido(fileId)
  // Un film del disco (vedi filmLocali): il file scelto, quello della
  // cartella collegata o la copia salvata in Ciak. Si rilegge quando lo si
  // sceglie di nuovo dalla pagina stessa (`stato.aperto` cambia).
  const disco = useFileDelDisco(fileId, valido, stato?.aperto)
  const { loc, aperto, locale } = disco
  // Un video del server di casa (Jellyfin): il file arriva dal server, così
  // com'è o convertito al volo; salvato in Ciak prima di aprirlo, dalla copia,
  // che si vede anche col PC spento. Il server si chiama solo senza copia.
  const suCasa = eJellyfin(fileId)
  const copiaDiCasa = suCasa && disco.scaricatoAllApertura === true
  const casa = suCasa && !copiaDiCasa
  const { info: infoCasa, errore: erroreCasa } = useInfoCasa(fileId, casa && valido && disco.scaricatoAllApertura === false)
  // Né dal disco né dal server di casa: un vecchio link a Google Drive.
  const daDrive = !suCasa && !loc
  const [errore, setErrore] = useState<string | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const schermo = useSchermoInteroLettore(videoRef)
  const { cinema } = schermo
  const posizione = useRef(0)
  // Telefono o tablet: lì un tocco sul video lo ferma e lo fa ripartire.
  const touch = useMemo(suTouch, [])
  const audioControllato = useRef(false)
  // Riprese automatiche dopo un errore di rete, e da che punto è partita l'ultima:
  // il conto si azzera quando il film torna a scorrere per un po'.
  const tentativi = useRef(0)
  const ripresoDa = useRef(0)
  // Da dove ripartire al prossimo caricamento (errore, ricollegamento). Non si
  // può leggere `posizione` in quel momento: `load()` azzera il tempo e manda
  // un timeupdate a 0 prima di loadedmetadata, e il film ripartiva da capo.
  const daRiprendere = useRef(stato?.da ?? 0)
  const vigilanza = useRef(vigilanzaSalto(() => segnala('salto')))
  // Lo stesso guardiano per l'avvio: se i metadati non arrivano, il film non
  // partirà — e il browser non lo dice.
  const vigilanzaAvvio = useRef(vigilanzaSalto(() => segnala('avvio'), ATTESA_AVVIO_MS))
  useEffect(() => () => (vigilanza.current.fine(), vigilanzaAvvio.current.fine()), [])
  // Il <video> di questo giro, preso ora: quando l'effetto si chiude il ref
  // è già vuoto. Si rilascia cambiando episodio.
  useEffect(() => {
    const v = videoRef.current
    return () => rilasciaVideo(v, logFailure('Rilascio del video precedente'))
  }, [])
  // Dal server di casa si aspetta di sapere quale flusso chiedere: prima non
  // c'è niente da far partire. Dal disco, lo stesso: senza il file né una
  // copia in Ciak non parte.
  const pronto = casa ? infoCasa !== null : disco.src !== null
  useEffect(() => {
    if (!pronto) return vigilanzaAvvio.current.fine()
    vigilanzaAvvio.current.inizio()
  }, [pronto])

  // Il legame con l'archivio: quale titolo è, dove ci si era fermati, e a fine
  // visione «visto» nel diario (o l'episodio spuntato) e il voto.
  const archivio = useArchivioStreaming(fileId, valido, prova)
  const { caricata: archivioCaricato, applicaRipresa } = archivio

  // I sottotitoli: dal server di casa quelli che conosce Jellyfin; dal disco
  // quelli accanto al video, o trovati online (vedi useSottotitoli). Senza il
  // file a portata (la copia salvata in Ciak) quelli salvati insieme a lui.
  // Una copia salvata senza sottotitoli li cerca come il file del disco.
  const subDisco = useSottotitoli(aperto ?? disco.copiaDaSottotitolare, archivioCaricato ? titoloNoto(archivio.voce) : undefined)
  const subCasa = useSottotitoliServer(fileId, infoCasa, archivioCaricato ? titoloNoto(archivio.voce) : undefined)
  const sub = casa ? subCasa : subDisco
  const usaSalvati = (loc || copiaDiCasa) && !aperto && !disco.copiaSenzaSottotitoli
  const tracceSalvate = useSottotitoliCopia(fileId, locale, usaSalvati, sub.tracce)
  const tracce = usaSalvati ? tracceSalvate : sub.tracce

  // L'episodio accanto, o in una maratona il film accanto della saga: dal
  // lettore, dalla tastiera (N, P) e dalla schermata di blocco del telefono.
  const { prossimo, precedente, filmDopo, vaiAlProssimo, vaiAlPrecedente } = useViciniNelLettore(fileId, archivio, prova ? undefined : stato?.coda)
  const sigle = useSigleLettore(videoRef, archivio.voce, !!prossimo, vaiAlProssimo, casa ? infoCasa?.capitoli : undefined)
  const { serie, inCoda, cartelloProssimo, finito, codaAutomatica } = sigle
  useEffect(() => {
    const v = videoRef.current
    if (archivioCaricato && v && v.readyState >= 1 && !stato?.da) applicaRipresa(v)
  }, [archivioCaricato, applicaRipresa, stato?.da])

  // Pausa, ripresa e salti: dal tocco, dalla tastiera, dalla schermata di blocco.
  const alternaRiproduzione = useCallback((): boolean => {
    const v = videoRef.current
    if (!v) return true
    if (v.paused || v.ended) {
      v.play().catch(logFailure('Ripresa del film'))
      return false
    }
    v.pause()
    return true
  }, [])
  const salta = useCallback((secondi: number) => {
    const v = videoRef.current
    if (!v) return
    const fine = Number.isFinite(v.duration) ? v.duration : Infinity
    v.currentTime = Math.min(fine, Math.max(0, v.currentTime + secondi))
  }, [])

  // Si parte coi sottotitoli già arrivati, e quelli dell'episodio dopo si preparano prima.
  const attesaSub = useAttesaSottotitoli(videoRef, fileId, usaSalvati ? 'pronti' : sub.stato)
  usePreparaProssimo(videoRef, archivio.prossimo?.drive_file_id)
  // La barra dei comandi di Ciak c'è a video fermo, al tocco e col mouse, e
  // sparisce dopo qualche secondo di visione; con un menu aperto resta.
  const riquadroVideo = useRef<HTMLDivElement>(null)
  const [menuSottotitoliAperto, setMenuSottotitoliAperto] = useState(false)
  const [menuAudioAperto, setMenuAudioAperto] = useState(false)
  const [percheAperto, setPercheAperto] = useState(false)
  const comandiVisibili = useComandiVisibili(riquadroVideo, videoRef, menuSottotitoliAperto || menuAudioAperto || percheAperto)

  // Dal server di casa un'altra lingua è un altro flusso, e il <video> si
  // rifà: riparte da dove si era.
  const ricordaPosizione = useCallback(() => {
    daRiprendere.current = posizione.current
  }, [])
  const cc = useSceltaSottotitoli(tracce, fileId, casa ? infoCasa?.pgs : undefined, ricordaPosizione)
  const audio = useSceltaAudio({
    fileId,
    casa,
    conVicini: disco.conVicini,
    infoCasa,
    voce: archivio.voce,
    archivioCaricato,
    primaDiCambiare: ricordaPosizione,
  })

  // Dal server di casa: il file diretto o convertito da Jellyfin (vedi
  // useFlussoCasa). Un file diretto che non parte passa da solo alla
  // conversione (vedi suErrore e segnala).
  // Un errore già spiegato non lo copre, dopo, il «PC acceso?» del guardiano dell'avvio.
  const erroreFlusso = (m: string) => (vigilanzaAvvio.current.fine(), setErrore(m))
  const flusso = useFlussoCasa({ videoRef, ripresa: daRiprendere, fileId, casa, info: infoCasa, sceltaAudio: audio.scelta, pgs: cc.pgs, onErrore: erroreFlusso, primaDiCambiare: ricordaPosizione })
  const hlsCasa = flusso.hls
  const direttoCasaRef = flusso.direttoRef
  const srcVideo = casa ? flusso.src : (disco.src ?? undefined)
  const [elementoAudio, setElementoAudio] = useState<HTMLAudioElement | null>(null)
  const videoCorrente = useElementoVideo(videoRef)
  useEffect(() => {
    if (!videoCorrente || !elementoAudio) return
    return collegaAudio(videoCorrente, elementoAudio, (e) => {
      // Un play() interrotto da una pausa subito dopo non è un guasto.
      if (!(e instanceof DOMException && e.name === 'AbortError')) logFailure('Lingua dell’audio')(e)
    })
  }, [videoCorrente, elementoAudio])
  // Il file diretto dal server di casa (altra origine) con la modalità notte
  // si chiede col CORS: un <video> nuovo, da dove si era. Se il server non lo
  // concede il file non parte, e si passa alla conversione (vedi segnala).
  const notte = useModalitaNotte(elementoAudio ?? videoCorrente, casa && flusso.diretto)
  const corsNotte = casa && flusso.diretto && notte.attiva
  const chiaveVideo = hlsCasa ?? (corsNotte ? 'diretto-notte' : 'diretto')
  const ricomincia = () => {
    if (videoRef.current) videoRef.current.currentTime = 0
  }

  const titolo =
    stato?.titolo ??
    locale?.titolo ??
    (archivio.voce ? titoloDaMostrare(archivio.voce) : null) ??
    (sub.info ? titoloVideo({ name: sub.info.name, cartella: sub.cartella, serie: sub.serie }) : 'Film')
  const nomeFile = stato?.file ?? locale?.file ?? aperto?.file.name ?? sub.info?.name
  useIndiceDialoghi(fileId, titolo, tracce)

  const suTasto = useTastiera()
  useSessioneMedia({
    videoRef,
    titolo,
    poster: archivio.voce?.poster_path ?? null,
    salta,
    prossimo: prossimo ? vaiAlProssimo : null,
    precedente: precedente ? vaiAlPrecedente : null,
  })

  const indietro = <TornaAllaVideoteca />

  if (!valido) {
    return (
      <div className="space-y-4">
        {indietro}
        <ErrorState title="Film non trovato" message="L'indirizzo di questo film non è valido." />
      </div>
    )
  }
  if (daDrive) {
    return (
      <div className="space-y-4">
        {indietro}
        <ErrorState
          title="Questo video era su Google Drive"
          message="Ciak non usa più Google Drive: i film si guardano dalla cartella del PC. Torna all’elenco e aprilo da lì."
        />
      </div>
    )
  }

  // Un avviso dentro la pagina non si vede in schermo intero: prima si esce.
  function segnala(p: Problema) {
    if (casa) {
      // Il file diretto che non parte (o parte muto) lo converte Jellyfin.
      if (direttoCasaRef.current && (p === 'avvio' || p === 'muto' || p === 'formato')) {
        daRiprendere.current = posizione.current
        flusso.forzaConversione()
        return
      }
      setErrore(
        p === 'salto'
          ? 'Il salto non è riuscito: il server di casa non ha mandato quel pezzo di film. Riprova.'
          : 'Il server di casa non riesce a mandare questo video: il PC è acceso, con Jellyfin aperto? Fuori casa serve Tailscale acceso anche qui.',
      )
      if (document.fullscreenElement) document.exitFullscreen().catch(logFailure('Uscita dallo schermo intero'))
      return
    }
    // Dal disco: il file è lì, e se non parte è il formato. Un film muto
    // però va avanti: lo si dice sotto il video, senza strappare chi guarda
    // dallo schermo intero (se ne accorge da sé, e uscendo trova il perché).
    setErrore(MESSAGGI[p])
    if (p !== 'muto' && document.fullscreenElement) document.exitFullscreen().catch(logFailure('Uscita dallo schermo intero'))
  }

  // Dove la sigla c'è di sicuro il pulsante resta, come su Netflix; nel resto
  // dei primi minuti compare con la barra: fisso per tutto quel tempo dava
  // fastidio, ma sparire del tutto lo faceva mancare proprio a sigla in corso.
  const saltaSiglaInVista = sigle.siglaSaltabile && (sigle.pulsante === 'fisso' || comandiVisibili)

  // La tastiera sul computer: le azioni di questo disegno (vedi useTastiera).
  suTasto.current = (azione) => {
    if (azione === 'pausa') alternaRiproduzione()
    else if (azione === 'indietro') salta(-SALTO_TASTIERA)
    else if (azione === 'avanti') salta(SALTO_TASTIERA)
    else if (azione === 'schermo') schermo.alterna()
    else if (azione === 'sigla' && sigle.siglaSaltabile) sigle.saltaSigla()
    else if (azione === 'prossimo' && prossimo) {
      // Come il pulsante: durante la sigla finale insegna dove comincia.
      if (inCoda) sigle.prossimoDallaSigla()
      else vaiAlProssimo()
    } else if (azione === 'precedente' && precedente) vaiAlPrecedente()
    else if (azione === 'audio') {
      // Con un'altra lingua il video tace già: il muto è quello dell'audio.
      const suono = elementoAudio ?? videoRef.current
      if (suono) suono.muted = !suono.muted
    } else cc.tasto(azione)
  }

  function suErrore(v: HTMLVideoElement) {
    if (casa) {
      const codice = v.error?.code
      void registraErrore('lettore: errore video dal server di casa', { codice, messaggio: v.error?.message, posizione: posizione.current, diretto: direttoCasaRef.current })
      // Rete: si riprova qualche volta dallo stesso punto.
      if (codice === MediaError.MEDIA_ERR_NETWORK && tentativi.current < TENTATIVI_MAX) {
        tentativi.current++
        ripresoDa.current = posizione.current
        daRiprendere.current = posizione.current
        v.load()
        return
      }
      return segnala(codice === MediaError.MEDIA_ERR_NETWORK ? 'rete' : 'formato')
    }
    const nome = aperto?.file.name ?? locale?.file ?? ''
    void registraErrore('lettore: errore video dal dispositivo', { codice: v.error?.code, messaggio: v.error?.message, nome })
    if (nome && !formatoLeggibile(nome)) {
      setErrore('Il browser non sa leggere questo formato (succede spesso con MKV e AVI). Convertilo in MP4 con prepara-ciak e riaprilo.')
      if (document.fullscreenElement) document.exitFullscreen().catch(logFailure('Uscita dallo schermo intero'))
      return
    }
    segnala('formato')
  }

  return (
    <div className="space-y-4">
      {indietro}
      <div>
        <h1 className="font-display text-3xl tracking-wide text-zinc-100">{titolo}</h1>
        {nomeFile && nomeFile !== titolo && <p className="mt-1 truncate text-xs text-zinc-500">{nomeFile}</p>}
      </div>

      <Ambilight videoRef={videoRef} spento={cinema} limita4k={casa}>
      <div
        ref={riquadroVideo}
        className={
          cinema
            ? // Senza !mt-0 il margine fra i blocchi della pagina (space-y-4) lo
              // spostava in basso di 16 px, e i comandi finivano fuori schermo.
              'fixed inset-0 z-[100] !mt-0 bg-black'
            : 'relative aspect-video w-full overflow-hidden rounded-xl bg-black shadow-reel'
        }
      >
        <video
          // Un flusso nuovo (lingua, conversione, CORS) è un elemento nuovo.
          key={chiaveVideo}
          crossOrigin={corsNotte ? 'anonymous' : undefined}
          ref={videoRef}
          src={srcVideo}
          // Senza i comandi del browser: ci sono quelli di Ciak (BarraLettore),
          // con lo schermo intero della pagina, che passa indenne
          // all'episodio dopo, e il CC coi sottotitoli disegnati da Ciak.
          // Niente <track>: i sottotitoli li disegna Ciak (SottotitoliVideo),
          // così il browser non mostra il suo CC in basso, scomodo sul
          // telefono. Si scelgono dal menu «CC» in alto a destra.
          autoPlay
          playsInline
          aria-label={titolo}
          className="h-full w-full"
          onError={(e) => suErrore(e.currentTarget)}
          onLoadedMetadata={(e) => {
            vigilanzaAvvio.current.fine()
            // Dopo un'interruzione o un ricollegamento si riparte da dove si era.
            const v = e.currentTarget
            if (daRiprendere.current > 0) {
              v.currentTime = daRiprendere.current
              daRiprendere.current = 0
              v.play().catch(logFailure('Ripresa del film'))
            } else {
              // Prima apertura: dal punto in cui ci si era fermati l'ultima volta.
              archivio.applicaRipresa(v)
            }
          }}
          onPause={() => archivio.suPausa()}
          onEnded={() => sigle.setFinito(true)}
          onPlay={(e) => (sigle.setFinito(false), attesaSub.suPlay(e.currentTarget))}
          // Un salto fallito riprende dal punto scelto, non da quello di prima;
          // uno che non finisce mai viene segnalato.
          onSeeking={(e) => {
            posizione.current = e.currentTarget.currentTime
            vigilanza.current.inizio()
          }}
          onSeeked={(e) => {
            vigilanza.current.fine()
            sigle.suSalto(e.currentTarget.currentTime)
          }}
          onPlaying={() => vigilanza.current.fine()}
          onTimeUpdate={(e) => {
            const v = e.currentTarget
            posizione.current = v.currentTime
            archivio.suTempo(v)
            sigle.suTempo(v)
            if (tentativi.current > 0 && v.currentTime > ripresoDa.current + 30) tentativi.current = 0
            if (!audioControllato.current && v.currentTime >= 3) {
              audioControllato.current = true
              if (senzaAudio(v)) segnala('muto')
            }
          }}
        />
        <SottotitoliVideo
          videoRef={videoRef}
          contenitore={riquadroVideo}
          vtt={cc.scelto < 0 ? null : (tracce[cc.scelto]?.vtt ?? null)}
          chiaveVideo={chiaveVideo}
          scala={DIMENSIONI_SOTTOTITOLI[cc.dimensione].scala}
          sollevate={comandiVisibili}
          spostamento={cc.spostamento}
        />
        {audio.srcAudio && (
          // Una lingua nuova è un elemento nuovo: riparte allineato al video.
          <audio key={audio.srcAudio} ref={setElementoAudio} src={audio.srcAudio} preload="auto" data-testid="audio-lingua" />
        )}
        <IndicatoreCaricamento videoRef={videoRef} />
        {loc && locale !== undefined && disco.cercatoInCartella && !disco.src && (
          <FileDaRiaprire cartellaDaRiaprire={disco.cartellaDaRiaprire} nomeFile={nomeFile} onRiaperta={disco.riapri} />
        )}
        {/* Anche col mouse: senza i comandi del browser il clic sul video
           ferma e riprende, come in ogni lettore. */}
        <ToccoVideo
          onAlterna={() => {
            schermo.concediDalTocco()
            return alternaRiproduzione()
          }}
          onSalta={salta} videoRef={videoRef}
        />
        {/* In alto a sinistra: come arriva il video (coi comandi), e sotto da dove si riprende. */}
        <div className="pointer-events-none absolute left-2 top-2 flex flex-col items-start gap-2">
          <ComeArriva arrivo={flusso.arrivo} visibile={comandiVisibili} onAperto={setPercheAperto} />
          {prova && (
            <span role="status" className="rounded-md bg-black/80 px-3 py-1 text-sm text-projector">
              Diagnostica · Progressi e diario disattivati
            </span>
          )}
          <AvvisoRipresa da={archivio.ripresoDa} onRicomincia={ricomincia} />
        </div>
        <BarraLettore
          videoRef={videoRef}
          visibile={comandiVisibili}
          cinema={cinema}
          onSchermoIntero={schermo.alterna}
          suono={elementoAudio}
          anteprime={sorgenteAnteprime(casa, infoCasa?.anteprime, srcVideo)}
          capitoli={casa ? infoCasa?.capitoli : undefined}
        >
          <PulsantiEpisodi
            precedente={precedente}
            prossimo={prossimo}
            onPrecedente={vaiAlPrecedente}
            onProssimo={inCoda ? sigle.prossimoDallaSigla : vaiAlProssimo}
          />
          {audio.tracce.length > 1 && (
            <MenuAudio
              nomi={nomiTracceAudio(audio.tracce)}
              scelto={audio.scelta}
              sigla={siglaTracciaAudio(audio.traccia)}
              onScegli={audio.scegli}
              onAperto={setMenuAudioAperto}
            />
          )}
          <TastoNotte {...notte} alterna={() => (ricordaPosizione(), notte.alterna())} />
          {cc.nomi.length > 0 && (
            <MenuSottotitoli
              nomi={cc.nomi}
              scelto={cc.scelto}
              sigla={cc.sigla}
              onScegli={cc.scegli}
              onAperto={setMenuSottotitoliAperto}
              dimensione={cc.dimensione}
              onDimensione={cc.pgs === null ? cc.cambiaDimensione : undefined}
            />
          )}
        </BarraLettore>
        {attesaSub.fermo && <AttesaSottotitoli onGuarda={attesaSub.guardaSubito} />}
        <ComandiSigla
          saltaInVista={saltaSiglaInVista}
          onSalta={() => sigle.saltaSigla()}
          rivedi={sigle.rivedi !== null}
          onRivedi={sigle.rivediSigla}
          // Non per tutti i titoli di coda, se li si guarda (vedi cartelloProssimo).
          prossimo={cartelloProssimo || finito || codaAutomatica ? archivio.prossimo : null}
          filmDopo={finito ? filmDopo : null}
          finito={finito || codaAutomatica}
          onProssimo={sigle.prossimoDallaSigla}
        />
      </div>
      </Ambilight>

      {!touch && <AiutoTastiera sottotitoli={cc.nomi.length > 0} serie={!!serie} />}

      {!prova && <PuntatePrecedenti voce={archivio.voce} />}

      {serie && sigle.durataSigla !== null && (
        <SigleSerie
          punti={sigle.punti}
          onReimpara={() => sigle.imparaPunti(PUNTI_VUOTI)}
          onFineQui={sigle.fineSiglaQui}
          scelte={sigle.scelte}
          onScelte={sigle.cambiaScelte}
          conEsatteInizio={sigle.conEsatteInizio}
          conEsatteFine={sigle.conEsatteFine}
          esatte={sigle.testoEsatte}
        />
      )}

      {(errore ?? erroreCasa) && (
        <p role="alert" className="rounded-xl border border-projector/40 bg-projector/10 p-4 text-sm text-zinc-200">
          {errore ?? erroreCasa}
        </p>
      )}

      {!prova && archivio.caricata && (
        <PannelloArchivio
          voce={archivio.voce}
          nome={filmDaCercare(nomeFile ?? titolo, sub.cartella, sub.serie)}
          ripresoDa={archivio.ripresoDa}
          visto={archivio.visto}
          votoSalvato={archivio.votoSalvato}
          errore={archivio.erroreArchivio}
          prossimo={archivio.prossimo}
          precedente={archivio.precedente}
          onRicomincia={ricomincia}
          onVota={(voto) => void archivio.vota(voto)}
          onCambia={archivio.cambiaAbbinamento}
        />
      )}

      {loc && (
        <FileSulDisco
          fileId={fileId}
          titolo={titolo}
          aperto={aperto}
          locale={locale}
          onLocale={disco.setLocale}
          sottotitoli={sub.tracce}
          onErrore={setErrore}
        />
      )}
      <QualitaCasa videoRef={videoRef} prova={prova} info={infoCasa} flusso={flusso} attivo={casa} ridotta={flusso.ridotta} onCambia={(r) => (r ? flusso.riduciQualita() : flusso.qualitaPiena())} />
      {suCasa && (
        <CopiaDaCasa
          fileId={fileId}
          titolo={titolo}
          info={infoCasa}
          audio={{ indice: infoCasa?.audio[audio.scelta]?.indice ?? null, nome: nomiTracceAudio(audio.tracce)[audio.scelta] ?? null }}
          sottotitoli={sub.tracce}
          locale={locale}
          onLocale={disco.setLocale}
        />
      )}

      <RigaSottotitoli
        testo={cc.pgs !== null ? 'Jellyfin incorpora i PGS nel video. Dimensione e tempi sono fissi.'
          : cc.chiaviPgs.length && !tracce.length ? 'PGS disponibili. Selezionandoli avvii la conversione video.'
          : testoSottotitoli({
          salvati: usaSalvati,
          etichette: tracce.map((t) => t.etichetta),
          stato: sub.stato,
          messaggio: sub.messaggio,
        })}
        nomi={cc.nomi}
        chiavi={[...tracce.map((t) => t.url), ...cc.chiaviPgs]}
        scelto={cc.scelto}
        onScegli={cc.scegli}
        altri={!usaSalvati && sub.stato === 'pronti' ? sub.tracce.filter((t) => sub.altri[t.chiave]) : []}
        onProvaAltro={sub.provaAltro}
        sincronia={
          cc.scelto < 0 || cc.pgs !== null
            ? null
            : { spostamento: cc.spostamento, onSposta: cc.sposta, onImposta: cc.scrivi, auto: <SincronizzaDaSolo videoRef={videoRef} suono={elementoAudio} vtt={tracce[cc.scelto]?.vtt ?? null} onImposta={cc.imposta} /> }
        }
      />

      <NoteLettore casa={casa} diretto={flusso.diretto} />
    </div>
  )
}
