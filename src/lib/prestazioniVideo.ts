// Solo informazioni tecniche del segmento corrente. Nessun URL o dato del profilo.
export const datiHls = new WeakMap<HTMLVideoElement, { codec?: string; bitrate: number }>()

export function secondiPronti(tempo: number, intervalli: TimeRanges) {
  for (let i = 0; i < intervalli.length; i++) {
    if (intervalli.start(i) <= tempo && tempo < intervalli.end(i)) return intervalli.end(i) - tempo
  }
  return 0
}

export function campioneVideo(v: HTMLVideoElement) {
  const q = v.getVideoPlaybackQuality?.()
  return {
    larghezza: v.videoWidth,
    altezza: v.videoHeight,
    tempo: v.currentTime,
    buffer: secondiPronti(v.currentTime, v.buffered),
    totale: q?.totalVideoFrames ?? 0,
    persi: q?.droppedVideoFrames ?? 0,
    hls: datiHls.get(v),
  }
}

export type Campione = ReturnType<typeof campioneVideo>

// Tre finestre consecutive di almeno dieci secondi. Una scena difficile
// o una breve pausa del sistema non bastano a cambiare il flusso.
export function controllaFluidita() {
  let base: Campione | undefined
  let lente = 0
  return (ora?: Campione) => {
    if (!ora || ora.larghezza < 3200 || ora.buffer < 5 || !ora.totale) {
      base = undefined
      lente = 0
      return false
    }
    if (!base || ora.tempo < base.tempo || ora.tempo - base.tempo > 15 || ora.totale < base.totale) {
      base = ora
      lente = 0
      return false
    }
    if (ora.tempo - base.tempo < 10) return false
    const n = ora.totale - base.totale
    const persi = ora.persi - base.persi
    lente = n >= 100 && persi >= n * 0.06 ? lente + 1 : 0
    base = ora
    return lente >= 3
  }
}
