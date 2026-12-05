// Cosa sa decodificare il browser, per chiedere a Jellyfin di **copiare** il
// video invece di convertirlo. Convertire un HEVC (quasi tutti i film recenti,
// in MKV) in H.264 è il lavoro più pesante che si possa chiedere al NAS: la
// sua CPU non teneva il passo e il film si fermava a caricare ogni pochi
// minuti. Chrome ed Edge su Windows, Safari, e i telefoni recenti l'HEVC lo
// decodificano da sé, con la scheda video: lì basta cambiare l'involucro (da
// MKV a pezzi MP4), che costa quasi niente.

export interface Decodifica {
  hevc: boolean
  // L'HEVC a 10 bit (Main10): quasi tutti i film HDR e molte release recenti.
  hevc10: boolean
  av1: boolean
}

export const SOLO_H264: Decodifica = { hevc: false, hevc10: false, av1: false }

// Le stringhe che il lettore (hls.js, quindi Media Source) dovrà accettare: si
// chiede per il 4K (livello 5.1), così un sì vale per ogni file.
const PROVE: Record<keyof Decodifica, string> = {
  hevc: 'video/mp4; codecs="hvc1.1.6.L153.B0"',
  hevc10: 'video/mp4; codecs="hvc1.2.4.L153.B0"',
  av1: 'video/mp4; codecs="av01.0.12M.10"',
}

export function decodificaDa(supporta: (tipo: string) => boolean): Decodifica {
  const prova = (tipo: string) => {
    try {
      return supporta(tipo)
    } catch {
      // Un browser che non sa rispondere non sa nemmeno decodificare: H.264.
      return false
    }
  }
  return { hevc: prova(PROVE.hevc), hevc10: prova(PROVE.hevc10), av1: prova(PROVE.av1) }
}

let nota: Decodifica | null = null
export function decodificaBrowser(): Decodifica {
  if (nota) return nota
  const ms = typeof MediaSource !== 'undefined' ? MediaSource : null
  nota = ms ? decodificaDa((t) => ms.isTypeSupported(t)) : SOLO_H264
  return nota
}

export interface VideoDaCopiare {
  codec: string
  profondita: number | null
  // Il tipo di gamma di Jellyfin (`VideoRangeType`): SDR, HDR10, DOVI…
  gamma?: string | null
}

// Se il video si può copiare così com'è. L'H.264 a 10 bit nessun browser lo
// decodifica. Il Dolby Vision «puro» (profilo 5, `DOVI`) non ha uno strato
// HDR10 sotto: copiato, si vede viola e verde; quello con lo strato
// compatibile (`DOVIWithHDR10`…) il browser lo legge come HDR10.
export function copiabile(video: VideoDaCopiare | null, dec: Decodifica): boolean {
  if (!video) return false
  const dieciBit = (video.profondita ?? 8) > 8
  if (video.codec === 'h264') return !dieciBit
  if (video.gamma === 'DOVI') return false
  if (video.codec === 'hevc') return dieciBit ? dec.hevc10 : dec.hevc
  if (video.codec === 'av1') return dec.av1
  return false
}
