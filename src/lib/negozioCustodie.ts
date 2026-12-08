import { canaleYoutube, eYoutube } from './youtube'
import type { VideotecaComposta } from './elencoVideoteca'
import { nomeCategoria } from './fileVideo'
import { distinguiFile, nomeParte } from './partiFilm'
import { copertinaUrl } from './raccolte'
import { corrispondeRicerca } from './ricercaLista'
import type { VoceStreaming } from './streaming'
import type { Collection } from './types'
import { episodioConcluso, episodioIniziato, perStagione, prossimoDaGuardare, sigla, type EpisodioVideoteca, type GruppoSerie } from './videoteca'
import { contaComeVisto } from './fineVisione'

// Le custodie del negozio: una per film, una per serie, una per cofanetto (i
// film di una saga, insieme). Quali sono e cosa c'è sui loro dischi; dove
// vanno sugli scaffali lo decide negozio.ts.

export interface Disco {
  videoId: string
  file: string
  // Il titolo che il lettore mostra, come dalla videoteca.
  titoloLettore: string
  // Cosa c'è scritto sul disco: il film, o la serie.
  titolo: string
  anno: string | null
  // «S1E3», per le serie: quale episodio c'è sul disco.
  episodio: string | null
  // Di una serie con più stagioni, la stagione del disco (0: gli speciali).
  stagione?: number | null
  stato: 'nuovo' | 'riprendi' | 'visto'
  poster: string | null // percorso TMDB
  // Di un film: il suo titolo su TMDB (`movie-348`) e chi l'ha fatto. In un
  // cofanetto si sceglie un disco e se ne legge il retro, come di un film solo.
  chiave?: string
  registi?: string[]
  attori?: string[]
  // Di un film in più file, quale parte c'è sul disco: «Parte 2 · Stink Bomb».
  parte?: string
}

export interface Custodia {
  // La riga della videoteca: l'id del video per un film, la chiave della serie
  // o della saga.
  id: string
  titolo: string
  anno: string | null
  generi: number[]
  poster: string | null // percorso TMDB
  // La copertina scelta a mano per una saga: un indirizzo intero, che vince
  // sulla locandina.
  copertina?: string | null
  tipo: 'film' | 'serie' | 'cofanetto'
  // Un cofanetto che è un film solo in più dischi (le tre parti di Memories):
  // si apre come un cofanetto, ma si chiama film, e il suo retro è la trama.
  parti?: true
  // Quando è arrivata nella videoteca (ISO): il video più recente, per una
  // serie o un cofanetto. Fa gli «Ultimi arrivi» all'ingresso.
  aggiunto?: string | null
  // Le parole chiave di TMDB e il sottogenere scelto a mano: lo scaffale per
  // sottogenere (vedi sottogeneri.ts).
  parole?: string[]
  sottogenere?: string | null
  // La scheda della videoteca in cui sta (Film, Serie TV, Anime, Cartoni…):
  // la cartella di primo livello, o «Film»/«Serie» per chi non le usa.
  scheda: string
  // Chi l'ha fatto e chi c'è dentro, per gli scaffali per regista e attore e
  // per la ricerca. Vuoti finché il catalogo non ha risposto.
  registi: string[]
  attori: string[]
  // Le chiavi TMDB (`movie-348`, `tv-126308`) dei titoli che contiene: di un
  // cofanetto, i suoi film. Vuote se non è riconosciuto.
  chiavi: string[]
  // Di un video di YouTube, il canale o la playlist (la sua sottocartella): è
  // il suo scaffale, al posto del genere che TMDB non sa.
  canale?: string
  // Le locandine dei film di un cofanetto che non ha un'immagine sua (una
  // saga fatta dalla cartella, o a mano senza copertina): sullo scaffale si
  // vede il mosaico, non il primo film, che si scambiava per un film solo.
  mosaico?: string[]
  // I loghi degli studi che i film di quel cofanetto hanno in comune (Pixar,
  // Studio Ghibli): ne fanno la copertina, col mosaico sotto.
  loghi?: Studio[]
  // Titolo originale e inglese (e, in un cofanetto, i titoli dei suoi film):
  // si cerca anche con quelli.
  titoli: string[]
  // Il disco da proporre: il film, l'episodio da cui continuare, il primo
  // film del cofanetto non ancora visto.
  disco: Disco
  // Tutti i dischi: uno per un film, uno per film in un cofanetto, uno per
  // stagione in una serie (uno solo se ne ha una).
  dischi: Disco[]
  // Iniziato e non finito: l'ultima volta che lo si è guardato (ISO, vuoto se
  // non si sa). Fa lo scaffale «Continua a guardare» all'ingresso.
  inCorso?: string
  // La saga di TMDB di cui fa parte (un film, o i film di un cofanetto): la
  // custodia aperta dice quali dei suoi film nella videoteca mancano.
  saga?: { id: number; nome: string }
  // Quanto dura, in minuti, ciò che c'è sul disco proposto (di una serie un
  // episodio): il commesso lo fa stare nel tempo che si ha. Assente finché
  // il catalogo non l'ha detto.
  durata?: number | null
  // Per la maratona del commesso: di una serie quanti episodi restano da
  // vedere, di un cofanetto quanto dura ogni suo film (come i dischi).
  rimasti?: number
  durate?: (number | null)[]
}

// Iniziato e non finito, con la stessa soglia della riga del film.
export function statoFilm(voce: VoceStreaming | undefined): Disco['stato'] {
  if (!voce) return 'nuovo'
  if (voce.visto_il || contaComeVisto(voce.posizione, voce.durata, voce.secondi_visti ?? 0)) return 'visto'
  return voce.durata && voce.posizione / voce.durata > 0.02 ? 'riprendi' : 'nuovo'
}

// Sul disco di una serie c'è l'episodio che «▶ Continua» farebbe partire;
// finita la serie, il primo, per riguardarla.
function discoSerie(g: GruppoSerie, anno: string | null): Disco {
  return discoEpisodio(g, anno, prossimoDaGuardare(g.episodi), g.episodi[0])
}

function discoEpisodio(g: GruppoSerie, anno: string | null, prossimo: EpisodioVideoteca | null, primo: EpisodioVideoteca, stagione?: number | null): Disco {
  const e = prossimo ?? primo
  const s = sigla(e)
  return {
    videoId: e.id,
    file: e.file,
    titoloLettore: s ? `${g.titolo} · ${s}` : e.nome,
    titolo: g.titolo,
    anno,
    episodio: s,
    stato: !prossimo ? 'visto' : episodioIniziato(prossimo) ? 'riprendi' : 'nuovo',
    poster: g.posterPath,
    ...(stagione !== undefined ? { stagione } : {}),
  }
}

// Con più stagioni, la serie è un cofanetto: un disco per stagione. Su quello
// della stagione in corso c'è il disco di «▶ Continua» (lo stesso oggetto: il
// focus della custodia aperta va lì); sugli altri, il primo episodio non visto
// della stagione, o il primo se è finita.
function dischiSerie(g: GruppoSerie, anno: string | null, disco: Disco): Disco[] {
  const stagioni = perStagione(g.episodi)
  if (stagioni.length < 2) return [disco]
  return stagioni.map(({ stagione, episodi }) =>
    episodi.some((e) => e.id === disco.videoId)
      ? { ...disco, stagione }
      : discoEpisodio(g, anno, prossimoDaGuardare(episodi), episodi[0], stagione),
  )
}

// Regista (o chi ha creato la serie) e primi attori di un titolo, per chiave
// composta `${tipo}-${id}`.
export interface Persone {
  registi: string[]
  attori: string[]
  // Gli studi di produzione, col logo (vedi loghiCofanetto). Assenti finché
  // il catalogo non li ha dati.
  studi?: Studio[]
  // Le parole chiave di TMDB, per il sottogenere (vedi sottogeneri.ts).
  parole?: string[]
  // I minuti (di una serie, di un episodio).
  durata?: number | null
}

export interface Studio {
  nome: string
  logo: string | null // percorso TMDB
}

const unici = <T>(xs: T[]) => [...new Set(xs)]

// Una custodia per film, una per serie, e un cofanetto per ogni saga: i film
// della stessa saga (Alien, Transformers…) stanno insieme come nella
// videoteca, una custodia sola con un disco per film.
export function custodieDaVideoteca(
  composta: Pick<VideotecaComposta, 'film' | 'serieGruppi' | 'infoDi' | 'videoPerId'> & Partial<Pick<VideotecaComposta, 'saghe'>>,
  archivio: Map<string, VoceStreaming>,
  persone: Map<string, Persone> = new Map(),
  // La saga di TMDB di ogni film (`movie-348` → Alien), anche di quelli soli.
  sagheTmdb: Map<string, Collection | null> = new Map(),
  // Le miniature dei video di YouTube (vedi useMiniatureYoutube): la loro copertina.
  miniature: Map<string, string> = new Map(),
): Custodia[] {
  const sagaDi = (chiave: string) => {
    const s = sagheTmdb.get(chiave)
    return s ? { saga: { id: s.id, nome: s.name } } : {}
  }
  const film = composta.film.map(({ riga, video }): Custodia => {
    const voce = archivio.get(video.id)
    const chiave = voce?.tmdb_id && voce.media_type ? `${voce.media_type}-${voce.tmdb_id}` : ''
    const poster = voce?.poster_path ?? null
    const disco: Disco = {
      videoId: video.id,
      file: video.name,
      titoloLettore: riga.nome,
      titolo: riga.nome,
      anno: riga.anno,
      episodio: null,
      stato: statoFilm(voce),
      poster,
      ...(chiave ? { chiave, registi: persone.get(chiave)?.registi ?? [], attori: persone.get(chiave)?.attori ?? [] } : {}),
    }
    return {
      id: riga.id,
      titolo: riga.nome,
      anno: riga.anno,
      generi: riga.generi,
      poster,
      aggiunto: riga.aggiunto ?? null,
      tipo: 'film',
      scheda: video.categoria ? nomeCategoria(video.categoria) : 'Film',
      // Di YouTube: lo scaffale è il canale (o la playlist), la copertina la miniatura.
      ...(eYoutube(video) ? { canale: canaleYoutube(video), copertina: miniature.get(video.id) ?? null } : {}),
      chiavi: chiave ? [chiave] : [],
      registi: persone.get(chiave)?.registi ?? [],
      attori: persone.get(chiave)?.attori ?? [],
      parole: persone.get(chiave)?.parole,
      titoli: riga.titoli,
      disco,
      dischi: [disco],
      durata: persone.get(chiave)?.durata ?? null,
      ...sagaDi(chiave),
      ...(disco.stato === 'riprendi' ? { inCorso: riga.guardato ?? '' } : {}),
    }
  })
  const filmPerId = new Map(film.map((c) => [c.id, c]))

  // I cofanetti: i film delle saghe, nell'ordine d'uscita della saga.
  const inCofanetto = new Set<string>()
  const cofanetti = [...(composta.saghe?.values() ?? [])].flatMap((g): Custodia[] => {
    const suoi = g.ids.map((id) => filmPerId.get(id)).filter((c): c is Custodia => !!c)
    if (suoi.length < 2) return []
    for (const c of suoi) inCofanetto.add(c.id)
    const primo = suoi[0]
    const anni = suoi.map((c) => c.anno).filter((a): a is string => !!a).sort()
    // Si propone il primo film non ancora visto: chi ha visto i primi due
    // riprende dal terzo.
    // Di un film in parti ogni disco dice la sua parte, e la durata del film
    // (l'unica che il catalogo sa) si divide fra i dischi: tre volte la durata
    // intera, e il commesso lo scartava per una serata corta.
    const parti = g.saga.parti === true
    const nomiParti = parti ? distinguiFile(suoi.map((c) => c.disco.file)).map(nomeParte) : []
    const dischi = parti ? suoi.map((c, i) => ({ ...c.disco, parte: nomiParti[i] })) : suoi.map((c) => c.disco)
    const durate = suoi.map((c) => (parti && c.durata ? Math.round(c.durata / suoi.length) : (c.durata ?? null)))
    const quale = Math.max(0, suoi.findIndex((c) => c.disco.stato !== 'visto'))
    const disco = dischi[quale]
    return [
      {
        id: g.chiave,
        titolo: g.saga.name,
        anno: anni[0] ?? null,
        generi: unici(suoi.flatMap((c) => c.generi)),
        // La locandina della saga di TMDB, o la copertina scelta per una saga
        // fatta a mano. Senza (una saga dalla cartella, o a mano senza
        // copertina) il mosaico dei suoi film, e la prima locandina resta per
        // chi non sa disegnare un mosaico.
        poster: (!g.saga.daCartella && g.saga.posterPath) || suoi.map((c) => c.poster).find((p) => !!p) || null,
        // Una cartella di YouTube: la miniatura del primo video, e lo scaffale è la cartella.
        copertina: g.saga.listaId ? copertinaUrl(g.saga.copertina ?? null, 'w780') : g.saga.youtube ? (suoi.map((c) => c.copertina).find((u) => !!u) ?? null) : null,
        ...(g.saga.youtube ? { canale: g.saga.name } : {}),
        mosaico: (!g.saga.daCartella && g.saga.posterPath) || (g.saga.listaId && g.saga.copertina) || g.saga.youtube ? undefined : suoi.flatMap((c) => c.poster ?? []).slice(0, 4),
        chiavi: unici(suoi.flatMap((c) => c.chiavi)),
        aggiunto: suoi.map((c) => c.aggiunto ?? '').sort().pop() || null,
        loghi: g.saga.daCartella ? loghiCofanetto(g.saga.name, suoi.map((c) => persone.get(c.chiavi[0] ?? '')?.studi)) : undefined,
        tipo: 'cofanetto',
        ...(parti ? { parti } : {}),
        scheda: primo.scheda,
        registi: unici(suoi.flatMap((c) => c.registi)),
        attori: unici(suoi.flatMap((c) => c.attori)),
        parole: unici(suoi.flatMap((c) => c.parole ?? [])),
        // Cercando un film del cofanetto si trova il cofanetto.
        titoli: unici(suoi.flatMap((c) => [c.titolo, ...c.titoli])),
        disco: { ...disco, stato: suoi.every((c) => c.disco.stato === 'visto') ? 'visto' : disco.stato },
        dischi,
        durata: durate[quale],
        durate,
        // Una saga di TMDB (`saga-8091`): quelle fatte a mano o dalla cartella non hanno un elenco da confrontare.
        ...(/^saga-(\d+)$/.test(g.saga.chiave) && !g.saga.listaId && !g.saga.daCartella ? { saga: { id: Number(g.saga.chiave.slice(5)), nome: g.saga.name } } : {}),
        // Un film del cofanetto lasciato a metà: il cofanetto è in corso.
        ...(suoi.some((c) => c.inCorso !== undefined) ? { inCorso: suoi.map((c) => c.inCorso ?? '').sort().pop() } : {}),
      },
    ]
  })

  const serie = composta.serieGruppi
    .filter((g) => g.episodi.length > 0)
    .map((g): Custodia => {
      const info = composta.infoDi(g.tmdb)
      // La scheda della serie è quella dei suoi episodi.
      const categoria = composta.videoPerId.get(g.ids[0])?.categoria
      const proposto = discoSerie(g, info.anno)
      const dischi = dischiSerie(g, info.anno, proposto)
      const disco = dischi.find((d) => d.videoId === proposto.videoId) ?? proposto
      return {
        id: g.chiave,
        titolo: g.titolo,
        anno: info.anno,
        generi: info.generi,
        poster: g.posterPath,
        // Un episodio nuovo riporta la serie fra gli ultimi arrivi.
        aggiunto: g.ids.map((id) => composta.videoPerId.get(id)?.aggiunto ?? '').sort().pop() || null,
        tipo: 'serie',
        scheda: categoria ? nomeCategoria(categoria) : 'Serie',
        chiavi: g.tmdb ? [g.tmdb] : [],
        registi: persone.get(g.tmdb)?.registi ?? [],
        attori: persone.get(g.tmdb)?.attori ?? [],
        parole: persone.get(g.tmdb)?.parole,
        titoli: info.titoli,
        disco,
        dischi,
        durata: persone.get(g.tmdb)?.durata ?? null,
        rimasti: g.episodi.filter((e) => !episodioConcluso(e)).length,
        // Cominciata (un episodio visto o lasciato a metà) e non finita.
        ...(disco.stato !== 'visto' && g.episodi.some((e) => episodioConcluso(e) || episodioIniziato(e))
          ? { inCorso: g.episodi.map((e) => e.guardato ?? '').sort().pop() }
          : {}),
      }
    })
  return [...film.filter((c) => !inCofanetto.has(c.id)), ...cofanetti, ...serie]
}

// Gli studi di una raccolta fatta dalla cartella («Disney-Pixar», «Studio
// Ghibli»), per farne la copertina: quelli che hanno TUTTI i suoi film, col
// logo. Se il nome della cartella ne nomina qualcuno, quelli («Disney-Pixar»:
// Disney e Pixar, non Walt Disney Animation Studios); altrimenti il primo, se
// è uno solo. Finché manca uno dei film non si decide: un logo indovinato su
// metà raccolta sarebbe peggio del mosaico.
const normale = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()

export function loghiCofanetto(nomeCartella: string, studiPerFilm: (Studio[] | undefined)[]): Studio[] | undefined {
  if (studiPerFilm.length < 2 || studiPerFilm.some((s) => !s)) return undefined
  const [primo, ...altri] = studiPerFilm as Studio[][]
  const comuni = primo.filter((st) => st.logo && altri.every((a) => a.some((o) => o.nome === st.nome)))
  if (comuni.length === 0) return undefined
  const cartella = ` ${normale(nomeCartella)} `
  // Un nome si conta nella cartella anche senza le parole di contorno: «Walt
  // Disney Pictures» è nominato da «Disney».
  const parole = (n: string) => normale(n).split(' ').filter((p) => p.length >= 4 && !['pictures', 'studios', 'studio', 'animation', 'films', 'entertainment', 'productions', 'company'].includes(p))
  const nominati = comuni.filter((st) => normale(st.nome).length > 0 && (cartella.includes(` ${normale(st.nome)} `) || parole(st.nome).some((p) => cartella.includes(` ${p} `))))
  if (nominati.length > 0) {
    // Uno per parola della cartella: «Disney» non deve portare tre loghi Disney.
    const visti = new Set<string>()
    return nominati
      .filter((st) => {
        const chiave = parole(st.nome).find((p) => cartella.includes(` ${p} `)) ?? normale(st.nome)
        if (visti.has(chiave)) return false
        visti.add(chiave)
        return true
      })
      .sort((a, b) => cartella.indexOf(` ${parole(a.nome)[0] ?? normale(a.nome)} `) - cartella.indexOf(` ${parole(b.nome)[0] ?? normale(b.nome)} `))
      .slice(0, 2)
  }
  return comuni.length === 1 ? comuni : undefined
}

// Le chiavi dei titoli riconosciuti (`movie-348`, `tv-126308`), per chiedere
// al catalogo registi e attori.
export function chiaviTitoli(composta: Pick<VideotecaComposta, 'film' | 'serieGruppi'>, archivio: Map<string, VoceStreaming>): string[] {
  const film = composta.film.flatMap(({ video }) => {
    const voce = archivio.get(video.id)
    return voce?.tmdb_id && voce.media_type ? [`${voce.media_type}-${voce.tmdb_id}`] : []
  })
  return [...new Set([...film, ...composta.serieGruppi.map((g) => g.tmdb).filter(Boolean)])].sort()
}

// I film delle raccolte fatte dalla cartella: di questi servono anche gli
// studi, per la copertina del loro cofanetto (loghiCofanetto).
export function chiaviPerLoghi(composta: Partial<Pick<VideotecaComposta, 'saghe'>>, archivio: Map<string, VoceStreaming>): string[] {
  return [...(composta.saghe?.values() ?? [])]
    .filter((g) => g.saga.daCartella)
    .flatMap((g) => g.ids.flatMap((id) => {
      const v = archivio.get(id)
      return v?.tmdb_id && v.media_type ? [`${v.media_type}-${v.tmdb_id}`] : []
    }))
    .sort()
}

// Quanti dischi, e di cosa: «3 film», «3 parti», «2 stagioni». Niente per un
// film solo o una serie di una stagione.
export function quantiDischi(c: Custodia): string | null {
  if (c.tipo === 'cofanetto') return `${c.dischi.length} ${c.parti ? 'parti' : 'film'}`
  return c.tipo === 'serie' && c.dischi.length > 1 ? `${c.dischi.length} stagioni` : null
}

// Il nome di una stagione sul disco e nell'elenco della custodia.
export function nomeStagione(stagione: number | null | undefined): string {
  return stagione === 0 ? 'Speciali' : stagione == null ? 'Altri episodi' : `Stagione ${stagione}`
}

// Ciò che dice un disco: riprendere, guardare o riguardare, e quale episodio.
export function etichettaDisco(d: Disco): string {
  const verbo = d.stato === 'riprendi' ? 'Riprendi' : d.stato === 'visto' ? 'Riguarda' : 'Guarda'
  return `▶ ${verbo} «${d.titolo}»${d.episodio ? ` · ${d.episodio}` : ''}`
}

// ── Cosa si mette sugli scaffali ────────────────────────────────────────────

// Le schede presenti, con quante custodie ciascuna: nell'ordine della
// videoteca (`ordine`, da schedeCategorie), poi le altre.
export function schedeNegozio(custodie: Custodia[], ordine: string[] = []): { nome: string; quante: number }[] {
  const conta = new Map<string, number>()
  for (const c of custodie) conta.set(c.scheda, (conta.get(c.scheda) ?? 0) + 1)
  const posto = (n: string) => (ordine.includes(n) ? ordine.indexOf(n) : ordine.length)
  return [...conta.entries()].map(([nome, quante]) => ({ nome, quante })).sort((a, b) => posto(a.nome) - posto(b.nome) || a.nome.localeCompare(b.nome, 'it'))
}

// Solo una scheda (null = tutte), e solo ciò che risponde alla ricerca: per
// titolo, anche originale, e per nome di regista o attore, come si cercherebbe
// in un catalogo.
export function filtraCustodie(custodie: Custodia[], { scheda, cerca }: { scheda: string | null; cerca: string }): Custodia[] {
  return custodie.filter((c) => (scheda === null || c.scheda === scheda) && corrispondeRicerca(cerca, [c.titolo, ...c.titoli, ...c.registi, ...c.attori]))
}

// La custodia di un titolo del catalogo (`movie-348`): un film di una saga sta
// nel suo cofanetto. Undefined se nella videoteca non c'è.
export function custodiaDi(custodie: Custodia[], chiave: string): Custodia | undefined {
  return custodie.find((c) => c.chiavi.includes(chiave))
}
