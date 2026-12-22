import { supabase } from './supabase'
import { fetchAllRows } from './paged'
import type { MediaItem, TmdbType } from './types'
import type { NomeFilm } from './sottotitoli'
import { episodioNelDiario, ordinaEpisodi, prossimoDaGuardare, sigla, type EpisodioVideoteca } from './videoteca'
import { arrivatoAllaFine, contaComeVisto } from './fineVisione'

// Il legame fra un file della videoteca e l'archivio: quale titolo è, dove ci si è
// fermati, quando lo si è finito. È ciò che permette al lettore di segnare un
// film come visto, spuntare un episodio e riprendere dal punto giusto.

export interface VoceStreaming {
  drive_file_id: string
  nome_file: string | null
  tmdb_id: number | null
  media_type: TmdbType | null
  titolo: string | null
  poster_path: string | null
  stagione: number | null
  episodio: number | null
  abbinato_a_mano: boolean
  posizione: number
  durata: number | null
  secondi_visti: number
  visto_il: string | null
  updated_at?: string
}

const TABELLA = 'user_streaming'

// Le colonne che l'app legge: con «*» arrivavano anche id e user_id, un sesto
// dei 6 MB della videoteca, che nessuno usa. Un oggetto con tutte le chiavi di
// VoceStreaming, così un campo nuovo che manca qui non passa il typecheck.
const CAMPI_VOCE: Record<keyof VoceStreaming, true> = {
  drive_file_id: true,
  nome_file: true,
  tmdb_id: true,
  media_type: true,
  titolo: true,
  poster_path: true,
  stagione: true,
  episodio: true,
  abbinato_a_mano: true,
  posizione: true,
  durata: true,
  secondi_visti: true,
  visto_il: true,
  updated_at: true,
}
// «as '*'» per i tipi di supabase-js, che leggono il select solo se scritto
// per esteso: le colonne sono esattamente quelle di VoceStreaming.
export const COLONNE_VOCE = Object.keys(CAMPI_VOCE).join(',') as '*'

function client() {
  if (!supabase) throw new Error('Supabase non è configurato.')
  return supabase
}

// ── Riconoscimento: quale titolo di TMDB è questo file ──────────────────────

// Per confrontare i titoli: minuscolo, senza accenti né punteggiatura.
// «Shōgun» e «Shogun», «Song of the Sea» e «Song.of.the.Sea» sono lo stesso.
export function normalizzaTitolo(t: string): string {
  return t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    // «Philosopher's Stone» e «Philosophers Stone» (come nei nomi dei file,
    // che l'apostrofo lo perdono) sono lo stesso titolo.
    .replace(/['’]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function annoDi(item: MediaItem): number | null {
  const a = item.releaseDate ? Number(item.releaseDate.slice(0, 4)) : NaN
  return Number.isFinite(a) ? a : null
}

// Il risultato di TMDB che corrisponde al file, o null se nessuno convince
// abbastanza (meglio chiedere che sbagliare: un film sbagliato finirebbe nel
// diario). Un episodio vuole una serie; l'anno, se c'è, deve combaciare.
// `altriTitoli`: gli altri nomi di un risultato (chiave `${mediaType}-${id}`),
// quando titolo e titolo originale non bastano — «Shingeki no Kyojin» non è
// né «L'attacco dei giganti» né «進撃の巨人».
export function scegliAbbinamento(
  nome: NomeFilm,
  risultati: MediaItem[],
  altriTitoli: Map<string, string[]> = new Map(),
): MediaItem | null {
  const cercato = normalizzaTitolo(nome.titolo)
  if (!cercato) return null
  // Basta la stagione: anche uno speciale senza numero è di una serie.
  const episodio = nome.stagione !== undefined
  let migliore: { item: MediaItem; punti: number } | null = null
  risultati.forEach((item, posizione) => {
    if (episodio && item.mediaType !== 'tv') return
    // Anche il titolo inglese: «Memories of Murder» in italiano è «Memorie di
    // un assassino», e i file hanno spesso il nome inglese.
    const titoli = [item.title, item.originalTitle, item.englishTitle, ...(altriTitoli.get(`${item.mediaType}-${item.id}`) ?? [])]
      .filter((t): t is string => !!t)
      .map(normalizzaTitolo)
    let punti = 0
    if (titoli.includes(cercato)) punti += 10
    else if (titoli.some((t) => t.startsWith(cercato + ' ') || cercato.startsWith(t + ' '))) punti += 4
    // Nei pacchetti la saga sta davanti al titolo: «Transformers Bumblebee»,
    // «Star Wars The Empire Strikes Back». Come sopra, senza l'anno giusto non
    // basta; e non per una parola corta, che finisce in troppi nomi.
    else if (titoli.some((t) => t.length >= 6 && cercato.endsWith(' ' + t))) punti += 4
    else return
    const anno = annoDi(item)
    if (nome.anno !== undefined && anno !== null) {
      if (anno === nome.anno) punti += 5
      // Un anno di scarto succede (uscita in festival, date locali); di più no,
      // se non per gli episodi, dove l'anno del file è spesso quello della messa
      // in onda. Un file che non è un episodio, con l'anno lontano, non è una
      // serie: «Memories of Murder (2003)» non è «Gap Dong» (2014).
      else if (Math.abs(anno - nome.anno) === 1) punti += 2
      else if (item.mediaType === 'movie' || !episodio) return
    }
    // Senza stagione ed episodio, a parità, un film batte una serie.
    if (!episodio && item.mediaType === 'movie') punti += 1
    // A parità di tutto vince il primo, che per TMDB è il più popolare.
    punti -= posizione * 0.01
    if (!migliore || punti > migliore.punti) migliore = { item, punti }
  })
  const scelto = migliore as { item: MediaItem; punti: number } | null
  // Serve il titolo esatto (10 punti, meno lo scarto di posizione): un titolo
  // che ne contiene un altro, anche con l'anno giusto, non basta.
  return scelto && scelto.punti >= 9.5 ? scelto.item : null
}

// ── Quando un film conta come «visto» ───────────────────────────────────────
// Le regole stanno in fineVisione.ts; qui restano esportate per chi le usava.
export { arrivatoAllaFine, contaComeVisto } from './fineVisione'

// Dopo cinque minuti un film «da vedere» passa «in corso»: compare in «Riprendi
// a guardare», che è il posto giusto per un film lasciato a metà.
export const SECONDI_PER_IN_CORSO = 300

// ── Riprendere da dove ci si era fermati ────────────────────────────────────

// Da dove ripartire: niente se si era appena all'inizio o già alla fine (lì si
// ricomincia), altrimenti qualche secondo prima, per ritrovare il filo.
export function puntoDiRipresa(posizione: number, durata: number | null): number {
  if (posizione < 30) return 0
  if (arrivatoAllaFine(posizione, durata)) return 0
  return Math.max(0, posizione - 5)
}

export function formattaTempo(secondi: number): string {
  const s = Math.max(0, Math.floor(secondi))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

// L'episodio che viene dopo, fra i file della stessa serie: il successivo della
// stessa stagione, altrimenti il primo della stagione dopo.
export function prossimoEpisodio(voce: VoceStreaming, tutte: VoceStreaming[]): VoceStreaming | null {
  return vicinoNellaSerie(voce, tutte, 1)
}

// Il precedente, per tornare indietro dal lettore: lo stesso ordine, all'indietro.
export function episodioPrecedente(voce: VoceStreaming, tutte: VoceStreaming[]): VoceStreaming | null {
  return vicinoNellaSerie(voce, tutte, -1)
}

function vicinoNellaSerie(voce: VoceStreaming, tutte: VoceStreaming[], verso: 1 | -1): VoceStreaming | null {
  if (voce.media_type !== 'tv' || voce.stagione == null || voce.episodio == null) return null
  // Gli speciali (stagione 0) proseguono fra loro: dopo l'ultimo OAD non si
  // ricomincia da S1E1, e dalle stagioni vere non si finisce negli speciali.
  const speciale = voce.stagione === 0
  const stessaSerie = tutte.filter(
    (v) =>
      v.media_type === 'tv' &&
      v.tmdb_id === voce.tmdb_id &&
      v.stagione != null &&
      v.episodio != null &&
      (v.stagione === 0) === speciale,
  )
  // Il confronto in ordine di stagione ed episodio, moltiplicato per il verso:
  // positivo vuol dire «dalla parte giusta».
  const confronta = (a: VoceStreaming, b: VoceStreaming) =>
    (a.stagione as number) - (b.stagione as number) || (a.episodio as number) - (b.episodio as number)
  const vicini = stessaSerie.filter((v) => confronta(v, voce) * verso > 0).sort((a, b) => confronta(a, b) * verso)
  return vicini[0] ?? null
}

// Come si chiama il file nella lista: il titolo di TMDB, e per un episodio
// anche stagione ed episodio.
export function titoloDaMostrare(voce: Pick<VoceStreaming, 'titolo' | 'media_type' | 'stagione' | 'episodio'>): string | null {
  if (!voce.titolo) return null
  const s = voce.media_type === 'tv' ? sigla(voce) : null
  return s ? `${voce.titolo} · ${s}` : voce.titolo
}

// ── Lettura e scrittura ─────────────────────────────────────────────────────

// A pagine: Supabase taglia a mille righe senza dirlo, e una videoteca con
// le serie intere le supera presto. I file arrivati per ultimi (un film appena
// convertito) restavano fuori, e la sua scheda non aveva «▶ Guarda ora».
// L'ordine fisso tiene le pagine senza buchi né doppioni.
export async function elencaStreaming(userId: string): Promise<VoceStreaming[]> {
  return fetchAllRows<VoceStreaming>((from, to) =>
    client().from(TABELLA).select(COLONNE_VOCE).eq('user_id', userId).order('drive_file_id', { ascending: true }).range(from, to),
  )
}

// Per i pulsanti «Guarda» della Sala, delle schede e delle liste: servono solo
// i file con un titolo, e quelli lasciati a metà (i video di YouTube non hanno
// titolo, ma si riprendono dalla Sala). Quelli mai riconosciuti erano centinaia
// di righe scaricate per niente.
export async function elencaStreamingConTitolo(userId: string): Promise<VoceStreaming[]> {
  return fetchAllRows<VoceStreaming>((from, to) =>
    client()
      .from(TABELLA)
      .select(COLONNE_VOCE)
      .eq('user_id', userId)
      .or('tmdb_id.not.is.null,posizione.gt.0')
      .order('drive_file_id', { ascending: true })
      .range(from, to),
  )
}

// Dimentica le righe dei file che non ci sono più (vedi righeOrfane): a
// gruppi, perché gli id vanno nell'indirizzo della richiesta e migliaia non ci
// stanno.
export async function dimenticaRighe(userId: string, ids: string[]): Promise<void> {
  for (let i = 0; i < ids.length; i += 200) {
    const { error } = await client().from(TABELLA).delete().eq('user_id', userId).in('drive_file_id', ids.slice(i, i + 200))
    if (error) throw new Error(error.message)
  }
}

export async function voceStreaming(userId: string, fileId: string): Promise<VoceStreaming | null> {
  const { data, error } = await client()
    .from(TABELLA)
    .select(COLONNE_VOCE)
    .eq('user_id', userId)
    .eq('drive_file_id', fileId)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return (data as VoceStreaming | null) ?? null
}

// Gli episodi della stessa serie, per sapere qual è il prossimo: il lettore
// non ha bisogno dell'intera videoteca (centinaia di righe a ogni episodio,
// che sul telefono arrivavano dopo che il film era già partito).
// A pagine anche qui: una serie lunga, con le copie dello stesso episodio
// dal Drive di una volta, dalla cartella e da Jellyfin, supera le mille
// righe. Tagliate in silenzio, mancavano proprio le ultime arrivate (quelle
// di Jellyfin), e da South Park S23E4 il «precedente» era S11E5.
export async function episodiDellaSerie(userId: string, tmdbId: number): Promise<VoceStreaming[]> {
  return fetchAllRows<VoceStreaming>((from, to) =>
    client()
      .from(TABELLA)
      .select(COLONNE_VOCE)
      .eq('user_id', userId)
      .eq('media_type', 'tv')
      .eq('tmdb_id', tmdbId)
      .order('drive_file_id', { ascending: true })
      .range(from, to),
  )
}

// Aggiorna solo i campi passati: l'upsert di PostgREST tocca le colonne che
// riceve, così salvare la posizione non cancella l'abbinamento, e viceversa.
// Il database ha rifiutato la richiesta perché la sessione non vale più
// (scaduta, o il login non ha potuto rinnovarla mentre il NAS si riavviava). Non
// è un guasto del singolo file: chi salva in ciclo smette al primo, invece di
// mandare un 401 per ognuno dei file della videoteca (erano migliaia).
export class ErroreSessione extends Error {}

export async function salvaStreaming(
  userId: string,
  fileId: string,
  campi: Partial<Omit<VoceStreaming, 'drive_file_id'>>,
): Promise<void> {
  const { error, status } = await client()
    .from(TABELLA)
    .upsert(
      { user_id: userId, drive_file_id: fileId, ...campi, updated_at: new Date().toISOString() },
      { onConflict: 'user_id,drive_file_id' },
    )
  if (error) throw status === 401 ? new ErroreSessione(error.message) : new Error(error.message)
}

export function abbinamentoDa(item: MediaItem, nome: NomeFilm): Partial<VoceStreaming> {
  const tv = item.mediaType === 'tv'
  return {
    tmdb_id: item.id,
    media_type: item.mediaType,
    titolo: item.title,
    poster_path: item.posterPath,
    // Uno speciale senza numero («S01E13.5») resta stagione 0, episodio null.
    stagione: tv && nome.stagione !== undefined ? nome.stagione : null,
    episodio: tv && nome.stagione !== undefined && nome.episodio !== undefined ? nome.episodio : null,
  }
}

// ── Una copia della posizione sul dispositivo ───────────────────────────────
// Offline (film scaricato, in treno) Supabase non risponde: la posizione resta
// qui e si confronta con quella del server alla prossima apertura, vince la più
// recente. È una comodità del singolo dispositivo: localStorage basta.
const CHIAVE_LOCALE = 'ciak:posizione:'

export function leggiPosizioneLocale(fileId: string): { posizione: number; quando: number } | null {
  try {
    const raw = localStorage.getItem(CHIAVE_LOCALE + fileId)
    if (!raw) return null
    const v = JSON.parse(raw) as { posizione?: unknown; quando?: unknown }
    return typeof v.posizione === 'number' && typeof v.quando === 'number'
      ? { posizione: v.posizione, quando: v.quando }
      : null
  } catch {
    return null
  }
}

export function scriviPosizioneLocale(fileId: string, posizione: number): void {
  try {
    localStorage.setItem(CHIAVE_LOCALE + fileId, JSON.stringify({ posizione, quando: Date.now() }))
  } catch {
    /* storage pieno o negato: resta la copia sul server */
  }
}

// La posizione più recente fra server e dispositivo.
export function posizionePiuRecente(
  server: { posizione: number; updated_at?: string } | null,
  locale: { posizione: number; quando: number } | null,
): number {
  const quandoServer = server?.updated_at ? Date.parse(server.updated_at) : 0
  if (locale && (!server || locale.quando > quandoServer)) return locale.posizione
  return server?.posizione ?? 0
}

// ── «▶ Guarda ora» dalle schede e dalle liste ───────────────────────────────

// Il file da far partire per un titolo dell'archivio: per un film quello
// lasciato a metà (o il primo); per una serie l'episodio chiesto (quello da
// riprendere) o altrimenti il primo non ancora visto, in ordine di stagione ed
// episodio. null se il titolo non ha file nella videoteca.
// Il file di un episodio preciso nella videoteca, se c'è.
export function fileDellEpisodio(righe: VoceStreaming[], tvId: number, stagione: number, episodio: number): VoceStreaming | null {
  return righe.find((r) => r.tmdb_id === tvId && r.media_type === 'tv' && r.stagione === stagione && r.episodio === episodio) ?? null
}

export function fileDaGuardare(
  righe: VoceStreaming[],
  tmdbId: number,
  mediaType: TmdbType,
  episodio?: { stagione: number; episodio: number },
): VoceStreaming | null {
  const suoi = righe.filter((r) => r.tmdb_id === tmdbId && r.media_type === mediaType)
  if (suoi.length === 0) return null
  if (mediaType === 'movie') {
    return suoi.find((r) => !r.visto_il && puntoDiRipresa(r.posizione, r.durata) > 0) ?? suoi[0]
  }
  const numerati = suoi.filter((r) => r.stagione != null && r.episodio != null)
  if (episodio) {
    const esatto = numerati.find((r) => r.stagione === episodio.stagione && r.episodio === episodio.episodio)
    if (esatto) return esatto
  }
  // La stessa scelta di «▶ Continua» nella videoteca: la pagina della serie e
  // la videoteca non devono proporre due episodi diversi. Prima qui vinceva il
  // primo non visto con gli speciali (stagione 0) davanti alla prima stagione.
  const perId = new Map(numerati.map((r) => [r.drive_file_id, r]))
  const episodi: EpisodioVideoteca[] = numerati.map((r) => ({
    id: r.drive_file_id,
    nome: r.nome_file ?? '',
    file: r.nome_file ?? '',
    stagione: r.stagione,
    episodio: r.episodio,
    visto: !!r.visto_il || contaComeVisto(r.posizione, r.durata, r.secondi_visti ?? 0),
    posizione: r.posizione,
    secondiVisti: r.secondi_visti ?? 0,
    durata: r.durata,
    // Quando lo si è visto conta quanto quando lo si è lasciato a metà: è
    // ciò che dice se un episodio iniziato viene prima o dopo (prossimoDaGuardare).
    guardato: [r.posizione > 0 ? r.updated_at : null, r.visto_il].filter((d): d is string => !!d).sort().pop() ?? null,
  }))
  const scelto = prossimoDaGuardare(episodi) ?? ordinaEpisodi(episodi)[0]
  return (scelto && perId.get(scelto.id)) ?? suoi[0]
}

// Gli episodi spuntati nel diario della serie valgono come visti anche qui,
// come in videoteca: altrimenti la scheda della serie proponeva un episodio
// già visto («Guarda S8E14») e la Sala un altro.
export function conDiario(righe: VoceStreaming[], diario: Map<string, string>): VoceStreaming[] {
  return righe.map((r) => {
    if (r.visto_il || r.media_type !== 'tv' || !r.tmdb_id || r.stagione == null || r.episodio == null) return r
    const quando = diario.get(episodioNelDiario(r.tmdb_id, r.stagione, r.episodio))
    return quando ? { ...r, visto_il: quando } : r
  })
}

// Il testo del pulsante: dice cosa succede cliccando.
export function etichettaGuarda(voce: VoceStreaming): string {
  const s = voce.media_type === 'tv' ? sigla(voce) : null
  if (s) return `▶ Guarda ${s}`
  const ripresa = voce.visto_il ? 0 : puntoDiRipresa(voce.posizione, voce.durata)
  return ripresa > 0 ? `▶ Riprendi da ${formattaTempo(ripresa)}` : '▶ Guarda ora'
}
