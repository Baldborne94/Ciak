import { useEffect, useRef } from 'react'
import { formattaTempo } from '../lib/streaming'
import { riquadroTrickplay, type SorgenteAnteprime } from '../lib/anteprime'

// L'anteprima sopra la barra del tempo: il fotogramma del punto sotto il
// puntatore, col suo minuto. Resta montata dopo la prima volta (`visibile`):
// il video piccolo del disco, rifatto a ogni passaggio, ricaricherebbe ogni
// volta l'inizio del file.

const LARGHEZZA = 176 // pixel, come le miniature di Jellyfin rimpicciolite

interface Props {
  // Senza sorgente (nessuna miniatura, ma i capitoli sì) solo nome e minuto.
  sorgente: SorgenteAnteprime
  secondi: number
  capitolo?: string | null
  x: number // dal bordo sinistro della barra
  larghezzaBarra: number
  visibile: boolean
}

export default function AnteprimaBarra({ sorgente, secondi, capitolo = null, x, larghezzaBarra, visibile }: Props) {
  const sinistra = Math.min(Math.max(0, x - LARGHEZZA / 2), Math.max(0, larghezzaBarra - LARGHEZZA))
  return (
    <div
      role="img"
      aria-label={`Anteprima a ${formattaTempo(secondi)}${capitolo ? `, ${capitolo}` : ''}`}
      aria-hidden={!visibile}
      className={`pointer-events-none absolute bottom-full mb-2 overflow-hidden rounded-lg border border-white/20 bg-black shadow-lg transition-opacity ${
        visibile ? 'opacity-100' : 'opacity-0'
      }`}
      style={{ left: sinistra, width: LARGHEZZA }}
    >
      {sorgente?.tipo === 'trickplay' && <Mosaico sorgente={sorgente} secondi={secondi} />}
      {sorgente?.tipo === 'video' && <VideoPiccolo src={sorgente.src} secondi={secondi} />}
      <span className={`${sorgente ? 'absolute inset-x-0 bottom-0' : 'block'} bg-black/70 px-1 py-0.5 text-center text-xs tabular-nums text-zinc-100`}>
        {capitolo && <span className="block truncate font-medium">{capitolo}</span>}
        {formattaTempo(secondi)}
      </span>
    </div>
  )
}

function Mosaico({ sorgente, secondi }: { sorgente: Extract<SorgenteAnteprime, { tipo: 'trickplay' }>; secondi: number }) {
  const t = sorgente.trickplay
  const scala = LARGHEZZA / t.larghezza
  const { url, x, y } = riquadroTrickplay(t, secondi)
  return (
    <div
      data-testid="anteprima-mosaico"
      style={{
        height: t.altezza * scala,
        backgroundImage: `url("${url}")`,
        backgroundPosition: `-${Math.round(x * scala)}px -${Math.round(y * scala)}px`,
        backgroundSize: `${t.colonne * t.larghezza * scala}px auto`,
      }}
    />
  )
}

// Un secondo <video> sullo stesso file, muto, che salta dove si punta. Un
// salto alla volta: quelli chiesti mentre il precedente è in corso si
// riassumono nell'ultimo, o il video resterebbe indietro a inseguirli tutti.
function VideoPiccolo({ src, secondi }: { src: string; secondi: number }) {
  const ref = useRef<HTMLVideoElement>(null)
  const voluto = useRef(secondi)
  useEffect(() => {
    voluto.current = secondi
    const v = ref.current
    if (v && !v.seeking && v.readyState >= 1) v.currentTime = secondi
  }, [secondi])
  const insegui = (v: HTMLVideoElement) => {
    if (Math.abs(v.currentTime - voluto.current) > 0.5) v.currentTime = voluto.current
  }
  return (
    <video
      ref={ref}
      src={src}
      muted
      playsInline
      preload="metadata"
      aria-hidden
      data-testid="anteprima-video"
      className="aspect-video w-full object-cover"
      onLoadedMetadata={(e) => insegui(e.currentTarget)}
      onSeeked={(e) => insegui(e.currentTarget)}
    />
  )
}
