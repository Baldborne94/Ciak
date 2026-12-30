import { useEffect, useRef, useState } from 'react'
import { campioneVideo, controllaFluidita, type Campione } from '../lib/prestazioniVideo'
import type { InfoJellyfin } from '../lib/jellyfin'
import type { Arrivo } from '../lib/comeArriva'

interface Props {
  video: HTMLVideoElement
  info?: InfoJellyfin | null
  arrivo?: Arrivo | null
  prova: boolean
  adatta?: () => void
}

function numero(n: number) {
  return n.toLocaleString('it-IT', { maximumFractionDigits: 1 })
}

function nomeCodec(codec?: string) {
  if (codec === 'avc1' || codec === 'h264') return 'H.264'
  if (codec === 'hev1' || codec === 'hvc1' || codec === 'hevc') return 'HEVC'
  return codec?.toUpperCase() ?? '—'
}

export default function PrestazioniVideo({ video, info, arrivo, prova, adatta }: Props) {
  const [dati, setDati] = useState<(Campione & { attese: number }) | null>(null)
  const cambia = useRef(adatta)
  cambia.current = adatta
  const automatico = !!adatta
  useEffect(() => {
    setDati(null)
    if (!prova && !automatico) return
    const valuta = controllaFluidita()
    let cambiato = false
    let attese = 0
    const azzera = () => { valuta() }
    const attesa = () => {
      if (!video.seeking && video.currentTime > 0) attese++
      azzera()
    }
    const misura = () => {
      const c = campioneVideo(video)
      if (prova) setDati({ ...c, attese })
      if (!automatico || cambiato || document.hidden || video.paused || video.seeking || video.playbackRate !== 1 || video.readyState < 3) {
        azzera()
      } else if (valuta(c)) {
        cambiato = true
        cambia.current?.()
      }
    }
    video.addEventListener('waiting', attesa)
    video.addEventListener('seeking', azzera)
    video.addEventListener('pause', azzera)
    document.addEventListener('visibilitychange', azzera)
    misura()
    const timer = window.setInterval(misura, 2000)
    return () => {
      window.clearInterval(timer)
      video.removeEventListener('waiting', attesa)
      video.removeEventListener('seeking', azzera)
      video.removeEventListener('pause', azzera)
      document.removeEventListener('visibilitychange', azzera)
    }
  }, [video, prova, automatico])

  if (!prova || !dati) return null
  const fonte = info?.video
  const gamma = fonte?.gamma?.replace(/^DOVIWith/, 'Dolby Vision + ').replace(/^DOVI$/, 'Dolby Vision')
  const codec = dati.hls?.codec ?? (arrivo?.convertito ? undefined : fonte?.codec)
  const bitrate = dati.hls?.bitrate ?? (arrivo?.convertito ? null : fonte?.bitrate)
  const misure = [
    ['Risoluzione', dati.larghezza ? `${dati.larghezza} × ${dati.altezza}` : '—'],
    ['Codec video', nomeCodec(codec)],
    [dati.hls ? 'Bitrate segmento' : 'Bitrate sorgente', bitrate ? numero(bitrate / 1e6) + ' Mb/s' : '—'],
    ['Buffer', numero(dati.buffer) + ' s'],
    ['Fotogrammi scartati', dati.totale ? `${numero(100 * dati.persi / dati.totale)}% · ${numero(dati.persi)} su ${numero(dati.totale)}` : '—'],
    ['Attese', String(dati.attese)],
  ]
  return (
    <section aria-label="Prestazioni video" className="rounded-xl border border-theatre-700 bg-theatre-900/60 p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-zinc-100">Prestazioni video</h2>
        <span className="text-projector">{arrivo?.etichetta ?? 'File locale'}</span>
      </div>
      {fonte && <p className="mt-1 text-zinc-400">Sorgente · {nomeCodec(fonte.codec)} {gamma} {fonte.larghezza} {fonte.altezza && '× ' + fonte.altezza}</p>}
      {arrivo?.convertito && <p className="mt-1 text-zinc-400">{arrivo.motivo}</p>}
      <dl className="mt-3 grid grid-cols-2 gap-3 tabular-nums sm:grid-cols-3">
        {misure.map(([nome, valore]) => (
          <div key={nome}><dt className="text-xs text-zinc-400">{nome}</dt><dd className="mt-1 text-zinc-100">{valore}</dd></div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-zinc-400">Dati del flusso corrente, aggiornati ogni 2 secondi. I contatori ripartono al cambio di flusso.</p>
    </section>
  )
}
