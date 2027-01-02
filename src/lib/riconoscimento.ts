import { mapLimit } from './mapLimit'
import { logFailure } from './logFailure'
import { fetchAlternativeTitles, fetchOriginalTitle, getSeasonEpisodeNames, searchMulti, titoloSparito } from './tmdb'
import { abbinaSpeciale, type EpisodioSpeciale } from './specialiTmdb'
import { filmDaCercare } from './sottotitoli'
import { chiaveSerie } from './videoteca'
import { abbinamentoDa, contaComeVisto, ErroreSessione, salvaStreaming, scegliAbbinamento, type VoceStreaming } from './streaming'
import { markEpisode } from './episodes'
import { progressiDaEreditare } from './progressiEreditati'
import type { VideoFile } from './fileVideo'
import type { MediaItem } from './types'
import type { NomeFilm } from './sottotitoli'

// Il titolo da salvare: quello originale del film, come lo si scarica e lo si
// guarda; tradotto solo se è in un alfabeto che non si legge (gli anime). Il
// resto dell'app è in italiano, e la videoteca si cerca anche in italiano.
export async function titoloDaSalvare(item: MediaItem): Promise<string> {
  try {
    return await fetchOriginalTitle(item.mediaType, item.id)
  } catch {
    return item.title
  }
}

// I titoli già salvati prima di questa correzione si ricontrollano una volta
// per dispositivo: rifarlo a ogni apertura della lista vorrebbe dire una
// richiesta a TMDB per file, ogni volta. v3: di nuovo l'originale, dopo un
// giorno in italiano (v2).
const CHIAVE_TITOLO_IT = 'ciak:titolo-originale-v3:'
function giaControllato(fileId: string): boolean {
  try {
    return localStorage.getItem(CHIAVE_TITOLO_IT + fileId) === '1'
  } catch {
    return true
  }
}
function segnaControllato(fileId: string): void {
  try {
    localStorage.setItem(CHIAVE_TITOLO_IT + fileId, '1')
  } catch {
    /* pazienza: si ricontrollerà */
  }
}

// Quando Ciak impara a leggere meglio i nomi (le cartelle di stagione delle
// serie, per esempio), i file rimasti senza titolo meritano un nuovo tentativo:
// uno solo per versione e per dispositivo.
// v3: i file provati prima che si leggessero i titoli alternativi.
// v4: gli episodi nelle raccolte («South Park Season 1 to 26 Mp4 1080p»).
// v5: gli anime coi nomi «[Gruppo] titolo - 05», e gli speciali in cartelle
// scritte male («Speicals»).
// v6: i film finiti sotto una serie di un altro anno («Memories of Murder
// (2003)» abbinato a «Gap Dong», 2014).
// v7: gli anime senza trattini («[Gruppo]Titolo_17v2_[BD_720p]…»).
// v8: i film dentro i pacchetti («Transformers Complete Movie Collection/06
// Transformers Bumblebee - Action 2018…»), che si cercavano col nome del
// pacchetto o con numero di traccia e genere attaccati al titolo.
// v9: l'anno davanti al titolo («1940 - Pinocchio», i classici Disney).
// v10: le stagioni nel nome della cartella («Looney Tunes Season 1») e le
// miniserie con «Episode 3» senza stagione.
// v11: «Dual Audio» nel nome («[DB]Cowboy Bebop Knockin' on Heaven's Door
// _-_(Dual Audio_10bit…)»), che finiva nel titolo cercato.
// v12: i film rimasti abbinati a una serie omonima («Aladdin», il film del
// 1992, sotto la serie del 1994): si riprovano con le regole di oggi.
// v13: gli episodi presi per film perché la loro cartella non si leggeva
// («Webisodes»): si cercano di nuovo come episodi.
// v14: le miniserie con «Part 6» invece degli episodi («Band of Brothers»).
// v15: le cartelle alla IMDb («Death Note (TV Series 2006–2007)»).
// v16: la stagione corta in coda alla cartella («Mashle S01», «Golden Kamuy
// S2»), gli episodi doppi («S03E03E04») e le cartelle di extra coi nomi lunghi
// («Shorts & Specials»). Le regole erano arrivate senza questo numero, e i
// file già provati restavano senza titolo.
// v17: le parti di un film nella sua cartella («Memories (1995)/Memories
// (1995) - 02 - Stink Bomb.mkv»), che finivano sotto una serie omonima.
// v18: le cartelle di extra col gruppo della release in coda («Extras.Sujaidr»
// accanto a The Fall), che erano quattro film a sé; e così si riprovano anche
// i film rimasti senza titolo.
// v19: le raccolte di corti numerati («Looney Tunes Bugs Bunny E01 Elmer's
// Candid Camera (1940)»): si cerca il nome del corto, senza la serie davanti.
// v20: gli extra numerati con la X («Robot Chicken S03X01», «S01E18X01»), che
// finivano negli «Altri episodi»: sono speciali.
// v21: i corti nelle raccolte per anno, col codice della data d'uscita davanti
// e la serie in fondo («061033DVD I Like Mountain Music MM»).
// v22: la seconda versione di un episodio («Golden Kamuy - S05E01v2»), che era
// un film.
// v23: riprova i film con anno duplicato, anche intorno a REMASTERED.
export const VERSIONE_RICONOSCIMENTO = 23
const CHIAVE_RIPROVATO = `ciak:riconoscimento-v${VERSIONE_RICONOSCIMENTO}:`
function giaRiprovato(fileId: string): boolean {
  try {
    return localStorage.getItem(CHIAVE_RIPROVATO + fileId) === '1'
  } catch {
    return true
  }
}
function segnaRiprovato(fileId: string): void {
  try {
    localStorage.setItem(CHIAVE_RIPROVATO + fileId, '1')
  } catch {
    /* pazienza: si riproverà */
  }
}
// «Riprova a riconoscerli»: i file rimasti senza titolo si cercano di nuovo,
// adesso, invece di aspettare una regola nuova (o di sistemarli uno a uno).
export function dimenticaTentativi(ids: string[]): void {
  try {
    for (const id of ids) localStorage.removeItem(CHIAVE_RIPROVATO + id)
  } catch {
    /* pazienza: si riproveranno con la prossima versione */
  }
}

// Gli speciali di una serie su TMDB, chiesti una volta per visita: la
// videoteca si rilegge spesso, gli speciali cambiano di rado. Senza risposta
// restano i numeri letti dai file.
const speciali = new Map<number, Promise<EpisodioSpeciale[]>>()
function specialiDi(tvId: number): Promise<EpisodioSpeciale[]> {
  let p = speciali.get(tvId)
  if (!p) {
    p = getSeasonEpisodeNames(tvId, 0).catch((e: unknown) => {
      logFailure('Speciali della serie su TMDB')(e)
      return []
    })
    speciali.set(tvId, p)
  }
  return p
}

// Collega ai titoli di TMDB i file della videoteca che non lo sono ancora. Si prova
// una volta sola per file: se non si trova niente la riga resta senza titolo,
// e l'abbinamento si sceglie a mano dal lettore. Riprovare a ogni apertura
// della lista vorrebbe dire le stesse ricerche inutili ogni volta.
export async function riconosciNuovi(
  userId: string,
  video: VideoFile[],
  noti: Map<string, VoceStreaming>,
  // Tutti i file della videoteca, anche quelli che la videoteca non mostra: un file
  // che c'è ancora non è «sostituito», e non cede i suoi progressi.
  presenti: Set<string> = new Set(video.map((v) => v.id)),
  // Al secondo giro (i file staccati da un titolo sparito) non si ricomincia.
  ancheSpariti = true,
): Promise<Map<string, VoceStreaming>> {
  const esito = new Map(noti)
  let falliti = 0
  // Al primo 401 la sessione non vale più: ogni passaggio dopo fallirebbe allo
  // stesso modo. Si smette, e si riprende al prossimo accesso.
  let sessioneScaduta = false
  const fallito = (e: unknown) => {
    if (e instanceof ErroreSessione) sessioneScaduta = true
    else falliti++
  }
  const conSessione = <T,>(items: T[], fn: (item: T) => Promise<void>) =>
    mapLimit(items, 3, async (item) => {
      if (!sessioneScaduta) await fn(item)
    })
  // Un episodio prende la serie dai suoi vicini di cartella già riconosciuti,
  // senza cercare niente, anche se un tentativo l'aveva già fatto: S1E1 provato
  // prima che Ciak sapesse leggere «Shingeki no Kyojin» restava scoperto per
  // sempre, e la pagina della serie proponeva di cominciare da S1E2.
  const serieNote = new Map<string, VoceStreaming>()
  for (const v of video) {
    const r = noti.get(v.id)
    if (r?.media_type === 'tv' && r.tmdb_id && !serieNote.has(chiaveSerie(v))) serieNote.set(chiaveSerie(v), r)
  }
  const ereditati = new Set<string>()
  // Anche un episodio preso per film quando Ciak non leggeva la sua cartella
  // («Webisodes»): «The Accountants» era diventato il film «The Accountant».
  // Una scelta fatta a mano resta.
  const episodioPresoPerFilm = (v: VideoFile, r: VoceStreaming | undefined) =>
    r?.media_type === 'movie' && filmDaCercare(v.name, v.cartella, v.serie ?? null).stagione !== undefined
  await conSessione(
    video.filter((v) => {
      const r = noti.get(v.id)
      return (!r?.tmdb_id || episodioPresoPerFilm(v, r)) && !r?.abbinato_a_mano && serieNote.has(chiaveSerie(v))
    }),
    async (v) => {
      const nome = filmDaCercare(v.name, v.cartella, v.serie ?? null)
      const serie = serieNote.get(chiaveSerie(v)) as VoceStreaming
      if (nome.stagione === undefined) return
      const campi: Partial<VoceStreaming> = {
        nome_file: v.name,
        tmdb_id: serie.tmdb_id,
        media_type: 'tv',
        titolo: serie.titolo,
        poster_path: serie.poster_path,
        stagione: nome.stagione,
        episodio: nome.episodio ?? null,
      }
      try {
        await salvaStreaming(userId, v.id, campi)
        esito.set(v.id, { ...(noti.get(v.id) ?? voceVuota(v.id)), ...campi })
        ereditati.add(v.id)
        segnaRiprovato(v.id)
        // Il titolo è quello del fratello: se il suo è già verificato, lo è anche questo.
        if (giaControllato(serie.drive_file_id)) segnaControllato(v.id)
      } catch (e) {
        fallito(e)
      }
    },
  )

  const senzaTitolo = (v: VideoFile) => {
    const r = noti.get(v.id)
    return !!r && !r.tmdb_id && !r.abbinato_a_mano && !giaRiprovato(v.id)
  }
  // Un file che non è un episodio ma è abbinato a una serie: con le regole di
  // prima un film poteva finire sotto una serie omonima di un altro anno. Si
  // riprova una volta per versione; una scelta a mano non si tocca.
  const filmSottoSerie = (v: VideoFile) => {
    const r = noti.get(v.id)
    if (r?.media_type !== 'tv' || !r.tmdb_id || r.abbinato_a_mano || giaRiprovato(v.id)) return false
    return filmDaCercare(v.name, v.cartella, v.serie ?? null).stagione === undefined
  }
  const episodioDaRicercare = (v: VideoFile) => {
    const r = noti.get(v.id)
    return !!r?.tmdb_id && !r.abbinato_a_mano && episodioPresoPerFilm(v, r) && !giaRiprovato(v.id)
  }
  const daFare = video.filter(
    (v) => !ereditati.has(v.id) && (!noti.has(v.id) || senzaTitolo(v) || filmSottoSerie(v) || episodioDaRicercare(v)),
  )
  // Gli episodi di una serie cercano tutti la stessa cosa («South Park»): una
  // ricerca e un titolo originale per serie, non uno per file. Con 264
  // episodi erano 264 ricerche identiche, e il riconoscimento non finiva mai.
  const ricerche = new Map<string, Promise<MediaItem[]>>()
  const cerca = (q: string) => {
    const k = q.trim().toLowerCase()
    let p = ricerche.get(k)
    if (!p) {
      p = searchMulti(q)
      // Una ricerca fallita si riprova al file dopo, invece di far fallire tutti.
      p.catch(() => ricerche.delete(k))
      ricerche.set(k, p)
    }
    return p
  }
  // Se nessun titolo combacia, gli altri nomi dei primi risultati: TMDB li
  // trova cercando («Shingeki no Kyojin» porta ad Attack on Titan) ma non li
  // riporta. Una richiesta per candidato, solo quando serve, e una sola volta
  // per serie.
  const alternativi = new Map<string, Promise<string[]>>()
  const conAltriTitoli = async (nome: NomeFilm, risultati: MediaItem[]): Promise<MediaItem | null> => {
    const episodio = nome.stagione !== undefined
    const candidati = risultati.filter((r) => !episodio || r.mediaType === 'tv').slice(0, 3)
    if (candidati.length === 0) return null
    const altri = new Map<string, string[]>()
    for (const c of candidati) {
      const k = `${c.mediaType}-${c.id}`
      let p = alternativi.get(k)
      if (!p) {
        p = fetchAlternativeTitles(c.mediaType, c.id).catch(() => [] as string[])
        alternativi.set(k, p)
      }
      altri.set(k, await p)
    }
    return scegliAbbinamento(nome, risultati, altri)
  }
  const titoli = new Map<string, Promise<string>>()
  const titoloDi = (item: MediaItem) => {
    const k = `${item.mediaType}-${item.id}`
    let p = titoli.get(k)
    if (!p) {
      p = titoloDaSalvare(item)
      titoli.set(k, p)
    }
    return p
  }
  await conSessione(daFare, async (v) => {
    const nome = filmDaCercare(v.name, v.cartella, v.serie ?? null)
    // Un abbinamento di prima si toglie, se la nuova ricerca non ne trova uno.
    const azzera: Partial<VoceStreaming> = noti.get(v.id)?.tmdb_id
      ? { tmdb_id: null, media_type: null, titolo: null, poster_path: null, stagione: null, episodio: null }
      : {}
    let campi: Partial<VoceStreaming> = { nome_file: v.name, ...azzera }
    try {
      const risultati = await cerca(nome.titolo)
      const scelto = scegliAbbinamento(nome, risultati) ?? (await conAltriTitoli(nome, risultati))
      if (scelto) {
        campi = { ...campi, ...abbinamentoDa(scelto, nome), titolo: await titoloDi(scelto) }
        segnaControllato(v.id)
      }
      await salvaStreaming(userId, v.id, campi)
      esito.set(v.id, { ...(noti.get(v.id) ?? voceVuota(v.id)), ...campi })
      segnaRiprovato(v.id)
    } catch (e) {
      fallito(e)
    }
  })
  // Quando Ciak impara a leggere meglio un nome, le righe già abbinate si
  // allineano: «S01E13.5» salvato come S1E13 diventa uno speciale. Una
  // scrittura solo per le righe che non tornano, e mai su una scelta a mano.
  // Dopo il riconoscimento, così vale anche per i file appena abbinati. Uno
  // speciale prende il numero che gli dà TMDB, riconosciuto dal suo nome
  // (vedi specialiTmdb): quello del file è spesso un altro.
  const daRileggere: { r: VoceStreaming; campi: Partial<VoceStreaming> }[] = []
  for (const v of video) {
    const r = esito.get(v.id)
    if (r?.media_type !== 'tv' || !r.tmdb_id || r.abbinato_a_mano) continue
    const letto = filmDaCercare(v.name, v.cartella, v.serie ?? null)
    if (letto.stagione === undefined) continue
    let episodio = letto.episodio ?? null
    if (letto.stagione === 0) episodio = abbinaSpeciale(v.name, await specialiDi(r.tmdb_id)) ?? episodio
    const campi = { stagione: letto.stagione, episodio }
    if (r.stagione !== campi.stagione || r.episodio !== campi.episodio) daRileggere.push({ r, campi })
  }
  await conSessione(daRileggere, async ({ r, campi }) => {
    try {
      await salvaStreaming(userId, r.drive_file_id, campi)
      esito.set(r.drive_file_id, { ...r, ...campi })
    } catch (e) {
      fallito(e)
    }
  })
  // I titoli salvati prima, forse tradotti: una verifica sola per file. Vale
  // anche per quelli scelti a mano, di cui cambia solo la lingua.
  const daCorreggere = [...esito.values()].filter(
    (r) => r.tmdb_id && r.media_type && !giaControllato(r.drive_file_id),
  )
  // Anche qui una richiesta per titolo, non per episodio.
  const originali = new Map<string, Promise<string>>()
  // I file abbinati a un titolo che TMDB non ha più (risponde 404: cancellato,
  // o unito a un altro). Prima ogni episodio lo richiedeva, a ogni apertura:
  // 356 errori per una serie sola, per sempre. Ora si staccano e si
  // riconoscono di nuovo, e di solito la ricerca trova il titolo che l'ha
  // sostituito.
  const sparite: VoceStreaming[] = []
  await conSessione(daCorreggere, async (r) => {
    try {
      const k = `${r.media_type}-${r.tmdb_id}`
      let p = originali.get(k)
      if (!p) {
        p = fetchOriginalTitle(r.media_type as 'movie' | 'tv', r.tmdb_id as number)
        // Un guasto si riprova al file dopo; un titolo sparito resta sparito.
        p.catch((e: unknown) => {
          if (!titoloSparito(e)) originali.delete(k)
        })
        originali.set(k, p)
      }
      const titolo = await p
      if (titolo && titolo !== r.titolo) {
        await salvaStreaming(userId, r.drive_file_id, { titolo })
        esito.set(r.drive_file_id, { ...r, titolo })
      }
      segnaControllato(r.drive_file_id)
    } catch (e) {
      if (titoloSparito(e)) sparite.push(r)
      else fallito(e)
    }
  })
  if (sparite.length > 0) {
    const staccato: Partial<VoceStreaming> = { tmdb_id: null, media_type: null, titolo: null, poster_path: null, stagione: null, episodio: null, abbinato_a_mano: false }
    const staccati: string[] = []
    await conSessione(sparite, async (r) => {
      try {
        await salvaStreaming(userId, r.drive_file_id, staccato)
        esito.set(r.drive_file_id, { ...r, ...staccato })
        segnaControllato(r.drive_file_id)
        staccati.push(r.drive_file_id)
      } catch (e) {
        fallito(e)
      }
    })
    const titoli = [...new Set(sparite.map((r) => `${r.media_type}-${r.tmdb_id}`))].join(', ')
    logFailure('Riconoscimento dei film della videoteca')(new Error(`${sparite.length} file erano abbinati a titoli che TMDB non ha più (${titoli}): li riconosco di nuovo`))
    if (ancheSpariti && staccati.length > 0 && !sessioneScaduta) {
      dimenticaTentativi(staccati)
      const daRifare = new Set(staccati)
      const rifatti = await riconosciNuovi(userId, video.filter((v) => daRifare.has(v.id)), esito, presenti, false)
      for (const id of staccati) {
        const r = rifatti.get(id)
        if (r) esito.set(id, r)
      }
    }
  }
  // I file sostituiti nella cartella (ricodificati, ricopiati): il nuovo prende
  // «visto» e posizione dal vecchio. Dopo il riconoscimento, perché serve
  // sapere di che titolo ed episodio è il file nuovo.
  await conSessione(progressiDaEreditare([...esito.values()], presenti), async ({ fileId, campi }) => {
    try {
      await salvaStreaming(userId, fileId, campi)
      esito.set(fileId, { ...(esito.get(fileId) ?? voceVuota(fileId)), ...campi })
    } catch (e) {
      fallito(e)
    }
  })
  // Gli episodi visti fino in fondo prima di essere riconosciuti: a fine
  // episodio il lettore non sapeva cosa spuntare, e la videoteca proponeva
  // «Riprendi» su un episodio finito. Si spunta ora, come avrebbe fatto lui.
  const daSpuntare = [...esito.values()].filter(
    (r) =>
      r.media_type === 'tv' &&
      r.tmdb_id &&
      r.stagione != null &&
      r.episodio != null &&
      !r.visto_il &&
      contaComeVisto(r.posizione, r.durata, r.secondi_visti ?? 0),
  )
  await conSessione(daSpuntare, async (r) => {
    try {
      await markEpisode(userId, r.tmdb_id as number, r.stagione as number, r.episodio as number)
      const visto_il = new Date().toISOString()
      await salvaStreaming(userId, r.drive_file_id, { visto_il })
      esito.set(r.drive_file_id, { ...r, visto_il })
    } catch (e) {
      fallito(e)
    }
  })
  // Una volta col totale, non a ogni file.
  // Il totale è di tutti i passaggi (riconoscere, verificare il titolo,
  // spuntare): «356 file su 0» contava i fallimenti di tutti e solo i file del
  // primo, e non si capiva cosa fosse andato storto.
  const guardati = daFare.length + daCorreggere.length + daSpuntare.length
  if (sessioneScaduta) logFailure('Riconoscimento dei film della videoteca')(new Error('La sessione è scaduta: riconoscimento sospeso, riprende al prossimo accesso'))
  if (falliti > 0) logFailure('Riconoscimento dei film della videoteca')(new Error(`${falliti} passaggi su ${guardati} non riusciti per errore (ricerca, verifica del titolo o spunta)`))
  return esito
}

// Il titolo scelto a mano dalla videoteca, per tutti i file di una serie (o
// per un film): ogni episodio tiene stagione ed episodio letti dal suo nome.
// A mano vuol dire per sempre: il riconoscimento non ci torna sopra.
export async function abbinaAMano(
  userId: string,
  video: Pick<VideoFile, 'id' | 'name' | 'cartella' | 'serie'>[],
  item: MediaItem,
): Promise<Map<string, Partial<VoceStreaming>>> {
  const titolo = await titoloDaSalvare(item)
  const esito = new Map<string, Partial<VoceStreaming>>()
  let falliti = 0
  await mapLimit(video, 3, async (v) => {
    const nome = filmDaCercare(v.name, v.cartella, v.serie ?? null)
    const campi = { nome_file: v.name, ...abbinamentoDa(item, nome), titolo, abbinato_a_mano: true }
    try {
      await salvaStreaming(userId, v.id, campi)
      esito.set(v.id, campi)
      segnaControllato(v.id)
    } catch {
      falliti++
    }
  })
  if (falliti > 0) {
    const errore = new Error(`${falliti} file su ${video.length} non salvati`)
    logFailure('Titolo scelto dalla videoteca')(errore)
    if (esito.size === 0) throw errore
  }
  return esito
}

// I file abbinati a mano a una serie senza un numero di episodio nel nome
// («Common Side Effects S01 1080p…»): sono della serie, ma Ciak non sa dove
// metterli e restano fra gli «Altri episodi». Contarli serve a dirlo: senza,
// la scelta sembrava non aver fatto niente.
export function senzaEpisodio(salvati: Map<string, Partial<VoceStreaming>>): number {
  return [...salvati.values()].filter((v) => v.media_type === 'tv' && (v.episodio === null || v.episodio === undefined)).length
}

export function voceVuota(fileId: string, campi: Partial<VoceStreaming> = {}): VoceStreaming {
  return {
    drive_file_id: fileId,
    nome_file: null,
    tmdb_id: null,
    media_type: null,
    titolo: null,
    poster_path: null,
    stagione: null,
    episodio: null,
    abbinato_a_mano: false,
    posizione: 0,
    durata: null,
    secondi_visti: 0,
    visto_il: null,
    ...campi,
  }
}
