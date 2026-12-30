import { copiabile, SOLO_H264, type Decodifica } from './codecBrowser'
import type { InfoJellyfin } from './jellyfin'

// Come arriva il video dal server di casa: così com'è (anche 4K HDR) o
// convertito da Jellyfin, a che misura e perché. Il lettore decideva tutto da
// sé senza dirlo: un 4K guardato a 1080p da un browser che non legge l'HEVC
// sembrava un 4K, e non si sapeva che bastava cambiare browser. Qui la
// decisione si rilegge con le stesse regole con cui si è chiesto il flusso
// (`copiabile`, `parametriVideo`) e si mette in parole per il bollino
// (`ComeArriva` nel lettore).

// La misura dalle dimensioni vere del video, non dal nome del file come in
// qualitaVideo.ts: Jellyfin le sa. Conta anche l'altezza, e soglie larghe: un
// film in formato panoramico è 3840×1600, un 4:3 in alta definizione
// 1440×1080.
export type Misura = 'SD' | '720p' | '1080p' | '1440p' | '4K'
const DAL_BASSO: Misura[] = ['SD', '720p', '1080p', '1440p', '4K']
const SOGLIE: [Misura, number, number][] = [
  ['4K', 3200, 1800],
  ['1440p', 2200, 1300],
  ['1080p', 1700, 900],
  ['720p', 1200, 650],
]

export function misuraDi(larghezza: number | null | undefined, altezza: number | null | undefined): Misura | null {
  if (!larghezza && !altezza) return null
  return SOGLIE.find(([, l, a]) => (larghezza ?? 0) >= l || (altezza ?? 0) >= a)?.[0] ?? 'SD'
}

const piuBassa = (a: Misura, b: Misura): Misura => (DAL_BASSO.indexOf(a) <= DAL_BASSO.indexOf(b) ? a : b)

// Il `VideoRangeType` di Jellyfin: tutto ciò che non è gamma normale. Il
// Dolby Vision con sotto solo l'SDR (`DOVIWithSDR`) il browser lo vede normale.
const SENZA_HDR = ['sdr', 'unknown', 'doviwithsdr', 'doviinvalid']
export function eHdr(gamma: string | null | undefined): boolean {
  return !!gamma && !SENZA_HDR.includes(gamma.toLowerCase())
}

// Lo stato del flusso, come lo tiene useFlussoCasa.
export interface StatoFlusso {
  // Il file così com'è, senza passare dalla conversione di Jellyfin.
  diretto: boolean
  // La qualità ridotta, per la rete che non tiene il passo.
  ridotta: boolean
  // Il browser diceva di leggere il formato e poi non c'è riuscito.
  soloH264: boolean
  pgs?: boolean
  fullHd?: boolean
  // «Converti in 4K» accesa su questo dispositivo (vedi conversione4k.ts).
  in4k: boolean
}

export interface Arrivo {
  // Il bollino: «4K HDR · diretto», «convertito a 1080p».
  etichetta: string
  // Il perché, in parole semplici: nel suggerimento e per i lettori di schermo.
  motivo: string
  convertito: boolean
}

// Se il bollino va mostrato. Il caso normale (il file arriva com'è, in alta
// definizione) non ha niente da dire: «1080p · diretto» sopra ogni episodio
// era rumore. Si dice ciò che si perde (convertito: a che misura e perché) e
// ciò che vale la pena sapere di avere (4K, HDR).
export function daMostrare(a: Arrivo): boolean {
  return a.convertito || /\b(4K|HDR)\b/.test(a.etichetta)
}

// I nomi dei formati come li si legge in giro, non come li chiama ffmpeg.
const NOMI: Record<string, string> = {
  h264: 'H.264',
  hevc: 'HEVC (H.265)',
  av1: 'AV1',
  vp8: 'VP8',
  vp9: 'VP9',
  mpeg1video: 'MPEG-1',
  mpeg2video: 'MPEG-2',
  mpeg4: 'MPEG-4 (DivX, XviD)',
  msmpeg4v3: 'DivX',
  vc1: 'VC-1',
  wmv3: 'WMV',
}
const nome = (codec: string) => NOMI[codec] ?? codec.toUpperCase()

type Video = NonNullable<InfoJellyfin['video']>

// Perché Jellyfin converte, quando il video non si può copiare. `dec` è ciò
// che il browser dice di sé: non si nomina un browser, perché non si sa quale
// sia (e lo stesso Chrome legge l'HEVC su un computer e non su un altro).
function perche(video: Video | null, dec: Decodifica, stato: StatoFlusso, misura: Misura | null): string {
  if (!video) return 'Jellyfin converte questo video perché il browser lo possa leggere.'
  // Dove arriverebbe com'è: la promessa si fa solo se è vera («in 4K»).
  const altrove = `arriverebbe com’è${misura && misura !== 'SD' ? `, in ${misura}${eHdr(video.gamma) ? ' HDR' : ''}` : ''}`
  if (stato.soloH264 && copiabile(video, dec)) {
    return `Questo browser diceva di leggere il formato del file (${nome(video.codec)}), ma poi non c’è riuscito: Jellyfin lo converte in H.264, che si legge ovunque.`
  }
  const dieciBit = (video.profondita ?? 8) > 8
  if (video.codec === 'h264') return 'Il file è in H.264 a 10 bit, che nessun browser legge: Jellyfin lo converte a 8 bit.'
  if (video.gamma === 'DOVI') {
    return 'Il file è in Dolby Vision senza lo strato HDR10 che i browser leggono: mandato com’è si vedrebbe viola e verde, quindi Jellyfin lo converte.'
  }
  if (video.codec === 'hevc') {
    return dieciBit && dec.hevc
      ? `Questo browser legge l’HEVC (H.265) solo a 8 bit, e il file è a 10: in un browser che lo legge (di solito Chrome o Edge su un computer recente, o Safari) ${altrove}.`
      : `Questo browser non legge l’HEVC (H.265): in un browser che lo legge (di solito Chrome o Edge su un computer recente, o Safari) ${altrove}.`
  }
  if (video.codec === 'av1') return `Questo browser non legge l’AV1: in un browser recente ${altrove}.`
  // Il VP9 i browser lo leggono, ma non nei pezzi che Jellyfin manda (HLS).
  if (video.codec === 'vp9' || video.codec === 'vp8') return `Il file è in ${nome(video.codec)}, che Jellyfin non può mandare com’è in questo flusso: lo converte in H.264.`
  return `Il file è in ${nome(video.codec)}, un formato che nessun browser legge: Jellyfin lo converte in H.264.`
}

const SCRITTA: Record<Misura, string> = {
  '4K': 'convertito in 4K',
  '1440p': 'convertito a 1440p',
  '1080p': 'convertito a 1080p',
  '720p': 'convertito a 720p',
  SD: 'convertito in SD',
}

// `dec` è la decodifica del browser (`decodificaBrowser`), non quella ridotta
// dopo un ripiego: il ripiego lo dice `stato.soloH264`.
export function comeArriva(info: Pick<InfoJellyfin, 'video'>, dec: Decodifica, stato: StatoFlusso): Arrivo {
  if (stato.fullHd) return {
    etichetta: 'convertito a 1080p',
    motivo: 'Il dispositivo scartava troppi fotogrammi in 4K. Jellyfin converte il video in Full HD.',
    convertito: true,
  }
  const video = info.video
  const misura = misuraDi(video?.larghezza, video?.altezza)
  // Le regole di parametriVideo: fuori dalla qualità ridotta (che ricomprime
  // sempre), ciò che il browser decodifica Jellyfin lo copia.
  const copiato = !stato.pgs && !stato.ridotta && copiabile(video, stato.soloH264 ? SOLO_H264 : dec)
  if (stato.diretto || copiato) {
    const qualita = [misura, eHdr(video?.gamma) ? 'HDR' : null].filter(Boolean).join(' ')
    return {
      etichetta: [qualita, 'diretto'].filter(Boolean).join(' · '),
      motivo: stato.diretto
        ? 'Il file arriva dal server di casa così com’è, alla sua qualità piena.'
        : 'Il video arriva com’è, alla sua qualità piena: Jellyfin cambia solo l’involucro del file (e l’audio, se serve), senza toccare l’immagine.',
      convertito: false,
    }
  }
  // A che misura si converte: quella del file, entro il tetto chiesto.
  const tetto: Misura = stato.ridotta ? '720p' : stato.in4k ? '4K' : '1080p'
  const etichetta = misura ? SCRITTA[piuBassa(misura, tetto)] : 'convertito'
  if (stato.ridotta) {
    return {
      etichetta,
      motivo: 'Qualità ridotta perché la connessione è lenta: il video si fermava a caricare. Sotto il lettore si torna alla qualità piena.',
      convertito: true,
    }
  }
  if (stato.pgs) return { etichetta, motivo: 'Jellyfin incorpora i sottotitoli PGS nel video durante la conversione.', convertito: true }
  // Il file ha più del Full HD e lo si perde convertendo: si dice come tenerlo.
  const scende = !stato.in4k && !!misura && piuBassa(misura, tetto) !== misura
  const consiglio = scende
    ? ' Si ferma a 1080p per non affaticare il server di casa: con «Converti in 4K» nelle Impostazioni resta alla misura del file (serve l’accelerazione hardware di Jellyfin).'
    : ''
  return { etichetta, motivo: perche(video, dec, stato, misura) + consiglio, convertito: true }
}
