import { cartellaYoutube, eYoutube, NOME_SEZIONE, titoloYoutube } from './youtube'
import { analizzaNomeFilm, cartellaDiExtra, cartellaRaccolta, filmDaCercare, stagioneDaCartella } from './sottotitoli'

// I video della videoteca, da qualunque parte arrivino (la cartella del PC, i
// file aperti a mano, il server di casa): come si chiamano, in quale scheda
// stanno, quali si mostrano. Logica pura, provata senza rete.

// La cartella dei film: sul disco è quella che si collega (E:\Ciak).
// Le cartelle e i file di sistema, che non sono videoteca: nascosti («.»), il
// cestino di Windows ($RECYCLE.BIN), il cestino e le miniature di un NAS
// Synology (#recycle, @eaDir). Il cestino del NAS, con la cartella su una sua
// condivisione, faceva ricomparire i film cancellati in una scheda «#recycle»,
// doppioni di quelli rimasti. Vale per la cartella collegata e per il server
// di casa (una libreria di Jellyfin sulla condivisione intera).
const DI_SISTEMA = /^[.$#@]/
export function diSistema(nome: string): boolean {
  return DI_SISTEMA.test(nome)
}

export const CARTELLA_CIAK = 'Ciak'

export interface VideoFile {
  id: string
  name: string
  size: number | null
  mimeType: string
  // Nome della sottocartella che lo contiene (es. «Song of the Sea (2014)
  // [1080p]»), null se sta direttamente nella cartella Ciak o in una
  // cartella di categoria.
  cartella: string | null
  // La cartella di primo livello dentro Ciak (FILM, SERIE TV, ANIME…): è la
  // scheda della videoteca in cui compare. null se sta direttamente in Ciak.
  categoria?: string | null
  // La cartella della serie, quando il file sta in una cartella di stagione
  // («South Park» per South Park/Season 03/01 Rainforest….mp4).
  serie?: string | null
  // La cartella che contiene la sua: «Lawrence of Arabia (1962)» per
  // …/Lawrence of Arabia (1962)/Extras/Intervista.mp4 (vedi senzaExtra).
  sopra?: string | null
  // Quando è arrivato nella cartella (ISO), per «Aggiunti di recente».
  aggiunto?: string | null
  annoProduzione?: number
  // Quanto dura, in secondi, quando chi lo elenca lo sa (il server di casa;
  // la cartella no, servirebbe aprire ogni file).
  durata?: number | null
}

// Il lettore di Ciak mostra solo i video che il browser sa riprodurre: MP4 (e
// i pochi WebM/M4V). Gli MKV, anche quando hanno video e audio compatibili,
// Chrome spesso li scarica senza mai aprirli — si convertono una volta con
// prepara-ciak, e l'MP4 prende il loro posto. Quelli nascosti
// si contano, così la pagina lo dice invece di farli sparire in silenzio.
const RIPRODUCIBILI = /\.(mp4|m4v|webm)$/i

export function soloRiproducibili(video: VideoFile[]): { visibili: VideoFile[]; nascosti: number; fuori: VideoFile[] } {
  // Quelli del server di casa (id «jf-») li converte Jellyfin al volo: si
  // vedono tutti, MKV compresi.
  const si = (v: VideoFile) => v.id.startsWith('jf-') || RIPRODUCIBILI.test(v.name)
  const visibili = video.filter(si)
  // Quali sono, per la pagina «Salute della videoteca»: lì si dice da convertire.
  const fuori = video.filter((v) => !si(v))
  return { visibili, nascosti: fuori.length, fuori }
}

// Gli extra dei film: featurette, trailer, interviste, dietro le quinte, scene
// tagliate. Non sono titoli da guardare, e nella videoteca comparivano come
// film a sé («Featurettes», dalla cartella di Paprika). Si contano, come gli
// MKV. Gli «Extras» e gli speciali delle serie restano: sono la stagione 0.
const CARTELLA_EXTRA =
  /^\s*(?:featurettes?|trailers?|interviews?|interviste|behind[ ._-]?the[ ._-]?scenes|dietro le quinte|deleted[ ._-]?scenes|scene tagliate|making[ ._-]?of|samples?)\s*$/i

// Gli scarti delle release, accanto al film: l'anteprima («….Sample.mp4») e il
// promo di pochi MB del gruppo che l'ha fatta («ETRG.mp4», «RARBG.com.mp4»).
// Nessun film né episodio sta sotto i 5 MB, né dura meno di un minuto; senza
// misura nota il file resta. Il server di casa il peso non lo dice: da lì
// «RARBG.com.mp4», accanto a Mad Max 2, diventava un secondo Mad Max 2 (la
// videoteca prende il titolo dalla cartella) e la Salute lo dava per doppione.
// Per lui la durata, e il nome: un file che si chiama come un sito non è un film.
const ANTEPRIMA = /(?:^|[._ -])sample(?:$|[._ -])/i
const MINIMO_BYTE = 5 * 1024 * 1024
const MINIMO_SECONDI = 60
const SITO = /^(?:www\.)?[a-z0-9-]+\.(?:com|net|org|to|mx|am|lt|ag|ws|se|io|me|info|tv|cc|nu|unblockit)$/i

function scarto(v: Pick<VideoFile, 'cartella' | 'name' | 'size' | 'durata'>): boolean {
  if (v.cartella && CARTELLA_EXTRA.test(v.cartella)) return true
  const nome = v.name.replace(/\.[a-z0-9]{2,4}$/i, '')
  if (ANTEPRIMA.test(nome) || SITO.test(nome.trim())) return true
  if (v.durata != null && v.durata > 0 && v.durata < MINIMO_SECONDI) return true
  return v.size !== null && v.size < MINIMO_BYTE
}

// I contenuti speciali di un film nella sua cartella («Lawrence of Arabia
// (1962)/Extras»): la cartella «Extras» la videoteca la legge come gli speciali
// di una serie, e nove interviste diventavano la serie «Lawrence of Arabia
// (1962)» accanto al film. Sono extra quando la cartella sopra contiene un film
// e nessun episodio: gli «Extras» di South Park restano la sua stagione 0.
// Quali cartelle sono di extra lo dice cartellaDiExtra, la stessa regola degli
// speciali delle serie, coi nomi lunghi delle release («DVD Extras Special
// Features») compresi.

type DaVagliare = Pick<VideoFile, 'cartella' | 'name' | 'size'> & Partial<Pick<VideoFile, 'categoria' | 'serie' | 'sopra' | 'durata'>>

function contenutiDiFilm(video: DaVagliare[]): (v: DaVagliare) => boolean {
  const dove = (categoria: string | null | undefined, cartella: string) => `${categoria ?? ''}/${cartella}`
  const conFilm = new Set<string>()
  const conEpisodi = new Set<string>()
  for (const v of video) {
    if (!v.cartella || cartellaDiExtra(v.cartella)) continue
    if (filmDaCercare(v.name, v.cartella, v.serie ?? null).stagione === undefined) conFilm.add(dove(v.categoria, v.cartella))
    else {
      conEpisodi.add(dove(v.categoria, v.cartella))
      if (v.serie) conEpisodi.add(dove(v.categoria, v.serie))
    }
  }
  return (v) => {
    if (!v.cartella || !v.sopra || !cartellaDiExtra(v.cartella)) return false
    const sopra = dove(v.categoria, v.sopra)
    return conFilm.has(sopra) && !conEpisodi.has(sopra)
  }
}

export function senzaExtra<T extends DaVagliare>(video: T[]): { visibili: T[]; extra: number } {
  const diFilm = contenutiDiFilm(video)
  // Un video di YouTube corto (un minuto, pochi MB) non è un promo: si tiene.
  const visibili = video.filter((v) => eYoutube(v) || (!scarto(v) && !diFilm(v)))
  return { visibili, extra: video.length - visibili.length }
}

// Le schede della videoteca, dalle cartelle di primo livello: nell'ordine in
// cui le si pensa (film, serie, anime, cartoni) e poi le altre in ordine
// alfabetico; «Altro» per i video messi direttamente in Ciak.
const ORDINE_CATEGORIE = ['film', 'serie tv', 'serie', 'anime', 'cartoni', 'cartoni animati']

export function nomeCategoria(cartella: string | null): string {
  if (!cartella) return 'Altro'
  if (cartellaYoutube(cartella)) return NOME_SEZIONE
  const basso = cartella.trim().toLowerCase()
  if (basso === 'serie tv') return 'Serie TV'
  return basso.charAt(0).toUpperCase() + basso.slice(1)
}

export function schedeCategorie(video: Pick<VideoFile, 'categoria'>[]): { cartella: string | null; nome: string; quanti: number }[] {
  const conta = new Map<string | null, number>()
  for (const v of video) conta.set(v.categoria ?? null, (conta.get(v.categoria ?? null) ?? 0) + 1)
  const posto = (c: string | null) => {
    if (c === null) return 1000
    const i = ORDINE_CATEGORIE.indexOf(c.trim().toLowerCase())
    return i === -1 ? 100 : i
  }
  return [...conta.entries()]
    .map(([cartella, quanti]) => ({ cartella, nome: nomeCategoria(cartella), quanti }))
    .sort((a, b) => posto(a.cartella) - posto(b.cartella) || a.nome.localeCompare(b.nome, 'it'))
}

// Il titolo da mostrare: il nome della sottocartella se c'è (di solito il film,
// «Song of the Sea (2014) [1080p]»), altrimenti il nome del file senza
// estensione. Per un episodio, la serie con stagione ed episodio: senza, tutti
// gli episodi di una cartella avrebbero lo stesso nome.
export function titoloVideo(v: Pick<VideoFile, 'name' | 'cartella' | 'serie'> & Partial<Pick<VideoFile, 'categoria'>>): string {
  // Un video di YouTube si chiama come il file: la sua cartella è il canale.
  if (eYoutube(v)) return titoloYoutube(v.name)
  const nome = filmDaCercare(v.name, v.cartella, v.serie ?? null)
  const episodio = nome.stagione !== undefined && nome.episodio !== undefined ? `S${nome.stagione}E${nome.episodio}` : null
  if (v.serie && stagioneDaCartella(v.cartella)) {
    // Il nome della serie ripulito: «South Park Season 1 to 26 Mp4 1080p» è
    // una raccolta, la serie è «South Park». L'anno resta: distingue i remake.
    const serie = analizzaNomeFilm(v.serie)
    return `${serie.anno !== undefined ? `${serie.titolo} (${serie.anno})` : serie.titolo} · ${episodio ?? v.cartella}`
  }
  // Il nome di un pacchetto («Transformers Complete Movie Collection») è
  // uguale per tutti i film che contiene: vale quello letto dal file.
  if (v.cartella && cartellaRaccolta(v.cartella) && !episodio) {
    return nome.anno !== undefined ? `${nome.titolo} (${nome.anno})` : nome.titolo
  }
  // Una cartella che è solo un anno («Looney Tunes/1933/…») raccoglie i film
  // di quell'anno, non è il film: vale il file. Sennò erano tutti «1933».
  if (v.cartella && /^\s*(?:19|20)\d{2}\s*$/.test(v.cartella) && !episodio) {
    return nome.anno !== undefined ? `${nome.titolo} (${nome.anno})` : nome.titolo
  }
  if (v.cartella) return episodio ? `${v.cartella} · ${episodio}` : v.cartella
  return v.name.replace(/\.[a-z0-9]{2,4}$/i, '')
}

// Gli id dei file sono fatti solo di lettere, cifre, «-» e «_»: tutto il
// resto viene rifiutato prima di finire in un URL.
export function idFileValido(id: string): boolean {
  return /^[\w-]{10,}$/.test(id)
}

export interface InfoFile {
  id: string
  name: string
  size: number | null
  mimeType: string
  parents: string[]
}
