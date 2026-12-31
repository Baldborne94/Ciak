import { CARTELLA_CIAK, diSistema, titoloVideo, type VideoFile } from './fileVideo'
import { stagioneDaCartella } from './sottotitoli'
import { italianoDaLingue, type EsameFile } from './esameFile'
import { logFailure } from './logFailure'
import { trickplayDa, type Trickplay } from './anteprime'
import { capitoliDa, type Capitolo } from './capitoli'
import { copiabile, SOLO_H264, type Decodifica } from './codecBrowser'

// Il server di casa: Jellyfin, sul PC a cui è attaccato il disco coi film.
// Ciak gli chiede l'elenco dei video e li riproduce da lì, come fa con la cartella:
// la videoteca, il riconoscimento dei titoli, il diario e il punto di ripresa
// non cambiano, perché un video di Jellyfin è un «file» con un id suo
// (`jf-<id di Jellyfin>`) come quelli della cartella (`loc-…`).
//
// Ciak è servito in HTTPS e il browser non lascia una pagina HTTPS parlare con
// un server in HTTP: il server va raggiunto in HTTPS, di solito attraverso
// Tailscale («tailscale serve»), che dà un indirizzo https://…ts.net valido sia
// in casa sia fuori.

const PREFISSO_JELLYFIN = 'jf-'
const CHIAVE = 'ciak:jellyfin'
const CHIAVE_DISPOSITIVO = 'ciak:jellyfin-dispositivo'
// Su questo dispositivo il server di casa è stato scollegato a mano: il
// collegamento salvato nell'account non lo ricollega da solo.
const CHIAVE_QUI_NO = 'ciak:jellyfin-qui-no'
export const EVENTO_JELLYFIN = 'ciak:jellyfin-cambiato'

export interface ConfigJellyfin {
  url: string // senza «/» finale
  token: string
  userId: string
  utente: string
}

export function eJellyfin(fileId: string): boolean {
  return fileId.startsWith(PREFISSO_JELLYFIN)
}

// L'id di Jellyfin dentro quello di Ciak: 32 cifre esadecimali.
export function idJellyfin(fileId: string): string | null {
  const id = fileId.slice(PREFISSO_JELLYFIN.length)
  return eJellyfin(fileId) && /^[0-9a-f]{32}$/i.test(id) ? id : null
}

export function leggiJellyfin(): ConfigJellyfin | null {
  try {
    const c = JSON.parse(localStorage.getItem(CHIAVE) ?? 'null') as Partial<ConfigJellyfin> | null
    return c && c.url && c.token && c.userId ? { url: c.url, token: c.token, userId: c.userId, utente: c.utente ?? '' } : null
  } catch {
    return null
  }
}

export function jellyfinCollegato(): boolean {
  return leggiJellyfin() !== null
}

function avvisa() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENTO_JELLYFIN))
}

export function scollegaJellyfin(): void {
  // Il token si toglie anche dal server, se risponde: scollegare un tablet
  // perso deve valere davvero.
  const config = leggiJellyfin()
  if (config) {
    fetch(`${config.url}/Sessions/Logout`, { method: 'POST', headers: { Authorization: intestazione(config.token) }, keepalive: true }).catch(() => {
      /* server spento: il token resta là, si toglie da Dispositivi */
    })
  }
  try {
    localStorage.removeItem(CHIAVE)
  } catch {
    /* storage negato: non c'era niente da togliere */
  }
  avvisa()
}

// Dimentica il collegamento solo qui, senza toglierlo dal server: lo stesso
// accesso vale sugli altri dispositivi dell'account (vedi serverCasaAccount.ts).
export function dimenticaJellyfin(): void {
  try {
    localStorage.removeItem(CHIAVE)
  } catch {
    /* storage negato: non c'era niente da togliere */
  }
  avvisa()
}

// Un collegamento arrivato da fuori (quello salvato nell'account), col suo id
// di dispositivo: Jellyfin vede un dispositivo «Ciak» solo, comunque si entri.
export function impostaJellyfin(config: ConfigJellyfin, dispositivo: string | null): void {
  localStorage.setItem(CHIAVE, JSON.stringify(config))
  if (dispositivo) localStorage.setItem(CHIAVE_DISPOSITIVO, dispositivo)
  avvisa()
}

export function scollegatoQui(): boolean {
  try {
    return localStorage.getItem(CHIAVE_QUI_NO) === '1'
  } catch {
    return false
  }
}

export function segnaScollegatoQui(si: boolean): void {
  try {
    if (si) localStorage.setItem(CHIAVE_QUI_NO, '1')
    else localStorage.removeItem(CHIAVE_QUI_NO)
  } catch {
    /* pazienza: al prossimo login si ricollega */
  }
}

// Jellyfin vuole sapere chi gli parla: un dispositivo con un id che resta.
export function idDispositivoJellyfin(): string {
  return idDispositivo()
}
function idDispositivo(): string {
  try {
    let id = localStorage.getItem(CHIAVE_DISPOSITIVO)
    if (!id) {
      id = `ciak-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`
      localStorage.setItem(CHIAVE_DISPOSITIVO, id)
    }
    return id
  } catch {
    return 'ciak'
  }
}

function intestazione(token?: string): string {
  const parti = [`Client="Ciak"`, `Device="Ciak"`, `DeviceId="${idDispositivo()}"`, `Version="1.0"`]
  if (token) parti.push(`Token="${token}"`)
  return `MediaBrowser ${parti.join(', ')}`
}

// L'indirizzo come lo scrive una persona («casa.tail1234.ts.net», con o senza
// https, con la barra in fondo): quello che serve a Ciak, o un errore che
// spiega cosa non va.
export function normalizzaIndirizzo(testo: string, paginaHttps: boolean): string {
  let url = testo.trim().replace(/\/+$/, '')
  if (!url) throw new Error('Scrivi l’indirizzo del server.')
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`
  let analizzato: URL
  try {
    analizzato = new URL(url)
  } catch {
    throw new Error('Questo non sembra un indirizzo: deve essere qualcosa come https://pc-di-casa.tuarete.ts.net')
  }
  if (paginaHttps && analizzato.protocol === 'http:') {
    throw new Error(
      'Il browser non lascia Ciak (in HTTPS) parlare con un server in HTTP. Rendi Jellyfin raggiungibile in HTTPS con Tailscale («tailscale serve»): l’indirizzo diventa https://…ts.net.',
    )
  }
  return `${analizzato.origin}${analizzato.pathname.replace(/\/+$/, '')}`
}

export class ErroreJellyfin extends Error {
  // Il token non vale più (password cambiata, dispositivo tolto dal server).
  sessione = false
  // Il codice HTTP di una risposta d'errore, quando il server ha risposto.
  stato: number | null = null
}

async function richiesta<T>(percorso: string, init: RequestInit = {}, config = leggiJellyfin()): Promise<T> {
  if (!config) throw new ErroreJellyfin('Il server di casa non è collegato.')
  let res: Response
  try {
    res = await fetch(`${config.url}${percorso}`, {
      ...init,
      headers: { ...(init.headers ?? {}), Authorization: intestazione(config.token) },
    })
  } catch {
    throw new ErroreJellyfin(
      'Il server di casa non risponde: il PC è acceso, con Jellyfin aperto? Fuori casa serve anche Tailscale acceso su questo dispositivo.',
    )
  }
  if (res.status === 401) {
    const e = new ErroreJellyfin('Il server di casa non riconosce più questo dispositivo: ricollegalo.')
    e.sessione = true
    throw e
  }
  if (!res.ok) {
    const e = new ErroreJellyfin(`Il server di casa ha risposto con un errore (HTTP ${res.status}).`)
    e.stato = res.status
    throw e
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

// Utente e password si scrivono una volta: a Ciak resta solo il token che
// Jellyfin gli dà, che si toglie dal server quando si vuole. Chi lo chiama lo
// salva anche nell'account (vedi serverCasaAccount.ts), e gli altri
// dispositivi lo trovano lì.
export async function collegaJellyfin(indirizzo: string, utente: string, password: string): Promise<ConfigJellyfin> {
  const url = normalizzaIndirizzo(indirizzo, typeof location !== 'undefined' && location.protocol === 'https:')
  let res: Response
  try {
    res = await fetch(`${url}/Users/AuthenticateByName`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: intestazione() },
      body: JSON.stringify({ Username: utente, Pw: password }),
    })
  } catch {
    throw new ErroreJellyfin(
      'Non riesco a raggiungere il server. Controlla l’indirizzo, che il PC sia acceso con Jellyfin aperto e, se non sei a casa, che Tailscale sia acceso anche qui.',
    )
  }
  if (res.status === 401) throw new ErroreJellyfin('Utente o password sbagliati.')
  if (!res.ok) throw new ErroreJellyfin(`Il server ha risposto con un errore (HTTP ${res.status}).`)
  const dati = (await res.json()) as { AccessToken?: string; User?: { Id?: string; Name?: string } }
  if (!dati.AccessToken || !dati.User?.Id) throw new ErroreJellyfin('Il server non ha dato l’accesso: è davvero Jellyfin?')
  const config: ConfigJellyfin = { url, token: dati.AccessToken, userId: dati.User.Id, utente: dati.User.Name ?? utente }
  try {
    localStorage.setItem(CHIAVE, JSON.stringify(config))
    localStorage.removeItem(CHIAVE_QUI_NO)
  } catch {
    throw new ErroreJellyfin('Il browser non lascia salvare il collegamento (spazio pieno o navigazione privata).')
  }
  avvisa()
  return config
}

// ── L'elenco ────────────────────────────────────────────────────────────────

export interface LibreriaGrezza {
  Name: string
  Locations?: string[]
}

export interface ElementoGrezzo {
  Id: string
  Type: string
  Name?: string
  Path?: string
  DateCreated?: string
  ProductionYear?: number
  // Quanti file ha: più di uno quando Jellyfin li tiene come versioni dello
  // stesso film (vedi espandiVersioni).
  MediaSourceCount?: number
  // Quanto dura, in tick da 100 ns (c'è sempre, senza chiederlo nei Fields).
  RunTimeTicks?: number
}

// Jellyfin tiene come «versioni» dello stesso film i file di una cartella che
// si chiamano come lei seguiti da « - qualcosa»: «Memories (1995) - 01 -
// Magnetic Rose.mkv», «- 02 - Stink Bomb»… Nell'elenco dei film ne dà uno
// solo, e le altre parti di Memories sparivano. Ogni versione è un video suo,
// con l'id della sua sorgente (che Jellyfin apre come un elemento).
export function espandiVersioni(elementi: ElementoGrezzo[], sorgenti: Map<string, { Id: string; Path?: string }[]>): ElementoGrezzo[] {
  return elementi.flatMap((e) => {
    const sue = sorgenti.get(e.Id)
    if (!sue || sue.length < 2) return [e]
    return sue.map((s) => ({ ...e, Id: s.Id, Path: s.Path ?? e.Path }))
  })
}

const parti = (percorso: string) => percorso.split(/[\\/]+/).filter(Boolean)
const uguale = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'accent' }) === 0

// Un video di Jellyfin come un file della videoteca di Ciak. Le cartelle sono
// quelle del disco, uguali a quelle della cartella collegata: la categoria (FILM,
// SERIE TV…) è la cartella della libreria, o la prima sotto «Ciak» se la
// libreria è la cartella Ciak intera; poi la cartella del film o della
// stagione, e sopra la stagione la serie.
export function videoDaJellyfin(elementi: ElementoGrezzo[], librerie: LibreriaGrezza[]): VideoFile[] {
  const radici = librerie.flatMap((l) => (l.Locations ?? []).map((p) => parti(p)))
  const video: VideoFile[] = []
  for (const e of elementi) {
    if (!e.Path || !/^[0-9a-f]{32}$/i.test(e.Id)) continue
    const tutto = parti(e.Path)
    const nome = tutto[tutto.length - 1]
    // Il cestino del NAS (#recycle) e le altre cartelle di sistema: i film
    // cancellati, doppioni di quelli rimasti.
    if (tutto.some(diSistema)) continue
    // La radice più lunga che lo contiene: librerie una dentro l'altra.
    const radice = radici
      .filter((r) => r.length < tutto.length && r.every((p, i) => uguale(p, tutto[i])))
      .sort((a, b) => b.length - a.length)[0]
    let cartelle = radice ? tutto.slice(radice.length, -1) : tutto.slice(-2, -1)
    // Il nome come sta nel percorso del file: la libreria può averlo scritto
    // con le maiuscole diverse.
    let categoria: string | null = radice ? tutto[radice.length - 1] : null
    if (categoria && uguale(categoria, CARTELLA_CIAK)) {
      categoria = cartelle[0] ?? null
      cartelle = cartelle.slice(1)
    }
    const cartella = cartelle.length > 0 ? cartelle[cartelle.length - 1] : null
    const sopra = cartelle.length > 1 ? cartelle[cartelle.length - 2] : null
    const estensione = /\.([a-z0-9]+)$/i.exec(nome)?.[1]?.toLowerCase() ?? 'mp4'
    video.push({
      id: `${PREFISSO_JELLYFIN}${e.Id.toLowerCase()}`,
      name: nome,
      size: null,
      mimeType: `video/${estensione}`,
      cartella,
      serie: cartella && stagioneDaCartella(cartella) !== null ? sopra : null,
      // Come dalla cartella collegata: senza, gli extra di un film in una
      // cartella che Jellyfin non riconosce come extra non si nascondevano.
      sopra,
      categoria,
      aggiunto: e.DateCreated ?? null,
      ...(e.ProductionYear ? { annoProduzione: e.ProductionYear } : {}),
      // La durata: il peso Jellyfin non lo dice, e senza un promo di dieci
      // secondi passava per un film (vedi senzaExtra).
      ...(e.RunTimeTicks ? { durata: Math.round(e.RunTimeTicks / 1e7) } : {}),
    })
  }
  return video
}

export async function elencaVideoJellyfin(): Promise<VideoFile[]> {
  const config = leggiJellyfin()
  if (!config) return []
  // Le librerie le può leggere solo un amministratore: senza, le cartelle si
  // ricavano dal solo percorso del file.
  const librerie = await richiesta<LibreriaGrezza[]>('/Library/VirtualFolders', {}, config).catch((e: unknown) => {
    if (e instanceof ErroreJellyfin && e.sessione) throw e
    return [] as LibreriaGrezza[]
  })
  const { Items } = await richiesta<{ Items: ElementoGrezzo[] }>(
    `/Items?userId=${config.userId}&Recursive=true&IncludeItemTypes=Movie,Episode,Video&Fields=Path,DateCreated,MediaSourceCount&EnableImages=false&EnableUserData=false`,
    {},
    config,
  )
  // Le versioni si chiedono solo per chi ne ha: sono pochi film.
  const conVersioni = (Items ?? []).filter((e) => (e.MediaSourceCount ?? 1) > 1)
  const sorgenti = new Map<string, { Id: string; Path?: string }[]>()
  let falliti = 0
  let ultimo: unknown = null
  for (const e of conVersioni) {
    const item = await richiesta<{ MediaSources?: { Id: string; Path?: string }[] }>(`/Users/${config.userId}/Items/${e.Id}`, {}, config).catch((err: unknown) => {
      if (err instanceof ErroreJellyfin && err.sessione) throw err
      // Senza, resta la versione principale: si dice una volta, col totale.
      falliti++
      ultimo = err
      return { MediaSources: [] }
    })
    sorgenti.set(e.Id, item.MediaSources ?? [])
  }
  if (falliti > 0) logFailure('Versioni dei film del server di casa')(new Error(`${falliti} film su ${conVersioni.length}: ${String(ultimo)}`))
  return videoDaJellyfin(espandiVersioni(Items ?? [], sorgenti), librerie)
}

// ── La scansione ────────────────────────────────────────────────────────────

interface CompitoGrezzo {
  Key: string
  State: string
  CurrentProgressPercentage?: number
  LastExecutionResult?: { EndTimeUtc?: string }
}

export type EsitoScansione = 'fatta' | 'non-permessa' | 'ancora-in-corso'

// «Aggiorna» col server di casa: Jellyfin cerca i file nuovi nelle librerie, e
// solo dopo Ciak rilegge l'elenco. Senza, una serie appena scaricata sul NAS
// non compariva finché Jellyfin non se ne accorgeva da solo, e si doveva
// aprire Jellyfin per scansionare a mano.
//
// La scansione è un compito di Jellyfin che gira per conto suo: si guarda
// ogni `intervallo` finché non torna fermo. Una libreria piccola finisce prima
// del primo sguardo (lo dice l'ora di fine); un compito che non si vede
// partire dopo qualche sguardo si dà per fatto. Chiederla vuole un
// amministratore: per un altro utente si rilegge l'elenco e basta.
export async function scansionaCasa(
  onAvanzamento: (percentuale: number | null) => void,
  { attendi = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)), intervallo = 2000, volte = 90 } = {},
): Promise<EsitoScansione> {
  const inizio = Date.now()
  try {
    await richiesta('/Library/Refresh', { method: 'POST' })
  } catch (e) {
    if (e instanceof ErroreJellyfin && e.stato === 403) return 'non-permessa'
    throw e
  }
  let vistaPartire = false
  for (let i = 0; i < volte; i++) {
    const compito = (await richiesta<CompitoGrezzo[]>('/ScheduledTasks')).find((c) => c.Key === 'RefreshLibrary')
    if (!compito) return 'fatta'
    if (compito.State === 'Running') {
      vistaPartire = true
      onAvanzamento(compito.CurrentProgressPercentage ?? null)
    } else {
      const fine = Date.parse(compito.LastExecutionResult?.EndTimeUtc ?? '')
      // Cinque secondi di margine: l'orologio del NAS e quello del tablet
      // non sono mai identici.
      if (vistaPartire || fine >= inizio - 5000 || i >= 2) return 'fatta'
    }
    await attendi(intervallo)
  }
  return 'ancora-in-corso'
}

// ── Il lettore ──────────────────────────────────────────────────────────────

export interface TracciaAudioJellyfin {
  indice: number // l'Index di Jellyfin, da passare come AudioStreamIndex
  lingua: string | null
  titolo: string
  codec: string
  esterno: boolean // un file accanto al video (Film.audio-2.m4a), non dentro
}

export interface SottotitoloJellyfin {
  indice: number
  lingua: string | null
  titolo: string
  esterno: boolean
  // Solo le scritte in lingua straniera (cartelli, dialoghi in un'altra lingua).
  forzato: boolean
}

// I sottotitoli da chiedere a Jellyfin: tutti quelli in italiano e in inglese
// (al più quattro per lingua), uno in un'altra lingua solo se mancano tutti e
// due. Tutti, non uno per lingua: spesso non hanno nome (Chernobyl: tre
// «eng» dentro l'MP4) e quale sia quello completo lo dice solo il contenuto
// (qualitaSottotitoli.ts). Non costa di più: Jellyfin li estrae dal file in
// una lettura sola. Le altre lingue no: Interstellar IMAX, con una dozzina di
// tracce, teneva il lettore su «Cerco i sottotitoli…» per mezz'ora. Prima il
// file accanto al video, che si legge subito; i forzati per ultimi.
const PER_LINGUA = 4

export function sottotitoliDaChiedere(tutti: SottotitoloJellyfin[]): SottotitoloJellyfin[] {
  const codice = (l: string | null) => (l === 'ita' || l === 'it' ? 'it' : l === 'eng' || l === 'en' ? 'en' : null)
  const ordinati = (candidati: SottotitoloJellyfin[]) =>
    [...candidati].sort((a, b) => Number(a.forzato) - Number(b.forzato) || Number(b.esterno) - Number(a.esterno))
  const scelti = (['it', 'en'] as const).flatMap((l) => ordinati(tutti.filter((x) => codice(x.lingua) === l)).slice(0, PER_LINGUA))
  if (scelti.length > 0) return scelti
  const altro = ordinati(tutti)[0]
  return altro ? [altro] : []
}

export interface InfoJellyfin {
  nome: string
  // Le cartelle del file, come quelle della cartella: per cercare i sottotitoli
  // online e per il titolo quando il video non è ancora riconosciuto.
  cartella: string | null
  serie: string | null
  dimensione: number | null
  sorgente: string // l'id della MediaSource
  contenitore: string
  // `bitrate` in bit al secondo, quando Jellyfin lo sa.
  // `gamma` è il `VideoRangeType` di Jellyfin (SDR, HDR10, DOVI…).
  // `altezza` serve a dire la misura giusta di un 4:3 (1440×1080 è un 1080p).
  video: { codec: string; profondita: number | null; bitrate: number | null; larghezza?: number | null; altezza?: number | null; gamma?: string | null; fotogrammi?: number | null } | null
  audio: TracciaAudioJellyfin[]
  sottotitoli: SottotitoloJellyfin[]
  pgs?: { indice: number; lingua: string | null; forzato: boolean }[]
  // Le miniature per la barra del tempo, se Jellyfin le ha preparate.
  anteprime?: Trickplay | null
  // I capitoli del file, quelli veri (vedi capitoli.ts).
  capitoli?: Capitolo[]
}

interface StreamGrezzo {
  Index: number
  BitRate?: number
  Type: string
  Codec?: string
  Language?: string
  Title?: string
  DisplayTitle?: string
  IsDefault?: boolean
  IsExternal?: boolean
  IsTextSubtitleStream?: boolean
  IsForced?: boolean
  BitDepth?: number
  Width?: number
  Height?: number
  VideoRangeType?: string
  // Fotogrammi al secondo: quello vero e la media (Jellyfin dà l'uno o l'altro).
  RealFrameRate?: number
  AverageFrameRate?: number
}

interface SorgenteGrezza {
  Id: string
  Path?: string
  Container?: string
  Size?: number
  MediaStreams?: StreamGrezzo[]
}

const lingua = (l?: string) => (l && l !== 'und' ? l.toLowerCase() : null)

export function infoDaSorgente(s: SorgenteGrezza): InfoJellyfin {
  const flussi = s.MediaStreams ?? []
  const v = flussi.find((f) => f.Type === 'Video')
  const audio = flussi
    .filter((f) => f.Type === 'Audio')
    // Prima quelle dentro il file, nell'ordine del file: la prima è quella che
    // si sente senza scegliere niente.
    .sort((a, b) => Number(!!a.IsExternal) - Number(!!b.IsExternal) || a.Index - b.Index)
    .map((f) => ({ indice: f.Index, lingua: lingua(f.Language), titolo: f.Title ?? '', codec: (f.Codec ?? '').toLowerCase(), esterno: !!f.IsExternal }))
  const cartelle = parti(s.Path ?? '').slice(0, -1)
  const cartella = cartelle[cartelle.length - 1] ?? null
  return {
    nome: parti(s.Path ?? '').pop() ?? '',
    cartella,
    serie: cartella && stagioneDaCartella(cartella) !== null ? (cartelle[cartelle.length - 2] ?? null) : null,
    dimensione: s.Size ?? null,
    sorgente: s.Id,
    contenitore: (s.Container ?? '').toLowerCase(),
    video: v
      ? { codec: (v.Codec ?? '').toLowerCase(), profondita: v.BitDepth ?? null, bitrate: v.BitRate ?? null, larghezza: v.Width ?? null, altezza: v.Height ?? null, gamma: v.VideoRangeType ?? null, fotogrammi: v.RealFrameRate ?? v.AverageFrameRate ?? null }
      : null,
    audio,
    // Le immagini Blu-ray restano separate dalle tracce da scaricare in WebVTT.
    pgs: flussi
      .filter((f) => f.Type === 'Subtitle' && !f.IsTextSubtitleStream && /^(hdmv_pgs_subtitle|pgssub|pgs)$/i.test(f.Codec ?? ''))
      .map((f) => ({ indice: f.Index, lingua: lingua(f.Language), forzato: !!f.IsForced })),
    sottotitoli: flussi
      .filter((f) => f.Type === 'Subtitle' && f.IsTextSubtitleStream)
      .map((f) => ({
        indice: f.Index,
        lingua: lingua(f.Language),
        titolo: f.Title ?? f.DisplayTitle ?? '',
        esterno: !!f.IsExternal,
        // Il segno nel file (o nel nome del .srt accanto) vale quanto il titolo:
        // una traccia «English» segnata forzata, accanto al video, vinceva
        // sull'inglese intero e mostrava solo i cartelli (Chernobyl).
        forzato: !!f.IsForced || /forced|forzat/i.test(`${f.Title ?? ''} ${f.DisplayTitle ?? ''}`),
      })),
  }
}

// Per la pagina «Salute della videoteca»: ogni video del server, rotto se
// Jellyfin non ne legge nessuna traccia video (un file scaricato a metà), e se
// ha sottotitoli italiani di testo, dentro il file o accanto (quelli a
// immagini Ciak non li mostra). Una richiesta sola, coi flussi di tutti.
export function esameDaElemento(e: { Id: string; MediaStreams?: StreamGrezzo[] }): EsameFile {
  const flussi = e.MediaStreams ?? []
  const sottotitoli = flussi.filter((f) => f.Type === 'Subtitle' && f.IsTextSubtitleStream)
  return {
    id: `${PREFISSO_JELLYFIN}${e.Id}`,
    rotto: !flussi.some((f) => f.Type === 'Video'),
    // Una traccia senza lingua non dice niente: «non si sa».
    italiano: italianoDaLingue(sottotitoli.map((f) => lingua(f.Language))),
  }
}

export async function esaminaCasa(): Promise<EsameFile[]> {
  const config = leggiJellyfin()
  if (!config) return []
  const { Items } = await richiesta<{ Items?: (ElementoGrezzo & { MediaStreams?: StreamGrezzo[] })[] }>(
    `/Items?userId=${config.userId}&Recursive=true&IncludeItemTypes=Movie,Episode,Video&Fields=MediaStreams&EnableImages=false&EnableUserData=false`,
    {},
    config,
  )
  return (Items ?? []).map(esameDaElemento)
}

// Per l'indice dei dialoghi: il sottotitolo di testo ACCANTO al file di un
// video del server (italiano, poi inglese, poi un altro), col titolo da
// mostrare. Quelli dentro il file no: per estrarli Jellyfin legge il film
// intero, e su una libreria intera il PC lavorerebbe per ore; entrano
// nell'indice quando si guarda il video.
export interface SottotitoloCasa {
  id: string // il fileId del lettore
  titolo: string
  lingua: string | null
  url: string
}

type ElementoConFlussi = ElementoGrezzo & { MediaStreams?: StreamGrezzo[]; SeriesName?: string; ParentIndexNumber?: number; IndexNumber?: number }

export function sottotitoloEsternoDa(e: ElementoConFlussi, config: Pick<ConfigJellyfin, 'url' | 'token'>): SottotitoloCasa | null {
  const esterni = (e.MediaStreams ?? []).filter((f) => f.Type === 'Subtitle' && f.IsTextSubtitleStream && f.IsExternal)
  const ordine = (l: string | null) => (l === 'ita' || l === 'it' ? 0 : l === 'eng' || l === 'en' ? 1 : 2)
  const [scelto] = [...esterni].sort((a, b) => ordine(lingua(a.Language)) - ordine(lingua(b.Language)))
  if (!scelto) return null
  const episodio = e.Type === 'Episode' && e.SeriesName && e.ParentIndexNumber != null && e.IndexNumber != null
  return {
    id: `${PREFISSO_JELLYFIN}${e.Id}`,
    titolo: episodio ? `${e.SeriesName} · S${e.ParentIndexNumber}E${e.IndexNumber}` : (e.Name ?? e.Id),
    lingua: lingua(scelto.Language),
    url: `${config.url}/Videos/${e.Id}/${e.Id}/Subtitles/${scelto.Index}/0/Stream.vtt?${conChiave(config.token)}`,
  }
}

export async function sottotitoliEsterniCasa(): Promise<SottotitoloCasa[]> {
  const config = leggiJellyfin()
  if (!config) return []
  const { Items } = await richiesta<{ Items?: ElementoConFlussi[] }>(
    `/Items?userId=${config.userId}&Recursive=true&IncludeItemTypes=Movie,Episode,Video&Fields=MediaStreams&EnableImages=false&EnableUserData=false`,
    {},
    config,
  )
  return (Items ?? []).flatMap((e) => sottotitoloEsternoDa(e, config) ?? [])
}

export async function infoVideoJellyfin(fileId: string): Promise<InfoJellyfin> {
  const config = leggiJellyfin()
  const id = idJellyfin(fileId)
  if (!config || !id) throw new ErroreJellyfin('Il server di casa non è collegato.')
  // Il singolo elemento arriva con tutti i campi, anche le anteprime
  // (`Trickplay`, per sorgente): non serve chiederle.
  const item = await richiesta<{ MediaSources?: SorgenteGrezza[]; Trickplay?: Parameters<typeof trickplayDa>[0]; Chapters?: Parameters<typeof capitoliDa>[0] }>(
    `/Users/${config.userId}/Items/${id}`,
    {},
    config,
  )
  // Di un film con più versioni (le parti di Memories), proprio quella scelta.
  const sorgente = item.MediaSources?.find((s) => s.Id.toLowerCase() === id.toLowerCase()) ?? item.MediaSources?.[0]
  if (!sorgente) throw new ErroreJellyfin('Il server non trova più questo video.')
  const info = {
    ...infoDaSorgente(sorgente),
    anteprime: trickplayDa(item.Trickplay, sorgente.Id, config.url, conChiave(config.token)),
    capitoli: capitoliDa(item.Chapters),
  }
  if (fileIllegibile(info)) {
    throw new ErroreJellyfin(
      `Jellyfin non riesce a leggere «${info.nome}»: il file è incompleto o rovinato, di solito un download non finito. ` +
        'Ricontrolla il torrent («Forza ricontrollo» in qBittorrent), lascialo arrivare al 100% e poi tocca «🔄 Aggiorna».',
    )
  }
  return info
}

// Un file in cui Jellyfin non ha trovato né video né audio: ffprobe non l'ha
// saputo leggere («streams and format are both null»). Succede coi torrent
// non finiti, che qBittorrent crea subito alla dimensione piena e riempie a
// pezzi: l'inizio ancora a zeri e nessuno sa cosa ci sia dentro. Chiederne
// la conversione fallisce sempre allo stesso modo, con un errore che non
// dice niente: meglio dirlo subito, e dire cosa fare.
export function fileIllegibile(info: InfoJellyfin): boolean {
  return !info.video && info.audio.every((a) => a.esterno)
}

// La traccia che si sente senza scegliere: il browser suona la prima dentro
// il file. Jellyfin segna «predefinite» anche quelle accanto, che invece non
// partono da sole.
export function tracciaPredefinita(info: InfoJellyfin): TracciaAudioJellyfin | undefined {
  return info.audio.find((a) => !a.esterno) ?? info.audio[0]
}

// Il file così com'è, quando il browser lo sa leggere: MP4 con video H.264 a
// 8 bit (o WebM) e audio AAC/MP3/Opus. Il resto (MKV, HEVC, Dolby) Jellyfin lo
// converte al volo (`flussoHls`).
export function riproducibileDirettamente(info: InfoJellyfin): boolean {
  const contenitori = info.contenitore.split(',')
  const mp4 = contenitori.some((c) => ['mp4', 'm4v', 'mov'].includes(c))
  const webm = contenitori.includes('webm')
  const video = info.video
  const videoOk = !!video && ((mp4 && video.codec === 'h264' && (video.profondita ?? 8) <= 8) || (webm && ['vp8', 'vp9', 'av1'].includes(video.codec)))
  const audio = tracciaPredefinita(info)
  const audioOk = !audio || ['aac', 'mp3', 'opus', 'vorbis', 'flac'].includes(audio.codec)
  return videoOk && audioOk
}

// Le copertine dei video di YouTube dal server di casa: l'immagine che
// Jellyfin ha per ognuno (la miniatura incorporata da yt-dlp, o un fotogramma
// che estrae da sé). Si chiede quali ce l'hanno, a gruppi, invece di provare
// l'indirizzo di ognuno: un video senza immagine sarebbe un 404 in console.
// Il `tag` cambia quando l'immagine cambia, così il browser la tiene in cache.
const COPERTINE_PER_RICHIESTA = 100
export async function copertineJellyfin(fileIds: string[], config = leggiJellyfin()): Promise<Map<string, string>> {
  const copertine = new Map<string, string>()
  if (!config) return copertine
  const ids = fileIds.map(idJellyfin).filter((id): id is string => !!id)
  for (let i = 0; i < ids.length; i += COPERTINE_PER_RICHIESTA) {
    const gruppo = ids.slice(i, i + COPERTINE_PER_RICHIESTA)
    const { Items } = await richiesta<{ Items?: { Id: string; ImageTags?: { Primary?: string } }[] }>(
      `/Items?userId=${config.userId}&Ids=${gruppo.join(',')}&EnableImageTypes=Primary&ImageTypeLimit=1&EnableUserData=false`,
      {},
      config,
    )
    for (const e of Items ?? []) {
      const tag = e.ImageTags?.Primary
      if (!tag) continue
      const q = new URLSearchParams({ tag, fillHeight: '450', quality: '90', ...chiaveJellyfin(config.token) })
      copertine.set(`${PREFISSO_JELLYFIN}${e.Id.toLowerCase()}`, `${config.url}/Items/${e.Id}/Images/Primary?${q.toString()}`)
    }
  }
  return copertine
}

// Il token negli indirizzi che il browser apre da sé (<video>, hls.js), dove
// non si può mettere un'intestazione. Jellyfin 10.11 non accetta più
// `api_key` (l'«autorizzazione legacy», spenta di serie): il video tornava
// 401 mentre le informazioni, chieste con l'intestazione, arrivavano, e non
// partiva più niente. `ApiKey` vale dalla 10.10; `api_key` resta per i
// server più vecchi, che non conoscono l'altro.
export function chiaveJellyfin(token: string): Record<string, string> {
  return { ApiKey: token, api_key: token }
}

const conChiave = (token: string) => new URLSearchParams(chiaveJellyfin(token)).toString()

export function flussoDiretto(fileId: string, config = leggiJellyfin()): string {
  const id = idJellyfin(fileId)
  if (!config || !id) return ''
  return `${config.url}/Videos/${id}/stream?static=true&${conChiave(config.token)}`
}

// Il video convertito da Jellyfin in HLS (pezzi da 6 secondi), con la lingua
// scelta: il video si copia quando è già H.264, l'audio diventa AAC stereo.
// La qualità della conversione. Senza un bitrate chiesto Jellyfin sceglie da
// sé, e un AVI XviD di Samurai Jack ricompresso in H.264 si vedeva peggio che
// in VLC, con le linee nere sporche. Il lettore di Jellyfin lo chiede sempre:
// almeno 4 Mbps (ricomprimere costa sempre qualcosa), una volta e mezza quello
// del file, il doppio da un formato moderno (HEVC, VP9, AV1: l'H.264 vuole
// quasi il doppio dei bit per la stessa immagine), al più 20 Mbps, per non
// soffocare la rete fuori casa. In alta definizione il minimo è più alto, e
// a 60 fotogrammi una volta e mezza ancora: un walkthrough di YouTube in VP9
// a 1080p60 (4 Mbps) diventava un H.264 da 6, impastato a ogni movimento.
//
// Convertendo in 4K (`in4k`, vedi `convertitoIn4k`) i numeri cambiano: quattro
// volte i pixel, quattro volte il minimo, e un tetto di 40 Mbps. Il tetto non
// è solo qualità: quando il bitrate chiesto è sotto quello del file, Jellyfin
// sceglie da sé anche la misura (`ResolutionNormalizer`), e sotto i 28 Mbps
// «da 30 fotogrammi» un 4K lo rimpicciolisce a 1440p. 40 Mbps bastano fino a
// 60 fotogrammi al secondo; senza bitrate noto si chiede il tetto, per lo
// stesso motivo.
const TETTO_4K = 40_000_000
export function bitrateConversione(info: InfoJellyfin, in4k = false): number {
  const origine = info.video?.bitrate
  if (convertitoIn4k(info, in4k)) return origine ? Math.min(TETTO_4K, Math.max(16_000_000, Math.round(origine * 1.5))) : TETTO_4K
  const v = info.video
  const alta = (v?.larghezza ?? 0) >= 1700 || (v?.altezza ?? 0) >= 900
  const fluido = (v?.fotogrammi ?? 0) > 40 ? 1.5 : 1
  const minimo = (alta ? 8_000_000 : 4_000_000) * fluido
  if (!origine) return Math.max(8_000_000, minimo)
  const fattore = ['hevc', 'vp9', 'av1'].includes(v?.codec ?? '') ? 2 : 1.5
  return Math.min(20_000_000, Math.max(minimo, Math.round(origine * fattore)))
}

// Il bitrate da chiedere. Jellyfin copia il video solo se il suo bitrate sta
// entro quello chiesto: un Blu-ray da 30 Mbps, col tetto di 20, si
// riconvertiva da capo anche essendo già H.264, e la CPU del NAS non teneva il
// passo. Quando il video si copia, il tetto è il file stesso (la rete lo
// porta comunque com'è). «Converti in 4K» vale solo convertendo: per ciò che
// si copia la richiesta resta quella di sempre.
export function bitratePerFlusso(info: InfoJellyfin, copia: boolean, in4k = false): number {
  return copia ? Math.max(bitrateConversione(info), info.video?.bitrate ?? 0) : bitrateConversione(info, in4k)
}

// Oltre il Full HD, convertire costa quattro volte tanto: un 4K che il
// browser non decodifica si converte a 1080p, che il NAS regge.
const LARGHEZZA_CONVERSIONE = 1920

// Con «Converti in 4K» accesa (vedi conversione4k.ts) un file sopra il Full
// HD si converte alla sua misura: lo regge solo un NAS con l'accelerazione
// hardware. Sotto il Full HD la scelta non cambia niente.
export function convertitoIn4k(info: InfoJellyfin, in4k: boolean): boolean {
  return in4k && (info.video?.larghezza ?? 0) > LARGHEZZA_CONVERSIONE
}

// Come Jellyfin deve trattare il video: copiarlo (i codec che il browser
// decodifica, dopo l'H.264 che resta quello in cui convertire: Jellyfin
// converte nel primo, copia se il file è in uno qualunque) o convertirlo,
// al più in Full HD; con `in4k` (la scelta del dispositivo: la legge chi
// chiama, qui non si tocca localStorage) alla misura del file, al più 4K.
export function parametriVideo(info: InfoJellyfin, dec: Decodifica, in4k = false, forzaConversione = false): Record<string, string> {
  const copia = !forzaConversione && copiabile(info.video, dec)
  const codec = ['h264', ...(dec.hevc ? ['hevc'] : []), ...(dec.av1 ? ['av1'] : [])]
  const p: Record<string, string> = {
    VideoCodec: copia ? codec.join(',') : 'h264',
    VideoBitrate: String(bitratePerFlusso(info, copia, in4k)),
    // L'H.264 a 10 bit nessun browser lo decodifica: si converte.
    'h264-videobitdepth': '8',
  }
  if (dec.hevc) p['hevc-videobitdepth'] = dec.hevc10 ? '10' : '8'
  if (!copia && (info.video?.larghezza ?? 0) > LARGHEZZA_CONVERSIONE) {
    // Il tetto del 4K si scrive comunque: con una misura chiesta Jellyfin non
    // la sceglie da sé dal bitrate, e un file più largo (8K) scende a 4K.
    const in4kDavvero = convertitoIn4k(info, in4k)
    p.MaxWidth = in4kDavvero ? '3840' : String(LARGHEZZA_CONVERSIONE)
    p.MaxHeight = in4kDavvero ? '2160' : '1080'
  }
  return p
}

export function flussoHls(fileId: string, info: InfoJellyfin, audio: number | null, sessione: string, config = leggiJellyfin(), dec: Decodifica = SOLO_H264, in4k = false, pgs: number | null = null, fullHd = false): string {
  const id = idJellyfin(fileId)
  if (!config || !id) return ''
  const p = new URLSearchParams({
    MediaSourceId: info.sorgente,
    ...chiaveJellyfin(config.token),
    PlaySessionId: sessione,
    ...parametriVideo(info, dec, in4k && !fullHd, pgs !== null || fullHd),
    AudioCodec: 'aac',
    TranscodingMaxAudioChannels: '2',
    SegmentContainer: 'mp4',
    MinSegments: '1',
    BreakOnNonKeyFrames: 'true',
    allowVideoStreamCopy: String(pgs === null && !fullHd),
    ...(pgs === null ? {} : { SubtitleStreamIndex: String(pgs), SubtitleMethod: 'Encode' }),
    allowAudioStreamCopy: 'true',
  })
  if (audio !== null) p.set('AudioStreamIndex', String(audio))
  return `${config.url}/Videos/${id}/master.m3u8?${p.toString()}`
}

// La qualità ridotta, per quando la rete non tiene il passo (vedi
// useConnessioneLenta): al più 720p e 3 Mbps. Il video si ricomprime sempre,
// anche quando è già H.264 (copiarlo vorrebbe dire lo stesso peso di prima).
export const BITRATE_RIDOTTO = 3_000_000

export function flussoHlsRidotto(fileId: string, info: InfoJellyfin, audio: number | null, sessione: string, config = leggiJellyfin(), pgs: number | null = null): string {
  const pieno = flussoHls(fileId, info, audio, sessione, config, SOLO_H264, false, pgs)
  if (!pieno) return ''
  const url = new URL(pieno)
  url.searchParams.set('VideoBitrate', String(Math.min(bitrateConversione(info), BITRATE_RIDOTTO)))
  url.searchParams.set('MaxWidth', '1280')
  url.searchParams.set('MaxHeight', '720')
  url.searchParams.set('allowVideoStreamCopy', 'false')
  return url.toString()
}

// Il video convertito da Jellyfin in un MP4 solo, da scaricare (vedi
// copiaDaCasa): come l'HLS, ma tutto di fila invece che a pezzi da 6 secondi,
// perché la copia in Ciak è un file che il <video> legge senza hls.js.
export function flussoMp4(fileId: string, info: InfoJellyfin, audio: number | null, sessione: string, config = leggiJellyfin()): string {
  const id = idJellyfin(fileId)
  if (!config || !id) return ''
  const p = new URLSearchParams({
    MediaSourceId: info.sorgente,
    ...chiaveJellyfin(config.token),
    PlaySessionId: sessione,
    DeviceId: idDispositivo(),
    Container: 'mp4',
    VideoCodec: 'h264',
    VideoBitrate: String(bitratePerFlusso(info, copiabile(info.video, SOLO_H264))),
    'h264-videobitdepth': '8',
    AudioCodec: 'aac',
    TranscodingMaxAudioChannels: '2',
    allowVideoStreamCopy: 'true',
    allowAudioStreamCopy: 'true',
  })
  if (audio !== null) p.set('AudioStreamIndex', String(audio))
  return `${config.url}/Videos/${id}/stream.mp4?${p.toString()}`
}

export function sottotitoloJellyfin(fileId: string, info: InfoJellyfin, indice: number, config = leggiJellyfin()): string {
  const id = idJellyfin(fileId)
  if (!config || !id) return ''
  return `${config.url}/Videos/${id}/${info.sorgente}/Subtitles/${indice}/0/Stream.vtt?${conChiave(config.token)}`
}

// I video della cartella e quelli del server di casa in un elenco solo. Lo
// stesso file può stare in tutti e due i posti (il disco letto da Jellyfin e
// collegato anche come cartella): vale la copia di casa, e l'altra non si
// ripete.
export function unisciFonti(cartella: VideoFile[], casa: VideoFile[]): VideoFile[] {
  if (casa.length === 0) return cartella
  const chiave = (v: VideoFile) => v.name.toLowerCase()
  const aCasa = new Set(casa.map(chiave))
  return [...cartella.filter((v) => !aCasa.has(chiave(v))), ...casa].sort((a, b) =>
    titoloVideo(a).localeCompare(titoloVideo(b), 'it', { numeric: true }),
  )
}

// Una conversione al volo che non serve più (il lettore chiuso, la lingua
// cambiata) si ferma: altrimenti il PC continua a lavorare per niente finché
// Jellyfin non se ne accorge da solo.
export function fermaConversione(sessione: string): void {
  const config = leggiJellyfin()
  if (!config) return
  const p = new URLSearchParams({ deviceId: idDispositivo(), playSessionId: sessione })
  fetch(`${config.url}/Videos/ActiveEncodings?${p.toString()}`, { method: 'DELETE', headers: { Authorization: intestazione(config.token) }, keepalive: true }).catch(
    () => {
      /* il server spento ha già smesso di convertire */
    },
  )
}
