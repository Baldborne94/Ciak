import { useEffect, useRef, useState } from 'react'
import { ASCOLTO, ATTESA_MS, ORIGINE_YOUTUBE, comando, indirizzoSottofondo, sottofondoConsentito, statoDaMessaggio } from '../lib/trailerSottofondo'

// Il trailer dietro la testata della scheda, come sulle piattaforme: dopo un
// paio di secondi di scena ferma parte da solo, muto, e a trailer finito
// torna la scena. Il riquadro di YouTube si mostra solo quando YouTube dice
// che il video suona davvero: un video tolto, o che non si lascia
// incorporare, lascerebbe un cartello d'errore dietro il titolo (e allora
// `onNonVa`: la sezione del trailer torna col suo riquadro). Pulsanti tondi
// nell'angolo: guardarlo, l'audio, e fermarlo (`acceso`, ricordato da chi lo
// monta: chi lo ferma non lo ritrova acceso alla scheda dopo).
//
// «Guardarlo» (`cinema`) è la stessa testata che diventa lo schermo: il
// video intero (non più ritagliato), pieno e con l'audio, da capo; il testo
// della testata lo nasconde chi la monta. Esc, «✕» o la fine del trailer
// tornano indietro. Sotto, la sezione «Trailer» non ripete il video.
//
// Va messo dentro un contenitore `relative`: lo strato del video lo riempie.
export default function TrailerSottofondo({
  chiave,
  titolo,
  acceso,
  onAcceso,
  cinema,
  onCinema,
  onNonVa,
}: {
  chiave: string | null
  titolo: string
  acceso: boolean
  onAcceso: (acceso: boolean) => void
  cinema: boolean
  onCinema: (cinema: boolean) => void
  onNonVa?: () => void
}) {
  const [montato, setMontato] = useState(false)
  const [suona, setSuona] = useState(false)
  const [muto, setMuto] = useState(true)
  const riquadro = useRef<HTMLIFrameElement>(null)
  const strato = useRef<HTMLDivElement>(null)
  // Entrando al cinema prima che il video suoni: da capo e con l'audio appena suona.
  const daAvviare = useRef(false)

  const consentito = sottofondoConsentito()
  const attivo = !!chiave && consentito && (acceso || cinema)
  const manda = (messaggio: string) => riquadro.current?.contentWindow?.postMessage(messaggio, ORIGINE_YOUTUBE)
  const daCapoConAudio = () => {
    manda(comando('seekTo', [0, true]))
    manda(comando('unMute'))
    manda(comando('playVideo'))
    setMuto(false)
  }

  // Prima la scena ferma; il riquadro di YouTube si monta dopo, a chi è rimasto.
  useEffect(() => {
    if (!attivo) {
      setMontato(false)
      setSuona(false)
      setMuto(true)
      return
    }
    if (montato) return
    const t = window.setTimeout(() => setMontato(true), cinema ? 0 : ATTESA_MS)
    return () => window.clearTimeout(t)
  }, [attivo, cinema, montato])

  // Al cinema: da capo e con l'audio (appena il video suona, se non suona
  // ancora). Uscendo, di nuovo muto, e il trailer continua dietro il testo.
  useEffect(() => {
    if (cinema) {
      if (suona) daCapoConAudio()
      else daAvviare.current = true
      return
    }
    daAvviare.current = false
    if (suona) {
      manda(comando('mute'))
      setMuto(true)
    }
    // Solo al cambio di cinema: `suona` arriva dopo e lo gestisce l'ascolto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cinema])

  // Ciò che YouTube dice del video: quando suona lo si mostra, a video finito
  // (o se non va) si torna alla scena.
  useEffect(() => {
    if (!montato) return
    const ascolta = (e: MessageEvent) => {
      if (e.origin !== ORIGINE_YOUTUBE || e.source !== riquadro.current?.contentWindow) return
      const stato = statoDaMessaggio(e.data)
      if (stato === 'suona') {
        setSuona(true)
        if (daAvviare.current) {
          daAvviare.current = false
          daCapoConAudio()
        }
      }
      if (stato === 'finito' || stato === 'errore') {
        setMontato(false)
        setSuona(false)
        onCinema(false)
        if (stato === 'errore') onNonVa?.()
      }
    }
    window.addEventListener('message', ascolta)
    return () => window.removeEventListener('message', ascolta)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [montato, onCinema, onNonVa])

  // Al cinema, Esc torna alla scheda.
  useEffect(() => {
    if (!cinema) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onCinema(false)
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [cinema, onCinema])

  // Fuori dallo schermo (si è scesi a leggere il cast) si mette in pausa.
  useEffect(() => {
    const el = strato.current
    if (!montato || !el || typeof IntersectionObserver === 'undefined') return
    const osserva = new IntersectionObserver(([voce]) => manda(comando(voce.isIntersecting ? 'playVideo' : 'pauseVideo')), { threshold: 0.25 })
    osserva.observe(el)
    return () => osserva.disconnect()
  }, [montato])

  if (!chiave || !consentito) return null
  const tondo =
    'flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/55 text-base text-zinc-100 backdrop-blur transition hover:bg-black/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-projector'
  const pulsanteAudio = suona && montato && (
    <button
      type="button"
      className={tondo}
      aria-label={muto ? `Attiva l’audio del trailer di ${titolo}` : `Togli l’audio del trailer di ${titolo}`}
      title={muto ? 'Attiva l’audio' : 'Togli l’audio'}
      onClick={() => {
        manda(comando(muto ? 'unMute' : 'mute'))
        setMuto(!muto)
      }}
    >
      {muto ? '🔇' : '🔊'}
    </button>
  )
  return (
    <>
      <div ref={strato} aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-hidden rounded-2xl transition-colors duration-700 [container-type:size] ${cinema ? 'z-10 bg-black' : ''}`}>
        {montato && (
          <iframe
            ref={riquadro}
            title=""
            tabIndex={-1}
            src={indirizzoSottofondo(chiave, window.location.origin)}
            allow="autoplay; encrypted-media"
            // YouTube risponde solo a chi si è messo in ascolto; il lettore
            // dentro il riquadro è pronto un attimo dopo il caricamento.
            onLoad={() => {
              manda(ASCOLTO)
              window.setTimeout(() => manda(ASCOLTO), 800)
            }}
            // Dietro il testo riempie la testata (come `object-cover`); al
            // cinema si vede intero (come `object-contain`), con le bande nere.
            className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 border-0 transition-opacity duration-700 ${
              cinema ? 'h-[min(100cqh,56.25cqw)] w-[min(100cqw,177.78cqh)]' : 'h-[max(100cqh,56.25cqw)] w-[max(100cqw,177.78cqh)]'
            } ${!suona ? 'opacity-0' : cinema ? 'opacity-100' : 'opacity-70'}`}
          />
        )}
      </div>
      <div className="absolute right-3 top-3 z-20 flex gap-2">
        {cinema ? (
          <>
            {pulsanteAudio}
            <button type="button" className={tondo} aria-label="Chiudi il trailer" title="Chiudi il trailer (Esc)" onClick={() => onCinema(false)}>
              ✕
            </button>
          </>
        ) : (
          <>
            <button type="button" className={tondo} aria-label={`Guarda il trailer di ${titolo}`} title="Guarda il trailer, con l’audio" onClick={() => onCinema(true)}>
              ⛶
            </button>
            {pulsanteAudio}
            <button
              type="button"
              className={tondo}
              aria-pressed={acceso}
              aria-label="Trailer in sottofondo"
              title={acceso ? 'Ferma il trailer in sottofondo (vale per tutte le schede)' : 'Fai partire il trailer in sottofondo'}
              onClick={() => onAcceso(!acceso)}
            >
              {acceso ? '⏸' : '▶'}
            </button>
          </>
        )}
      </div>
    </>
  )
}
