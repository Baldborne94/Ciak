import { logFailure } from './logFailure'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { fermaConversione, flussoDiretto, flussoHls, flussoHlsRidotto, riproducibileDirettamente, tracciaPredefinita, type InfoJellyfin } from './jellyfin'
import { useHls } from './useLettoreCasa'
import { copiabile, decodificaBrowser, SOLO_H264 } from './codecBrowser'
import { leggiConversione4k } from './conversione4k'
import { comeArriva } from './comeArriva'

// Il flusso del server di casa: il file così com'è quando il browser lo legge
// e si sente la prima lingua; altrimenti convertito da Jellyfin (HLS), con la
// lingua scelta. Un file diretto che non parte passa alla conversione con
// `forzaConversione` (vedi `segnala` nel lettore); con la rete che non tiene
// il passo, a quella ridotta con `riduciQualita` (vedi useConnessioneLenta).
// `arrivo` dice al lettore cosa ne è uscito (vedi comeArriva.ts).
export function useFlussoCasa(p: {
  videoRef: RefObject<HTMLVideoElement>
  ripresa?: RefObject<number>
  fileId: string
  casa: boolean
  info: InfoJellyfin | null
  sceltaAudio: number
  pgs?: number | null
  onErrore: (messaggio: string) => void
  // Prima di cambiare qualità: il lettore ricorda dove si era, per riprendere da lì.
  primaDiCambiare?: () => void
}) {
  const { videoRef, fileId, casa, info, sceltaAudio, onErrore, primaDiCambiare } = p
  const [hlsForzato, setHlsForzato] = useState(false)
  const [qualita, setQualita] = useState<'piena' | '1080p' | '720p'>('piena')
  const ridotta = qualita === '720p'
  const fullHd = qualita === '1080p'
  // Il video copiato (HEVC, AV1: vedi codecBrowser.ts) che il browser poi non
  // legge davvero: si torna alla conversione in H.264, una volta.
  const [soloH264, setSoloH264] = useState(false)
  const dec = soloH264 ? SOLO_H264 : decodificaBrowser()
  // «Converti in 4K» (Impostazioni) si legge aprendo il film: cambiarla a metà
  // sarebbe un altro flusso, e il film ripartirebbe.
  const [in4k] = useState(leggiConversione4k)
  const idSessione = useMemo(() => Math.random().toString(36).slice(2), [])
  const audio = casa && info ? info.audio[sceltaAudio] : undefined
  const pgs = p.pgs ?? null
  const diretto = pgs === null && !!info && !hlsForzato && qualita === 'piena' && riproducibileDirettamente(info) && (!audio || audio === tracciaPredefinita(info))
  // Una sessione per lingua e per qualità: Jellyfin ne converte una sola per sessione.
  const sessione = `ciak-${idSessione}-${audio?.indice ?? 'p'}${ridotta ? '-r' : fullHd ? '-1080' : ''}${soloH264 ? '-h' : ''}${pgs === null ? '' : '-pgs' + pgs}`
  const hls = !casa || !info || diretto ? null : ridotta ? flussoHlsRidotto(fileId, info, audio?.indice ?? null, sessione, undefined, pgs) : flussoHls(fileId, info, audio?.indice ?? null, sessione, undefined, dec, in4k, pgs, fullHd)
  const copiaRischiosa = pgs === null && !!hls && qualita === 'piena' && !soloH264 && info?.video?.codec !== 'h264' && copiabile(info?.video ?? null, dec)
  // Letto dagli avvisi, che possono essere stati creati a un disegno di prima.
  const direttoRef = useRef(diretto)
  direttoRef.current = diretto
  useHls(videoRef, hls, p.ripresa, (messaggio) => {
    if (!copiaRischiosa) return onErrore(messaggio)
    logFailure('Video copiato dal server di casa')(new Error(`${info?.video?.codec ?? '?'} non letto dal browser: ${messaggio}`))
    primaDiCambiare?.()
    setSoloH264(true)
  })
  useEffect(() => {
    if (!hls) return
    return () => fermaConversione(sessione)
  }, [hls, sessione])
  return {
    diretto,
    direttoRef,
    hls,
    // Il src del <video> per il file diretto; con l'HLS lo imposta hls.js.
    src: casa && diretto ? flussoDiretto(fileId) : undefined,
    forzaConversione: () => setHlsForzato(true),
    ridotta,
    fullHd,
    passaFullHd: () => {
      primaDiCambiare?.()
      setQualita('1080p')
    },
    arrivo: casa && info ? comeArriva(info, decodificaBrowser(), { diretto, ridotta, fullHd, soloH264, in4k, pgs: pgs !== null }) : null,
    riduciQualita: () => {
      primaDiCambiare?.()
      setQualita('720p')
    },
    qualitaPiena: () => {
      primaDiCambiare?.()
      setQualita('piena')
    },
  }
}
