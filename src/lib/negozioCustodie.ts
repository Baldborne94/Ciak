import type { VideotecaComposta } from './elencoVideoteca'
import { nomeCategoria } from './fileVideo'
import { copertinaUrl } from './raccolte'
import { corrispondeRicerca } from './ricercaLista'
import type { VoceStreaming } from './streaming'
import { episodioIniziato, prossimoDaGuardare, sigla, type GruppoSerie } from './videoteca'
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
  stato: 'nuovo' | 'riprendi' | 'visto'
  poster: string | null // percorso TMDB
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
  // Le locandine dei film di un cofanetto che non ha un'immagine sua (una
  // saga fatta dalla cartella, o a mano senza copertina): sullo scaffale si
  // vede il mosaico, non il primo film, che si scambiava per un film solo.
  mosaico?: string[]
  // Titolo originale e inglese (e, in un cofanetto, i titoli dei suoi film):
  // si cerca anche con quelli.
  titoli: string[]
  // Il disco da proporre: il film, l'episodio da cui continuare, il primo
  // film del cofanetto non ancora visto.
  disco: Disco
  // Tutti i dischi: uno per un film o una serie, uno per film in un cofanetto.
  dischi: Disco[]
}

// Iniziato e non finito, con la stessa soglia della riga del film.
function statoFilm(voce: VoceStreaming | undefined): Disco['stato'] {
  if (!voce) return 'nuovo'
  if (voce.visto_il || contaComeVisto(voce.posizione, voce.durata, voce.secondi_visti ?? 0)) return 'visto'
  return voce.durata && voce.posizione / voce.durata > 0.02 ? 'riprendi' : 'nuovo'
}

// Sul disco di una serie c'è l'episodio che «▶ Continua» farebbe partire;
// finita la serie, il primo, per riguardarla.
function discoSerie(g: GruppoSerie, anno: string | null): Disco {
  const prossimo = prossimoDaGuardare(g.episodi)
  const e = prossimo ?? g.episodi[0]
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
  }
}

// Regista (o chi ha creato la serie) e primi attori di un titolo, per chiave
// composta `${tipo}-${id}`.
export interface Persone {
  registi: string[]
  attori: string[]
}

const NESSUNO: Persone = { registi: [], attori: [] }
const unici = <T>(xs: T[]) => [...new Set(xs)]

// Una custodia per film, una per serie, e un cofanetto per ogni saga: i film
// della stessa saga (Alien, Transformers…) stanno insieme come nella
// videoteca, una custodia sola con un disco per film.
export function custodieDaVideoteca(
  composta: Pick<VideotecaComposta, 'film' | 'serieGruppi' | 'infoDi' | 'videoPerId'> & Partial<Pick<VideotecaComposta, 'saghe'>>,
  archivio: Map<string, VoceStreaming>,
  persone: Map<string, Persone> = new Map(),
): Custodia[] {
  const film = composta.film.map(({ riga, video }): Custodia => {
    const voce = archivio.get(video.id)
    const chiave = voce?.tmdb_id && voce.media_type ? `${voce.media_type}-${voce.tmdb_id}` : ''
    const poster = voce?.poster_path ?? null
    const disco: Disco = { videoId: video.id, file: video.name, titoloLettore: riga.nome, titolo: riga.nome, anno: riga.anno, episodio: null, stato: statoFilm(voce), poster }
    return {
      id: riga.id,
      titolo: riga.nome,
      anno: riga.anno,
      generi: riga.generi,
      poster,
      tipo: 'film',
      scheda: video.categoria ? nomeCategoria(video.categoria) : 'Film',
      chiavi: chiave ? [chiave] : [],
      ...(persone.get(chiave) ?? NESSUNO),
      titoli: riga.titoli,
      disco,
      dischi: [disco],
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
    const disco = suoi.find((c) => c.disco.stato !== 'visto')?.disco ?? primo.disco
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
        copertina: g.saga.listaId ? copertinaUrl(g.saga.copertina ?? null, 'w780') : null,
        mosaico: (!g.saga.daCartella && g.saga.posterPath) || (g.saga.listaId && g.saga.copertina) ? undefined : suoi.flatMap((c) => c.poster ?? []).slice(0, 4),
        chiavi: unici(suoi.flatMap((c) => c.chiavi)),
        tipo: 'cofanetto',
        scheda: primo.scheda,
        registi: unici(suoi.flatMap((c) => c.registi)),
        attori: unici(suoi.flatMap((c) => c.attori)),
        // Cercando un film del cofanetto si trova il cofanetto.
        titoli: unici(suoi.flatMap((c) => [c.titolo, ...c.titoli])),
        disco: { ...disco, stato: suoi.every((c) => c.disco.stato === 'visto') ? 'visto' : disco.stato },
        dischi: suoi.map((c) => c.disco),
      },
    ]
  })

  const serie = composta.serieGruppi
    .filter((g) => g.episodi.length > 0)
    .map((g): Custodia => {
      const info = composta.infoDi(g.tmdb)
      // La scheda della serie è quella dei suoi episodi.
      const categoria = composta.videoPerId.get(g.ids[0])?.categoria
      const disco = discoSerie(g, info.anno)
      return {
        id: g.chiave,
        titolo: g.titolo,
        anno: info.anno,
        generi: info.generi,
        poster: g.posterPath,
        tipo: 'serie',
        scheda: categoria ? nomeCategoria(categoria) : 'Serie',
        chiavi: g.tmdb ? [g.tmdb] : [],
        ...(persone.get(g.tmdb) ?? NESSUNO),
        titoli: info.titoli,
        disco,
        dischi: [disco],
      }
    })
  return [...film.filter((c) => !inCofanetto.has(c.id)), ...cofanetti, ...serie]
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
