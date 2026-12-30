import { useState, type RefObject } from 'react'
import { useConnessioneLenta } from '../lib/useConnessioneLenta'
import { useElementoVideo } from '../lib/useElementoVideo'
import type { useFlussoCasa } from '../lib/useFlussoCasa'
import type { InfoJellyfin } from '../lib/jellyfin'
import PrestazioniVideo from './PrestazioniVideo'

interface Props {
  videoRef: RefObject<HTMLVideoElement>
  attivo: boolean
  ridotta: boolean
  onCambia: (ridurre: boolean) => void
  prova?: boolean
  info?: InfoJellyfin | null
  flusso?: Pick<ReturnType<typeof useFlussoCasa>, 'arrivo' | 'fullHd' | 'passaFullHd'>
}

export default function QualitaCasa({ videoRef, attivo, ridotta, onCambia, prova = false, info, flusso }: Props) {
  const video = useElementoVideo(videoRef)
  // Una scelta esplicita vale per questa visione. Non ripetere il cambio
  // automatico dopo che lo spettatore ha ripristinato la qualità piena.
  const [manuale, setManuale] = useState(false)
  const piena = !ridotta && !flusso?.fullHd
  useConnessioneLenta(videoRef, attivo && !ridotta && !manuale, () => onCambia(true))
  const adatta = attivo && piena && !manuale && (!info?.video?.larghezza || info.video.larghezza >= 3200) ? flusso?.passaFullHd : undefined
  return (
    <>
      {attivo && !piena && (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl border border-theatre-800 bg-theatre-900/40 p-3 text-sm">
          <p className="flex-1 text-zinc-300">
            {ridotta
              ? 'Il video si fermava a caricare. Passaggio alla qualità ridotta a 720p per alleggerire il flusso.'
              : 'Il dispositivo scartava molti fotogrammi in 4K. Per una riproduzione più fluida siamo passati a 1080p.'}
          </p>
          <button type="button" onClick={() => { setManuale(true); onCambia(false) }} className="btn-ghost px-3 py-1.5">
            Torna alla qualità piena
          </button>
        </div>
      )}
      {attivo && manuale && (
        <button type="button" className="btn-ghost px-3 py-1.5 text-sm" onClick={() => setManuale(false)}>
          Riattiva qualità automatica
        </button>
      )}
      {video && (prova || adatta) && (
        <PrestazioniVideo video={video} info={attivo ? info : null} arrivo={flusso?.arrivo} prova={prova} adatta={adatta} />
      )}
    </>
  )
}
