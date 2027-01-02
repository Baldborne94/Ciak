// Logica pura dei sottotitoli del lettore di Ciak: riconoscere quali file di una
// cartella sono i sottotitoli di un video, capire dal nome del file quale
// film cercare online, convertire l'SRT in WebVTT (l'unico formato che il
// browser accetta in un <track>) e calcolare l'hash di OpenSubtitles.

export type Lingua = 'it' | 'en'

export interface FileCartella {
  id: string
  name: string
  mimeType: string
}

export interface SottotitoloAccanto {
  id: string
  name: string
  lingua: Lingua | null
}

const ESTENSIONE_VIDEO = /\.(mkv|mp4|m4v|avi|mov|webm|wmv|ts)$/i
const ESTENSIONE_SOTTOTITOLI = /\.(srt|vtt)$/i

// La lingua dal nome del file: «Film.it.srt», «Film [ITA].srt», «Film.English.srt».
export function linguaDaNome(nome: string): Lingua | null {
  const parole = nome
    .replace(ESTENSIONE_SOTTOTITOLI, '')
    .toLowerCase()
    .split(/[^a-z]+/)
  if (parole.some((p) => p === 'it' || p === 'ita' || p === 'italian' || p === 'italiano')) return 'it'
  if (parole.some((p) => p === 'en' || p === 'eng' || p === 'english' || p === 'inglese')) return 'en'
  return null
}

function radice(nome: string): string {
  return nome.replace(ESTENSIONE_VIDEO, '').toLowerCase()
}

const ORDINE_LINGUE: (Lingua | null)[] = ['it', 'en', null]

// I sottotitoli di un video fra i file della sua cartella. Vale quello che
// comincia col nome del video («B99 S7E2.it.srt» per «B99 S7E2.mp4»); se nella
// cartella c'è un solo video, ogni sottotitolo è suo — è il caso tipico della
// cartella dedicata a un film, dove l'.srt ha un nome tutto suo. Italiano prima.
export function sottotitoliPerVideo(nomeVideo: string, vicini: FileCartella[]): SottotitoloAccanto[] {
  const unicoVideo = vicini.filter((f) => ESTENSIONE_VIDEO.test(f.name) || f.mimeType.startsWith('video/')).length <= 1
  const stem = radice(nomeVideo)
  return vicini
    .filter((f) => ESTENSIONE_SOTTOTITOLI.test(f.name))
    .filter((f) => unicoVideo || f.name.toLowerCase().startsWith(stem))
    .map((f) => ({ id: f.id, name: f.name, lingua: linguaDaNome(f.name) }))
    .sort(
      (a, b) =>
        ORDINE_LINGUE.indexOf(a.lingua) - ORDINE_LINGUE.indexOf(b.lingua) ||
        a.name.localeCompare(b.name, 'it', { numeric: true }),
    )
}

export interface NomeFilm {
  titolo: string
  anno?: number
  stagione?: number
  episodio?: number
}

// Ciò che nei nomi delle release viene dopo il titolo: qualità, sorgente, codec.
const ETICHETTE =
  /\b(2160p|1080p|720p|576p|480p|360p|4k|uhd|bluray|blu ray|brrip|bdrip|remux|web dl|webdl|webrip|hdtv|dvdrip|hdrip|x264|x265|h264|h265|h 264|h 265|hevc|avc|hdr|hdr10|10bits?|8bits?|hi10p|ddp5 1|dd5 1|aac|ac3|proper|repack|extended|yify|yts|ita|eng|dual audio|multi audio|multi subs?)\b/i

// Le raccolte di stagioni nei nomi delle cartelle: «Season 1 to 26», «Seasons
// 1-9», «Stagioni 1-6», «The Complete Series», «S01-S05». Non sono il titolo:
// «South Park Season 1 to 26 Mp4 1080p» si cercava così, e non si trovava.
// (Qui i trattini sono già spazi.) Servono due numeri: «Hunting Season» resta.
const RACCOLTA =
  /\b(?:seasons? \d{1,2} (?:to |a )?\d{1,2}|stagion[ei] \d{1,2} (?:a |al )?\d{1,2}|(?:the )?complete series|serie completa|s\d{1,2} s\d{1,2})\b/i

// Le versioni di un film nei nomi dei pacchetti: «Alien Directors Cut»,
// «Alien Resurrection Special Extended», «The Last Knight IMAX». Non sono il
// titolo, ma l'anno viene dopo: non chiudono il titolo come le etichette, si
// tolgono e basta. Mai in testa: «Uncut Gems» è un film. (Trattini già spazi.)
const VERSIONI =
  /(?<=\S)\s+(?:director'?s? cut|special (?:extended(?: edition)?|edition|assembly cut)|extended (?:edition|cut)|uncut|imax|theatrical(?: cut)?|unrated|remastered)(?=\s|$)/gi
// Il genere che certi pacchetti mettono fra titolo e anno: «Transformers -
// Action 2007», «Alien - Sci-Fi 1979». Solo così, fra un trattino e l'anno.
const GENERE_PRIMA_DELL_ANNO =
  /\s+-\s+(?:action|adventure|animation|comedy|crime|drama|family|fantasy|horror|musical|mystery|romance|sci-fi|scifi|thriller|war|western|IMAX)(?=\s+(?:19|20)\d{2}\b)/i
// «Star Wars M02 E05 The Empire Strikes Back»: il numero del film nel pacchetto.
const NUMERO_NEL_PACCHETTO = /\bM\d{2} E\d{2}\b/i

// Come IMDb scrive una serie: «Death Note (TV Series 2006–2007)», «Chernobyl
// (TV Mini Series 2019)», «Severance (TV Series 2022– )». Vale l'anno
// d'inizio, quello che TMDB dà alla serie; il resto non è il titolo: si
// cercava «Death Note (TV Series 2006–» del 2007, e TMDB non trovava niente.
const SERIE_IMDB =
  /\s*\(\s*(?:tv\s+(?:mini[\s-]?)?series|mini[\s-]?series|serie\s+tv)\s+((?:19|20)\d{2})(?:\s*[–—-]\s*(?:(?:19|20)\d{2})?)?\s*\)/i

// Una cartella che raccoglie più film: «Transformers Complete Movie
// Collection», «Alien Quadrilogy», «Star Wars M01-M03 (1977-1983)», «Attack
// On Titan Movies». Il suo nome non è il titolo di nessuno dei film che
// contiene, ed è il nome della saga che la videoteca ne fa (saghe.ts).
export function cartellaRaccolta(nome: string | null | undefined): boolean {
  if (!nome) return false
  // «Death Note (TV Series 2006-2007)»: gli anni di una serie, non di più film.
  if (SERIE_IMDB.test(nome)) return false
  return (
    /\b(?:collection|collezione|trilogy|trilogia|quadrilogy|quadrilogia|saga|anthology|antologia|box ?set|\d+ ?(?:movies?|films?))\b/i.test(nome) ||
    /\bM\d{2}\s*-\s*M\d{2}\b/i.test(nome) ||
    // «Attack On Titan Movies», «Evangelion Films»: i film di una serie. Con
    // almeno una parola davanti: «Movies» da sola è la cartella della categoria.
    /\S\s+(?:movies|films)\b/i.test(nome) ||
    /\b(?:19|20)\d{2}\s*-\s*(?:19|20)\d{2}\b/.test(nome)
  )
}

// Il gruppo che ha preparato il file, in testa al nome degli anime:
// «[SubsPlease] Frieren - 05», «[a-S] Samurai Champloo (01-26)».
const GRUPPO = /^\s*\[[^\]]*\]\s*/
// Il numero dell'episodio fra due trattini, come lo scrivono gli anime
// («titolo - 26 - nome dell'episodio», «titolo - 05 (1080p)», «- 01v2»). Al più
// tre cifre, e almeno due (gli anime scrivono «05»): «Blade Runner - 2049» e
// «Rocky - 2» non sono episodi.
// Con la parola davanti («- Episode 05 -», «- Ep 7 -») basta anche una cifra.
const EPISODIO_ANIME = /\s-\s(?:(?:episode|episodio|ep)\.?\s*(\d{1,3})|(\d{2,3}))(?:v\d)?(?=\s+-\s|\s*[[(]|\s*$)/i
// Senza trattini, come i nomi coi trattini bassi
// («[asaadas]Fullmetal_Alchemist_Brotherhood_17v2_[BD_720p]…»): il numero
// subito prima delle etichette fra quadre. Solo se il nome comincia col gruppo,
// il segno che è un anime: «Apollo 13 [1080p]» è un film.
const EPISODIO_ANIME_NUDO = /\s(\d{2,3})(?:v\d)?(?=\s*\[)/
// Le sigle senza scritte che accompagnano gli anime: «OP1v2_Clean», «ED3»,
// «NCOP2», «Intro». Su TMDB non ci sono: stanno con la serie, fra gli speciali
// senza numero. Anche qui solo col gruppo in testa: «Ed Wood» è un film.
const SIGLA_ANIME =
  /(?:\s-)?\s(?:(?:NC)?(?:OP|ED)\d{0,2}(?:v\d)?|intro|outro|opening|ending|creditless|PV\d{0,2}|CM\d{0,2}|trailer|teaser|menu\d{0,2}|bonus|extra)(?:\s+clean)?(?=\s*[[(]|\s*$)/i
// La parola prima del numero che dice che non è un episodio: gli extra
// («Skit_01», «Omake 03», «Preview 05») stanno con la serie fra gli speciali
// senza numero; quelli con un numero loro («Special 01», «OVA 2») li legge più
// avanti la regola degli speciali.
const EXTRA_ANIME = /[\s-](?:skit|omake|preview|yokoku|recap|picture drama|PV|CM|trailer|teaser|menu|bonus|extra)\s*-?\s*$/i
const SPECIALE_ANIME = /[\s-](?:OAD|OVA|ONA|special|speciale)\s*-?\s*$/i
// Gli episodi contenuti in una cartella: «(01-26)», «[01-26]». (Qui i
// trattini sono già spazi.)
const INTERVALLO = /[([]\d{1,3} \d{1,3}[)\]]/

// Il film (o l'episodio) da cercare online, dal nome del file o della cartella:
// «Song.of.the.Sea.2014.1080p.BluRay.x264.YIFY.mp4» → Song of the Sea, 2014;
// «Shogun.S01E01.Anjin.1080p.mkv» → Shogun, stagione 1, episodio 1.
// «S03E04», e anche un episodio doppio, «S03E03E04» o «S01E01-E02»: un file
// solo con due episodi, che si legge col primo. Senza, dopo «E03» veniva
// subito un'altra lettera, la parola non finiva, e il file era un film. Lo
// stesso per la seconda versione di una release, «S05E01v2»: la stagione 5 di
// Golden Kamuy erano tredici film.
const EPISODIO_SE = /\bS(\d{1,2}) ?E(\d{1,3})(?:-?E\d{1,3})*(?:v\d)?\b/i

export function analizzaNomeFilm(nome: string): NomeFilm {
  const letto = leggiNome(nome)
  delete letto.anime
  return letto
}

// Come `analizzaNomeFilm`, e in più se la stagione è solo quella supposta
// per gli anime (che il nome non dice).
function leggiNome(nome: string): NomeFilm & { anime?: true } {
  const senzaEstensione = nome.replace(ESTENSIONE_VIDEO, '').replace(/_/g, ' ').replace(SERIE_IMDB, ' ($1)')
  const conGruppo = GRUPPO.test(senzaEstensione)
  const senzaGruppo = senzaEstensione.replace(GRUPPO, '')
  if (!EPISODIO_SE.test(senzaGruppo)) {
    // Gli anime contano gli episodi di fila, senza stagione: su TMDB la
    // maggior parte sta nella stagione 1. Il titolo è ciò che viene prima.
    const anime = EPISODIO_ANIME.exec(senzaGruppo) ?? (conGruppo ? EPISODIO_ANIME_NUDO.exec(senzaGruppo) : null)
    const prima = anime ? senzaGruppo.slice(0, anime.index) : ''
    const extra = EXTRA_ANIME.exec(prima)
    if (anime && extra && extra.index > 0) {
      const { titolo, anno } = analizzaNomeFilm(prima.slice(0, extra.index))
      return { titolo, ...(anno !== undefined && { anno }), stagione: 0 }
    }
    if (anime && anime.index > 0 && !SPECIALE_ANIME.test(prima)) {
      const { titolo, anno } = analizzaNomeFilm(prima)
      return { titolo, ...(anno !== undefined && { anno }), stagione: 1, episodio: Number(anime[1] ?? anime[2]), anime: true }
    }
    const siglaAnime = conGruppo ? SIGLA_ANIME.exec(senzaGruppo) : null
    if (siglaAnime && siglaAnime.index > 0) {
      const { titolo, anno } = analizzaNomeFilm(senzaGruppo.slice(0, siglaAnime.index))
      return { titolo, ...(anno !== undefined && { anno }), stagione: 0 }
    }
  }
  // I corti dei Looney Tunes nelle raccolte per anno: «061033DVD I Like
  // Mountain Music MM» è la data d'uscita (10 giugno 1933), la fonte, il
  // titolo e la serie (MM Merrie Melodies, LT Looney Tunes). Cercati così su
  // TMDB non si trovavano: il titolo è quello in mezzo, l'anno quello della data.
  const codiceUscita = /^\s*(\d{2})(\d{2})(\d{2})(?:DVD|BD|TV|VHS|LD)\s+(\S.*?)(?:\s+(?:MM|LT))?\s*$/i.exec(senzaGruppo)
  if (codiceUscita) {
    const resto = leggiNome(codiceUscita[4])
    const mese = Number(codiceUscita[1])
    const giorno = Number(codiceUscita[2])
    const dataVera = mese >= 1 && mese <= 12 && giorno >= 1 && giorno <= 31
    if (resto.stagione === undefined) return { ...resto, ...(resto.anno === undefined && dataVera && { anno: 1900 + Number(codiceUscita[3]) }) }
  }
  // «1940 - Pinocchio»: l'anno davanti, staccato da un trattino. Senza il
  // trattino un anno in testa è del titolo («2001 Odissea nello spazio»).
  const annoDavanti = /^\s*((?:19|20)\d{2})\s+-\s+(\S.*)$/.exec(senzaGruppo)
  if (annoDavanti) {
    const resto = leggiNome(annoDavanti[2])
    const anno = Number(annoDavanti[1])
    if ((resto.anno === undefined || resto.anno === anno) && resto.stagione === undefined) return { ...resto, anno }
  }
  const s = senzaGruppo
    .replace(GENERE_PRIMA_DELL_ANNO, '')
    .replace(/[._]+/g, ' ')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    // Il numero della traccia nei pacchetti, «06 Transformers Bumblebee»: solo
    // con lo zero davanti, perché «12 Angry Men» comincia davvero con 12.
    .replace(/^0\d\s+(?=\D)/, '')
    .replace(NUMERO_NEL_PACCHETTO, '')
    .replace(VERSIONI, '')
    .replace(/\s+/g, ' ')
    .trim()
  let fine = s.length
  const risultato: Omit<NomeFilm, 'titolo'> = {}
  let supposta = false

  const ep = EPISODIO_SE.exec(s) ?? /\b(\d{1,2})x(\d{2,3})\b/.exec(s)
  // Gli extra numerati con la X: «S03X01» (il primo speciale della terza
  // stagione), «S01E18X01» (quello dopo l'episodio 18). Sono gli speciali di
  // TMDB, la stagione 0; il numero lì è un altro, e lo dà il titolo (vedi
  // abbinaSpeciale). Senza, finivano negli «Altri episodi», e cercati col ✎
  // per titolo («Adultizzle Swizzle») TMDB non trovava niente: cerca serie e
  // film, non episodi.
  const extraX = ep ? null : /\bS(\d{1,2})(?:E\d{1,3})?X(\d{1,3})\b/i.exec(s)
  // Gli speciali degli anime: «OADE01», «OVA 3», «Special 1». Su TMDB sono la
  // stagione 0, ed è lì che si spuntano.
  const speciale = ep || extraX ? null : /\b(?:OAD|OVA|ONA|Special|Speciale)\s*E?\s*(\d{1,3})\b/i.exec(s)
  // «Elements of Chernobyl Episode 3»: una miniserie, senza stagione. Non con
  // un anno nel nome: «Star Wars Episode 4 A New Hope 1977» è un film.
  const episodioNudo =
    ep || extraX || speciale || /\b(?:19|20)\d{2}\b/.test(s) ? null : /\b(?:episode|episodio)\s*(\d{1,3})\b/i.exec(s)
  if (ep && (mezzoEpisodio(nome) || Number(ep[2]) === 0)) {
    // «S01E13.5» è un riassunto fra due episodi: su TMDB sta fra gli speciali,
    // con un numero che dal nome non si ricava. Leggerlo come E13 ne faceva
    // un secondo episodio 13. Lo stesso per l'episodio 0 («S04E00»), che su
    // TMDB non esiste: è uno speciale.
    risultato.stagione = 0
    fine = Math.min(fine, ep.index)
  } else if (ep) {
    risultato.stagione = Number(ep[1])
    risultato.episodio = Number(ep[2])
    fine = Math.min(fine, ep.index)
  } else if (extraX) {
    risultato.stagione = 0
    fine = Math.min(fine, extraX.index)
  } else if (speciale) {
    risultato.stagione = 0
    risultato.episodio = Number(speciale[1])
    fine = Math.min(fine, speciale.index)
  } else if (episodioNudo) {
    // La stagione 1 è supposta, come per gli anime: quella della cartella vince.
    supposta = true
    risultato.stagione = 1
    risultato.episodio = Number(episodioNudo[1])
    fine = Math.min(fine, episodioNudo.index)
  }

  const etichetta = ETICHETTE.exec(s)
  if (etichetta && etichetta.index > 0) fine = Math.min(fine, etichetta.index)
  const raccolta = RACCOLTA.exec(s)
  if (raccolta && raccolta.index > 0) fine = Math.min(fine, raccolta.index)
  const intervallo = INTERVALLO.exec(s)
  if (intervallo && intervallo.index > 0) fine = Math.min(fine, intervallo.index)
  // «Looney Tunes Season 1»: la stagione non fa parte del nome della serie.
  const stagioneInCoda = /\b(?:season|stagione) \d{1,2}\b/i.exec(s)
  if (stagioneInCoda && stagioneInCoda.index > 0) fine = Math.min(fine, stagioneInCoda.index)

  // L'anno è l'ULTIMO prima delle etichette, e mai la prima parola: «Blade
  // Runner 2049 (2017)» è del 2017, «2001 Odissea nello spazio 1968» del 1968.
  let anno: RegExpExecArray | undefined
  let inizioAnno = fine
  for (const m of s.matchAll(/[([]?\b((?:19|20)\d{2})\b[)\]]?/g)) {
    if (m.index === undefined || m.index === 0 || m.index >= fine) continue
    // Dopo aver tolto REMASTERED possono restare due anni uguali di fila.
    // Un anno diverso o separato da altre parole resta parte del titolo.
    if (!anno || anno[1] !== m[1] || s.slice(anno.index + anno[0].length, m.index).trim()) {
      inizioAnno = m.index
    }
    anno = m
  }
  if (anno) {
    risultato.anno = Number(anno[1])
    fine = inizioAnno
  } else {
    // Nessun anno prima delle etichette: allora il primo dopo, come in
    // «… [BluRay] (1980 360p re-rip)».
    const dopo = [...s.matchAll(/\b((?:19|20)\d{2})\b/g)].find((m) => m.index !== undefined && m.index > fine)
    if (dopo) risultato.anno = Number(dopo[1])
  }

  const titolo = s
    .slice(0, fine)
    .replace(/[\s([\]-]+$/, '')
    // «Golden Kamuy S2», «Mashle S01»: la stagione scritta corta in coda al
    // nome della cartella non è del nome della serie. Con lei si cercava
    // «Golden Kamuy S2» su TMDB, e ogni stagione era una serie a sé.
    .replace(/\s+S\d{1,2}$/i, '')
    .trim()
  return { titolo: titolo || s, ...risultato, ...(supposta && { anime: true as const }) }
}

// Una cartella di stagione: «Season 03», «Stagione 2», «S01», «Series 7».
// Subito dopo la parola ci vuole il numero: «Serie TV», «Supernatural» o
// «Se7en» non sono stagioni.
// Gli speciali (OAD, OVA, extra) sono la stagione 0, come su TMDB.
export function stagioneDaCartella(nome: string | null | undefined): number | null {
  if (!nome) return null
  const m = /^\s*(?:season|stagione|series|serie|s)\s*[._-]?\s*(\d{1,2})(?!\d)/i.exec(nome)
  if (m) return Number(m[1])
  // Anche i mini-episodi web («Webisodes» di The Office): sono gli speciali
  // della serie, non film a sé.
  if (/^\s*(?:OADs?|OVAs?|ONAs?|Webisodes?|Minisodes?)\s*$/i.test(nome)) return 0
  if (cartellaDiExtra(nome)) return 0
  return specialeScrittoMale(nome) ? 0 : null
}

// Le parole con cui le release chiamano la cartella degli extra: «Extras»,
// ma anche «DVD Extras Special Features», «Shorts & Specials», «Bonus
// Features». Una cartella fatta solo di queste parole, con almeno una di
// quelle che dicono «extra», è una cartella di extra; basta una parola d'altro
// («Special Forces», «Extra Ordinary (2019)») ed è un titolo.
const PAROLE_EXTRA = new Set(['extra', 'extras', 'special', 'specials', 'speciali', 'feature', 'features', 'featurette', 'featurettes', 'bonus', 'short', 'shorts', 'contenuti'])
const PAROLE_DI_CONTORNO = new Set(['dvd', 'bd', 'bluray', 'blu', 'ray', 'and', 'e', 'the'])

// In coda al nome può esserci il gruppo della release, attaccato con un punto
// o un trattino: «Extras.Sujaidr», accanto a The Fall, erano quattro film a sé.
// Solo dopo una parola d'extra al plurale («Extra.Ordinary» resta un titolo).
const GRUPPO_IN_CODA = /^(.*[a-z])[.-][A-Za-z0-9]+$/

export function cartellaDiExtra(nome: string | null | undefined): boolean {
  if (!nome) return false
  const gruppo = GRUPPO_IN_CODA.exec(nome.trim())
  if (gruppo && soloParoleDiExtra(gruppo[1]) && !['short', 'special', 'feature', 'extra'].includes(gruppo[1].toLowerCase())) return true
  return soloParoleDiExtra(nome)
}

function soloParoleDiExtra(nome: string): boolean {
  const parole = nome.toLowerCase().split(/[\s._&+,-]+/).filter(Boolean)
  if (parole.length === 0 || !parole.some((p) => PAROLE_EXTRA.has(p))) return false
  // «The Specials» è una band, e «The Shorts» un titolo: l'articolo vale solo in mezzo.
  if (parole[0] === 'the') return false
  // «Short Circuit», «Special Forces»: una parola sola d'extra al singolare non fa una cartella di extra.
  if (parole.length === 1 && ['short', 'special', 'feature'].includes(parole[0])) return false
  return parole.every((p) => PAROLE_EXTRA.has(p) || PAROLE_DI_CONTORNO.has(p))
}

// «Speicals», «Specail»: le lettere giuste in un ordine sbagliato. Basta una
// parola sola, che cominci per «s»: «Special Forces» resta un titolo.
function specialeScrittoMale(nome: string): boolean {
  const parola = nome.trim().toLowerCase()
  if (!/^s[a-z]+$/.test(parola)) return false
  const lettere = (p: string) => [...p].sort().join('')
  return ['special', 'specials', 'speciali'].some((giusta) => lettere(giusta) === lettere(parola))
}

// «S01E13.5» o, in una cartella di stagione, «13.5 Since That Day». Si guarda
// il nome com'è, prima che i punti diventino spazi: «S01E13 - 5 cose» non lo
// è, e nemmeno «S01E13.720p» (dopo la cifra non c'è uno stacco).
function mezzoEpisodio(nomeFile: string): boolean {
  const s = nomeFile.replace(ESTENSIONE_VIDEO, '')
  return /\bS\d{1,2} ?E\d{1,3}[.,]\d\b/i.test(s) || /^\s*(?:e|ep|episode|episodio)?\s*[-.]?\s*\d{1,3}[.,]\d\b/i.test(s)
}

// «110 Big Top Bunny» nella stagione 1: il numero porta davanti la stagione
// (1, poi l'episodio 10), come si usa per i cartoni. Solo se la prima cifra è
// proprio la stagione: in un'altra cartella 110 resta 110.
function numeroInStagione(episodio: number | undefined, stagione: number): number | undefined {
  if (episodio === undefined || episodio < 100 || episodio > 999 || stagione < 1) return episodio
  return Math.floor(episodio / 100) === stagione && episodio % 100 > 0 ? episodio % 100 : episodio
}

// Un «titolo» che è solo il segno dell'episodio: «S03E01.mp4», «OVA 3.mkv».
function soloEpisodio(titolo: string): boolean {
  return /^(?:S\d{1,2} ?E\d{1,3}|\d{1,2}x\d{2,3}|(?:OAD|OVA|ONA|Special|Speciale)\s*E?\s*\d{1,3}|(?:episode|episodio)\s*\d{1,3})\b/i.test(titolo)
}

// L'episodio di un file dentro una cartella di stagione, quando il nome non
// dice «S03E01»: «01 Rainforest Shmainforest», «E05», «Episodio 12».
function episodioDaNomeFile(nomeFile: string): number | undefined {
  const s = nomeFile.replace(ESTENSIONE_VIDEO, '').replace(/[._]+/g, ' ')
  const m =
    /^\s*(?:e|ep|episode|episodio)?\s*[-.]?\s*(\d{1,3})(?!\d)/i.exec(s) ??
    /\b(?:e|ep|episode|episodio|OAD|OVA|ONA|special|speciale)\s*[-.]?\s*E?\s*(\d{1,3})(?!\d)/i.exec(s)
  return m ? Number(m[1]) : undefined
}

// Il nome del file dice di più (è lì che stanno stagione ed episodio); la
// cartella dedicata al film, se c'è, è spesso più pulita e porta l'anno.
// `serie` è la cartella sopra una cartella di stagione: «South Park/Season 03/
// 01 Rainforest Shmainforest.mp4» è South Park, stagione 3, episodio 1.
export function filmDaCercare(nomeFile: string, cartella: string | null, serie: string | null = null): NomeFilm {
  // «Looney Tunes Season 1»: serie e stagione nella stessa cartella. Vale come
  // «Looney Tunes/Season 1». Non una raccolta («Friends Season 1-10»).
  const serieEStagione =
    !serie && cartella
      ? /^(.+?)[\s._-]+(?:season|stagione)\s*(\d{1,2})(?!\d)(?!\s*(?:-|to\b|a\b|al\b)\s*\d)/i.exec(cartella)
      : null
  if (serieEStagione) return filmDaCercare(nomeFile, `Season ${Number(serieEStagione[2])}`, serieEStagione[1])
  const { anime, ...daFile } = leggiNome(nomeFile)
  const stagione = stagioneDaCartella(cartella)
  if (!serie && anime && parteDelFilm(nomeFile, cartella)) {
    const film = analizzaNomeFilm(cartella as string)
    return { titolo: film.titolo, ...(film.anno !== undefined && { anno: film.anno }) }
  }
  if (serie && stagione !== null) {
    const daSerie = analizzaNomeFilm(serie)
    // Senza numero: un mezzo episodio, o uno speciale che il file chiama
    // episodio 0 («S04E00»).
    const mezzo = mezzoEpisodio(nomeFile) || (daFile.stagione === 0 && daFile.episodio === undefined)
    const episodio = mezzo ? undefined : (daFile.episodio ?? numeroInStagione(episodioDaNomeFile(nomeFile), stagione))
    // «South Park S03E06.mp4» dice da sé di che serie è, ed è più affidabile
    // della cartella sopra, che può essere una raccolta col nome della release.
    const dalFile = daFile.stagione !== undefined && !soloEpisodio(daFile.titolo)
    const anno = dalFile ? (daFile.anno ?? daSerie.anno) : daSerie.anno
    return {
      titolo: dalFile ? daFile.titolo : daSerie.titolo,
      ...(anno !== undefined && { anno }),
      // La stagione 1 supposta per un anime («titolo - 05») non vale quella
      // della cartella.
      stagione: mezzo ? 0 : anime ? stagione : (daFile.stagione ?? stagione),
      ...(episodio !== undefined && { episodio }),
    }
  }
  // Dentro un pacchetto la cartella non è il film: vale il file, senza il
  // numero di traccia (qui anche senza zero: «10 Avengers…» è il decimo).
  if (cartellaRaccolta(cartella) && daFile.stagione === undefined) {
    // Una raccolta di corti numerati («Looney Tunes Bugs Bunny E01 Elmer's
    // Candid Camera (1940)»): su TMDB ogni corto è un film col suo nome, e col
    // prefisso della serie non si trovava. Solo con l'anno: senza, «E01» può
    // essere davvero un episodio.
    const corto = daFile.anno !== undefined ? /^.+?\s+e\d{1,3}\s+(\S.*)$/i.exec(daFile.titolo) : null
    if (corto) return { ...daFile, titolo: corto[1] }
    return { ...daFile, titolo: daFile.titolo.replace(/^\d{1,2}\s+(?=\D)/, '') }
  }
  const parte = parteDiMiniserie(daFile, cartella)
  if (parte) return parte
  if (!cartella || daFile.anno !== undefined) return daFile
  if (daFile.stagione !== undefined) {
    // «S03E01.mp4» nella cartella della serie: il titolo è quello della
    // cartella, e anche l'anno se il file non lo dice (distingue i remake).
    if (!soloEpisodio(daFile.titolo)) return daFile
    const daCartella = analizzaNomeFilm(cartella)
    return { ...daFile, titolo: daCartella.titolo, ...(daFile.anno === undefined && daCartella.anno !== undefined && { anno: daCartella.anno }) }
  }
  const daCartella = analizzaNomeFilm(cartella)
  return daCartella.anno !== undefined ? daCartella : daFile
}

// «Memories (1995)/Memories (1995) - 01 - Magnetic Rose.mkv»: un film diviso in
// parti (o in versioni), come lo vuole Jellyfin: il nome della cartella del
// film, con l'anno, poi « - qualcosa». Il « - 01 - » sembra un episodio di un
// anime, ma una serie non si chiama come la cartella di un film con l'anno.
function parteDelFilm(nomeFile: string, cartella: string | null): boolean {
  if (!cartella || stagioneDaCartella(cartella) !== null || analizzaNomeFilm(cartella).anno === undefined) return false
  return nomeFile.toLowerCase().startsWith(`${cartella.trim().toLowerCase()} - `)
}

// «Band of Brothers/Band Of Brothers Part 6 Bastogne.mkv»: una miniserie che
// numera le parti invece degli episodi. Solo nella cartella col suo stesso
// titolo, senza anno e col nome dell'episodio dopo il numero: «Harry Potter
// and the Deathly Hallows Part 2 The Final Battle 2011» e «Dune Part 2» sono
// film, e in una raccolta la cartella non ha il titolo del file.
function parteDiMiniserie(daFile: NomeFilm, cartella: string | null): NomeFilm | null {
  if (!cartella || daFile.stagione !== undefined || daFile.anno !== undefined) return null
  const m = /^(.+?)\s+(?:part|parte)\s*(\d{1,2})\s+\S/i.exec(daFile.titolo)
  if (!m) return null
  const serie = analizzaNomeFilm(cartella)
  const uguali = (a: string) => a.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  if (uguali(m[1]) !== uguali(serie.titolo)) return null
  return { titolo: serie.titolo, ...(serie.anno !== undefined && { anno: serie.anno }), stagione: 1, episodio: Number(m[2]) }
}

// La posizione di una battuta in stile ASS, come la scrive ffmpeg estraendo i
// sottotitoli dagli MKV: «{\an8}» è in alto al centro (il tastierino: 7 8 9 in
// alto, 4 5 6 a metà, 1 2 3 in basso). Diventa l'impostazione «line» di
// WebVTT: le scritte a schermo tradotte (cartelli, insegne) vanno in alto,
// dove i fansub le mettono, e non coprono i dialoghi in basso.
function lineaDaAss(testo: string): string | null {
  const m = /\{\\[^}]*\ban([1-9])/.exec(testo)
  if (!m) return null
  const n = Number(m[1])
  return n >= 7 ? 'line:0' : n >= 4 ? 'line:50%' : null
}

// SRT → WebVTT. Cambia poco: l'intestazione, la virgola dei millesimi che
// diventa un punto, le ore sempre a due cifre. I tag in stile ASS («{\an8}»)
// si tolgono dal testo, ma la posizione che dicono resta (vedi lineaDaAss).
export function srtAVtt(testo: string): string {
  const pulito = testo
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .trim()
  if (/^WEBVTT/.test(pulito)) return `${pulito}\n`
  const corpo = pulito
    .split(/\n{2,}/)
    .map((blocco) => {
      const righe = blocco
        .replace(/(\d{1,2}):(\d{2}):(\d{2})[,.](\d{3})/g, (_m, h: string, m: string, sec: string, ms: string) =>
          `${h.padStart(2, '0')}:${m}:${sec}.${ms}`,
        )
        .split('\n')
      const linea = lineaDaAss(blocco)
      const tempi = righe.findIndex((r) => r.includes('-->'))
      if (linea && tempi >= 0) righe[tempi] = `${righe[tempi]} ${linea}`
      return righe.join('\n').replace(/\{\\[^}]*\}/g, '')
    })
    .join('\n\n')
  return `WEBVTT\n\n${corpo}\n`
}

// I sottotitoli italiani girano spesso in Windows-1252 invece che in UTF-8:
// letti come UTF-8, «è» diventerebbe «�». Si prova UTF-8 in modo rigoroso e si
// ripiega sulla codifica occidentale di Windows.
export function decodificaTesto(byte: ArrayBuffer | Uint8Array): string {
  const u8 = byte instanceof Uint8Array ? byte : new Uint8Array(byte)
  if (u8[0] === 0xff && u8[1] === 0xfe) return new TextDecoder('utf-16le').decode(u8)
  if (u8[0] === 0xfe && u8[1] === 0xff) return new TextDecoder('utf-16be').decode(u8)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(u8)
  } catch {
    return new TextDecoder('windows-1252').decode(u8)
  }
}

// L'hash di OpenSubtitles identifica una release precisa: dimensione del file
// più la somma, a parole di 64 bit little-endian, dei primi e degli ultimi 64 KB.
// Col suo aiuto si trovano sottotitoli già sincronizzati su quel file.
export const BLOCCO_HASH = 65536
const MASCHERA_64 = (BigInt(1) << BigInt(64)) - BigInt(1)

export function hashOpenSubtitles(dimensione: number, inizio: ArrayBuffer, fine: ArrayBuffer): string {
  let hash = BigInt(dimensione)
  for (const blocco of [inizio, fine]) {
    const vista = new DataView(blocco)
    for (let i = 0; i + 8 <= vista.byteLength; i += 8) {
      hash = (hash + vista.getBigUint64(i, true)) & MASCHERA_64
    }
  }
  return hash.toString(16).padStart(16, '0')
}

export function nomeLingua(lingua: string | null): string {
  if (lingua === 'it') return 'Italiano'
  if (lingua === 'en') return 'Inglese'
  return 'Sottotitoli'
}

// Il nome con cui si salva nella cartella un sottotitolo scaricato: accanto al
// video e col suo nome, così la volta dopo si trova da solo.
export function nomeSottotitoloSalvato(nomeVideo: string, lingua: string | null): string {
  const base = nomeVideo.replace(ESTENSIONE_VIDEO, '')
  return lingua ? `${base}.${lingua}.srt` : `${base}.srt`
}

// ── La ricerca su OpenSubtitles ─────────────────────────────────────────────

// Il titolo come lo conosce l'archivio (abbinato a TMDB): con l'id TMDB
// OpenSubtitles trova i sottotitoli della serie e dell'episodio giusti, invece
// di cercare il nome del file.
export interface TitoloNoto {
  tmdb: number
  tipo: 'movie' | 'tv'
  stagione: number | null
  episodio: number | null
}

export function titoloNoto(
  voce: { tmdb_id: number | null; media_type: string | null; stagione: number | null; episodio: number | null } | null,
): TitoloNoto | null {
  if (!voce?.tmdb_id || (voce.media_type !== 'movie' && voce.media_type !== 'tv')) return null
  return { tmdb: voce.tmdb_id, tipo: voce.media_type, stagione: voce.stagione, episodio: voce.episodio }
}

export interface RicercaSottotitoli {
  query: string
  anno?: number
  stagione?: number
  episodio?: number
  tmdb?: number
}

// Ciò che si chiede a /api/sottotitoli. Dal nome del file si toglie ciò che
// nessun sottotitolo riporta: «Shingeki no Kyojin The Final Season S04P03 THE
// FINAL CHAPTERS» non trovava niente per quel «S04P03» (stagione 4, parte 3).
// Se il titolo è noto vale lui, con la stagione e l'episodio dell'archivio:
// quelli del file possono essere sbagliati (vedi specialiTmdb).
export function ricercaSottotitoli(cercato: NomeFilm, noto: TitoloNoto | null): RicercaSottotitoli {
  const query = cercato.titolo.replace(/\bS\d{1,2}P\d{1,2}\b/gi, ' ').replace(/\s+/g, ' ').trim() || cercato.titolo
  const { anno, stagione, episodio } = cercato
  if (!noto) return { query, anno, stagione, episodio }
  if (noto.tipo === 'movie') return { query, anno, tmdb: noto.tmdb }
  return { query, tmdb: noto.tmdb, stagione: noto.stagione ?? stagione, episodio: noto.episodio ?? episodio }
}
