import { useEffect, useRef, useState } from 'react'
import { usePersistedState } from '../lib/usePersistedState'
import { ASCOLTO, ATTESA_MS, CHIAVE_TRAILER_SOTTOFONDO, ORIGINE_YOUTUBE, comando, indirizzoSottofondo, puoPartire, statoDaMessaggio } from '../lib/trailerSottofondo'

// Il trailer dietro la testata della scheda, come sulle piattaforme: dopo un
// paio di secondi di scena ferma parte da solo, muto, e a trailer finito
// torna la scena. Il riquadro di YouTube si mostra solo quando YouTube dice
// che il video suona davvero: un video tolto, o che non si lascia
// incorporare, lascerebbe un cartello d'errore dietro il titolo. Due pulsanti
// tondi nell'angolo: l'audio, e fermarlo (ricordato: chi lo ferma non lo
// ritrova acceso alla scheda dopo).
//
// Va messo dentro un contenitore `relative`: lo strato del video lo riempie.
export default function TrailerSottofondo({ chiave, titolo }: { chiave: string | null; titolo: string }) {
  const [acceso, setAcceso] = usePersistedState<boolean>(CHIAVE_TRAILER_SOTTOFONDO, true)
  const [montato, setMontato] = useState(false)
  const [suona, setSuona] = useState(false)
  const [muto, setMuto] = useState(true)
  const riquadro = useRef<HTMLIFrameElement>(null)
  const strato = useRef<HTMLDivElement>(null)

  const consentito =
    typeof window !== 'undefined' &&
    puoPartire({
      menoAnimazioni: !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
      online: navigator.onLine !== false,
      risparmioDati: !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData,
      larghezza: window.innerWidth,
    })
  const attivo = !!chiave && acceso && consentito

  const manda = (messaggio: string) => riquadro.current?.contentWindow?.postMessage(messaggio, ORIGINE_YOUTUBE)

  // Prima la scena ferma; il riquadro di YouTube si monta dopo, a chi è rimasto.
  useEffect(() => {
    setMontato(false)
    setSuona(false)
    setMuto(true)
    if (!attivo) return
    const t = window.setTimeout(() => setMontato(true), ATTESA_MS)
    return () => window.clearTimeout(t)
  }, [attivo, chiave])

  // Ciò che YouTube dice del video: quando suona lo si mostra, a video finito
  // (o se non va) si torna alla scena.
  useEffect(() => {
    if (!montato) return
    const ascolta = (e: MessageEvent) => {
      if (e.origin !== ORIGINE_YOUTUBE || e.source !== riquadro.current?.contentWindow) return
      const stato = statoDaMessaggio(e.data)
      if (stato === 'suona') setSuona(true)
      if (stato === 'finito' || stato === 'errore') setMontato(false)
    }
    window.addEventListener('message', ascolta)
    return () => window.removeEventListener('message', ascolta)
  }, [montato])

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
  return (
    <>
      <div ref={strato} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl [container-type:size]">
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
            // Come `object-cover`: il video riempie la testata qualunque forma abbia.
            className={`absolute left-1/2 top-1/2 h-[max(100cqh,56.25cqw)] w-[max(100cqw,177.78cqh)] -translate-x-1/2 -translate-y-1/2 border-0 transition-opacity duration-1000 ${suona ? 'opacity-70' : 'opacity-0'}`}
          />
        )}
      </div>
      <div className="absolute right-3 top-3 z-10 flex gap-2">
        {suona && montato && (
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
        )}
        <button
          type="button"
          className={tondo}
          aria-pressed={acceso}
          aria-label="Trailer in sottofondo"
          title={acceso ? 'Ferma il trailer in sottofondo (vale per tutte le schede)' : 'Fai partire il trailer in sottofondo'}
          onClick={() => setAcceso(!acceso)}
        >
          {acceso ? '⏸' : '▶'}
        </button>
      </div>
    </>
  )
}
