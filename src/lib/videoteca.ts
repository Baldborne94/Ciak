import { corrispondeRicerca, normalizzaRicerca } from './ricercaLista'
import { analizzaNomeFilm, cartellaRaccolta, filmDaCercare, stagioneDaCartella } from './sottotitoli'
import type { VoceStreaming } from './streaming'
import { arrivatoAllaFine, contaComeVisto } from './fineVisione'

// Cercare, filtrare e ordinare la videoteca: con centinaia di file l'ordine
// alfabetico dei nomi da solo non basta più per ritrovare qualcosa.

export type OrdineVideoteca = 'titolo' | 'anno-desc' | 'anno-asc' | 'aggiunti' | 'guardati'

export const ORDINI_VIDEOTECA: { value: OrdineVideoteca; label: string }[] = [
  { value: 'titolo', label: 'Titolo (A-Z)' },
  { value: 'anno-desc', label: 'Anno: più recenti' },
  { value: 'anno-asc', label: 'Anno: più vecchi' },
  { value: 'aggiunti', label: 'Aggiunti di recente' },
  { value: 'guardati', label: 'Guardati di recente' },
]

export interface RigaVideoteca {
  id: string
  nome: string // il titolo mostrato
  filmSaga?: string[]
  file: string // il nome del file, anche lui ricercabile
  anno: string | null
  generi: number[]
  titoli: string[] // originale e inglese, per la ricerca
  aggiunto: string | null // quando è arrivato nella cartella (ISO)
  guardato: string | null // l'ultima volta che lo si è guardato (ISO)
  // Senza titolo, senza copertina o con episodi senza numero: da sistemare a
  // mano con «Scegli il titolo».
  daSistemare?: boolean
}

// Un genere scelto (id di TMDB) o null per tutti; la ricerca guarda titolo,
// titolo originale e inglese, e nome del file. `daSistemare`: solo le righe
// che hanno bisogno di una mano.
export function filtraVideoteca(
  righe: RigaVideoteca[],
  { query, genere, daSistemare = false }: { query: string; genere: number | null; daSistemare?: boolean },
): RigaVideoteca[] {
  return righe.filter(
    (r) =>
      (!daSistemare || !!r.daSistemare) &&
      (genere === null || r.generi.includes(genere)) &&
      corrispondeRicerca(query, [r.nome, r.file, ...r.titoli]),
  )
}

// Una serie da sistemare: non riconosciuta, senza copertina, o con episodi
// che non si sa dove mettere («Altri episodi»: né stagione né numero).
export function serieDaSistemare(g: Pick<GruppoSerie, 'tmdb' | 'posterPath' | 'episodi'>): boolean {
  return problemaSerie({ riconosciuta: !!g.tmdb, poster: g.posterPath, episodi: g.episodi }) !== null
}

// Cosa non va in un titolo «da sistemare», detto accanto a lui: il filtro li
// metteva insieme senza dire perché, e non si sapeva cosa fare. Null se va bene.
export function problemaFilm(voce: { tmdb_id: number | null; poster_path: string | null } | undefined): string | null {
  if (!voce?.tmdb_id) return 'Non riconosciuto: premi ✎ e digli qual è'
  return voce.poster_path ? null : 'Senza copertina: premi ✎ e scegline un’altra'
}

export function problemaSerie({ riconosciuta, poster, episodi }: { riconosciuta: boolean; poster: string | null; episodi: Pick<EpisodioVideoteca, 'stagione'>[] }): string | null {
  if (!riconosciuta) return 'Serie non riconosciuta: aprila per sceglierne il titolo'
  const senzaNumero = episodi.filter((e) => e.stagione === null).length
  if (senzaNumero > 0) return `${senzaNumero === 1 ? '1 file' : `${senzaNumero} file`} senza numero di episodio: stanno negli «Altri episodi»`
  return poster ? null : 'Senza copertina: aprila per sceglierne il titolo'
}

// «S1E2» prima di «S1E10»: il confronto numerico tiene gli episodi in ordine.
const perNome = (a: RigaVideoteca, b: RigaVideoteca) =>
  a.nome.localeCompare(b.nome, 'it', { numeric: true, sensitivity: 'base' })

// In fondo ciò che non ha il dato (anno sconosciuto, mai guardato), in ordine
// di titolo: un titolo senza anno non deve finire in testa agli «più recenti».
function perCampo(campo: (r: RigaVideoteca) => string | null, discendente: boolean) {
  return (a: RigaVideoteca, b: RigaVideoteca) => {
    const va = campo(a)
    const vb = campo(b)
    if (va && vb && va !== vb) return discendente ? vb.localeCompare(va) : va.localeCompare(vb)
    if (va && !vb) return -1
    if (!va && vb) return 1
    return perNome(a, b)
  }
}

export function ordinaVideoteca(righe: RigaVideoteca[], ordine: OrdineVideoteca): RigaVideoteca[] {
  const confronto =
    ordine === 'anno-desc'
      ? perCampo((r) => r.anno, true)
      : ordine === 'anno-asc'
        ? perCampo((r) => r.anno, false)
        : ordine === 'aggiunti'
          ? perCampo((r) => r.aggiunto, true)
          : ordine === 'guardati'
            ? perCampo((r) => r.guardato, true)
            : perNome
  return [...righe].sort(confronto)
}

// I generi presenti nella videoteca, con quanti titoli ciascuno: il filtro
// propone solo quelli che trovano qualcosa.
export function generiPresenti(righe: RigaVideoteca[], nomi: Map<number, string>): { id: number; nome: string; quanti: number }[] {
  const conta = new Map<number, number>()
  for (const r of righe) for (const g of new Set(r.generi)) conta.set(g, (conta.get(g) ?? 0) + 1)
  return [...conta.entries()]
    .filter(([id]) => nomi.has(id))
    .map(([id, quanti]) => ({ id, nome: nomi.get(id) as string, quanti }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'it'))
}

// ── Le serie: una riga sola, divisa per stagioni ────────────────────────────
// Con South Park in videoteca (più di 300 episodi) una riga per file rendeva
// l'elenco inservibile: gli episodi si raccolgono sotto la loro serie.

export interface EpisodioVideoteca {
  id: string
  nome: string // ciò che si mostra della riga (il file senza estensione)
  file: string
  stagione: number | null
  episodio: number | null
  visto: boolean
  posizione: number
  secondiVisti: number // il tempo guardato davvero, senza i salti
  durata: number | null
  guardato: string | null // l'ultima volta che lo si è guardato (ISO)
}

// Stagione ed episodio in ordine numerico; gli speciali (stagione 0) dopo le
// stagioni vere, e chi non ha niente in fondo, per nome.
export function ordinaEpisodi(episodi: EpisodioVideoteca[]): EpisodioVideoteca[] {
  const n = (x: number | null) => (x === null ? Number.MAX_SAFE_INTEGER : x === 0 ? Number.MAX_SAFE_INTEGER - 1 : x)
  return [...episodi].sort(
    (a, b) =>
      n(a.stagione) - n(b.stagione) ||
      n(a.episodio) - n(b.episodio) ||
      a.nome.localeCompare(b.nome, 'it', { numeric: true }),
  )
}

// Iniziato e non finito: oltre il 2%, come la barra della lista, e con almeno
// un minuto guardato davvero. La sola posizione non basta: aprire l'OAD 8 per
// provare il lettore, o spostare la barra, lo faceva «da riprendere», e la
// serie proponeva quello invece del primo episodio.
const SECONDI_PER_INIZIATO = 60

// Visto: spuntato, o guardato fino in fondo con la stessa regola del lettore.
// Un episodio finito prima di essere riconosciuto non era stato spuntato, e
// la serie proponeva di «riprenderlo» invece di passare al successivo.
export function episodioConcluso(e: EpisodioVideoteca): boolean {
  return e.visto || contaComeVisto(e.posizione, e.durata, e.secondiVisti)
}

export function episodioIniziato(e: EpisodioVideoteca): boolean {
  // Arrivato alla fine non si «riprende»: ripartirebbe da capo.
  if (episodioConcluso(e) || e.secondiVisti < SECONDI_PER_INIZIATO || arrivatoAllaFine(e.posizione, e.durata)) return false
  return e.durata ? e.posizione / e.durata > 0.02 : e.posizione > 30
}

const piuRecente = (a: EpisodioVideoteca, b: EpisodioVideoteca) => (b.guardato ?? '').localeCompare(a.guardato ?? '')

// L'episodio che «▶ Continua» fa partire: quello lasciato a metà più di
// recente; altrimenti quello dopo l'ultimo finito; altrimenti il primo non
// visto. Seguire l'ultimo visto, e non il primo non visto in assoluto, vuol
// dire che chi guarda solo la terza stagione non viene rimandato alla prima.
//
// Un episodio lasciato a metà vince solo se è stato toccato dopo l'ultimo
// finito: S8E14 aperto mesi fa e mai concluso faceva «Riprendi S8E14» a chi
// aveva poi visto S9E1–6.
export function prossimoDaGuardare(episodi: EpisodioVideoteca[]): EpisodioVideoteca | null {
  const ordinati = ordinaEpisodi(episodi)
  const iniziato = ordinati.filter(episodioIniziato).sort(piuRecente)[0]
  const ultimoVisto = ordinati.filter(episodioConcluso).sort(piuRecente)[0]
  if (iniziato && (iniziato.guardato ?? '') >= (ultimoVisto?.guardato ?? '')) return iniziato
  if (ultimoVisto) {
    const dopo = ordinati.slice(ordinati.indexOf(ultimoVisto) + 1).find((e) => !episodioConcluso(e))
    if (dopo) return dopo
  }
  return ordinati.find((e) => !episodioConcluso(e)) ?? null
}

export function perStagione(episodi: EpisodioVideoteca[]): { stagione: number | null; episodi: EpisodioVideoteca[] }[] {
  const gruppi: { stagione: number | null; episodi: EpisodioVideoteca[] }[] = []
  for (const e of ordinaEpisodi(episodi)) {
    const ultimo = gruppi[gruppi.length - 1]
    if (ultimo && ultimo.stagione === e.stagione) ultimo.episodi.push(e)
    else gruppi.push({ stagione: e.stagione, episodi: [e] })
  }
  return gruppi
}

// «S0E8» non lo capisce nessuno: la stagione 0 sono gli speciali.
export function sigla(e: Pick<EpisodioVideoteca, 'stagione' | 'episodio'>): string | null {
  if (e.stagione === null || e.episodio === null) return null
  return e.stagione === 0 ? `Speciale ${e.episodio}` : `S${e.stagione}E${e.episodio}`
}

// ── Quali file sono episodi, e di quale serie ───────────────────────────────

export interface VideoDaRaggruppare {
  id: string
  name: string
  cartella: string | null
  serie: string | null
  voce?: Pick<
    VoceStreaming,
    | 'tmdb_id'
    | 'media_type'
    | 'titolo'
    | 'stagione'
    | 'episodio'
    | 'visto_il'
    | 'posizione'
    | 'secondi_visti'
    | 'durata'
    | 'updated_at'
    | 'poster_path'
  > | null
}

export interface GruppoSerie {
  chiave: string // `tv-${id}` se riconosciuta su TMDB, altrimenti `cartella-…`
  // Il nome della cartella, normalizzato: non cambia quando la serie viene
  // riconosciuta, ed è ciò che ricorda quali serie sono aperte.
  cartella: string
  titolo: string
  tmdb: string // la chiave dei dati di TMDB (anno, generi), '' se non riconosciuta
  posterPath: string | null
  episodi: EpisodioVideoteca[]
  ids: string[]
}

// La serie di un file secondo le cartelle: «South Park (1997)/Season 03/…» e
// «South Park S01E01.mp4» sono la stessa serie.
function nomeSerieDaFile(v: Pick<VideoDaRaggruppare, 'name' | 'cartella' | 'serie'>): { chiave: string; nome: string } {
  const letto = filmDaCercare(v.name, v.cartella, v.serie)
  const grezzo = v.serie ?? (letto.stagione !== undefined && v.cartella && stagioneDaCartella(v.cartella) === null ? v.cartella : null) ?? letto.titolo
  // «Shingeki no Kyojin [10bits x265]» si mostra senza le etichette della
  // release; l'anno, se c'è, resta: distingue i remake.
  return serieDaNome(grezzo)
}

function serieDaNome(grezzo: string): { chiave: string; nome: string } {
  const pulito = analizzaNomeFilm(grezzo)
  const nome = pulito.anno !== undefined ? `${pulito.titolo} (${pulito.anno})` : pulito.titolo
  return { chiave: normalizzaRicerca(pulito.titolo), nome }
}

// La stessa chiave di cartella, per chi deve riconoscere un episodio dalla
// serie dei suoi vicini (il riconoscimento) senza raggrupparli.
export function chiaveSerie(v: { name: string; cartella: string | null; serie?: string | null }): string {
  return nomeSerieDaFile({ ...v, serie: v.serie ?? null }).chiave
}

// Gli episodi raccolti per serie e i file che restano a sé (i film, e un
// episodio isolato e non riconosciuto). Un episodio non ancora riconosciuto
// va sotto la serie riconosciuta della stessa cartella: altrimenti la stessa
// serie compariva due volte, una con gli episodi abbinati a TMDB e una con
// gli altri.
// La chiave di un episodio nel diario della serie (user_episodes), quello che
// legge la Sala: id TMDB della serie, stagione, episodio.
export function episodioNelDiario(tvId: number | string, stagione: number, episodio: number): string {
  return `${tvId}-${stagione}-${episodio}`
}

// `diario`: gli episodi spuntati nel diario delle serie (episodioNelDiario →
// quando). Un episodio è visto anche così, non solo se il lettore l'ha visto
// finire: la stagione spuntata dalla scheda della serie, o vista prima di
// averla nella cartella, in videoteca risultava ancora da vedere. E il quando
// conta: «Continua» riparte dopo l'ultimo visto, come la Sala.
export function raggruppaSerie(
  video: VideoDaRaggruppare[],
  diario: Map<string, string> = new Map(),
): { sciolti: string[]; serie: GruppoSerie[] } {
  const riconosciute = new Map<string, { chiave: string; titolo: string }>()
  for (const v of video) {
    if (v.voce?.media_type !== 'tv' || !v.voce.tmdb_id) continue
    const { chiave } = nomeSerieDaFile(v)
    if (!riconosciute.has(chiave)) riconosciute.set(chiave, { chiave: `tv-${v.voce.tmdb_id}`, titolo: v.voce.titolo ?? chiave })
  }

  // Le cartelle che contengono episodi: un file senza numero accanto a loro
  // («Elements of Chernobyl/Vichnaya Pamyat.mp4») è un episodio di quella
  // serie, non un film col nome della cartella. Non un pacchetto di film.
  const conEpisodi = new Set<string>()
  for (const v of video) {
    if (v.cartella && !cartellaRaccolta(v.cartella) && filmDaCercare(v.name, v.cartella, v.serie).stagione !== undefined) conEpisodi.add(v.cartella)
  }

  const gruppi = new Map<string, GruppoSerie & { riconosciuta: boolean }>()
  const sciolti: string[] = []
  for (const v of video) {
    const voce = v.voce ?? null
    const letto = filmDaCercare(v.name, v.cartella, v.serie)
    const tv = voce?.media_type === 'tv' && !!voce.tmdb_id
    // Un file già riconosciuto come film resta un film anche accanto agli
    // episodi: «Cowboy Bebop/Knockin' on Heaven's Door» è il film della serie.
    const film = voce?.media_type === 'movie' && !!voce.tmdb_id
    const vicino = !tv && !film && letto.stagione === undefined && !v.serie && !!v.cartella && conEpisodi.has(v.cartella)
    const daCartella = vicino ? serieDaNome(v.cartella as string) : nomeSerieDaFile(v)
    // Basta la stagione: un mezzo episodio è uno speciale senza numero. Un file
    // riconosciuto come film (a mano: il riconoscimento non dà mai un film a un
    // nome da episodio) resta un film, qualunque cosa dica il nome.
    const episodico = !film && (tv || letto.stagione !== undefined || !!v.serie || vicino)
    if (!episodico) {
      sciolti.push(v.id)
      continue
    }
    const nota = tv ? { chiave: `tv-${voce?.tmdb_id}`, titolo: voce?.titolo ?? daCartella.nome } : riconosciute.get(daCartella.chiave)
    const chiave = nota?.chiave ?? `cartella-${daCartella.chiave}`
    const g = gruppi.get(chiave) ?? {
      chiave,
      cartella: daCartella.chiave,
      titolo: nota?.titolo ?? daCartella.nome,
      tmdb: nota ? chiave : '',
      posterPath: null,
      episodi: [],
      ids: [],
      riconosciuta: !!nota,
    }
    if (!g.posterPath && voce?.poster_path) g.posterPath = voce.poster_path
    // Un mezzo episodio («S01E13.5») salvato prima come E13: vale il nome.
    const mezzo = letto.stagione === 0 && letto.episodio === undefined
    const stagione = mezzo ? 0 : (voce?.stagione ?? letto.stagione ?? null)
    const episodio = mezzo ? null : (voce?.episodio ?? letto.episodio ?? null)
    const nelDiario = g.tmdb !== '' && stagione !== null && episodio !== null ? diario.get(episodioNelDiario(g.tmdb.slice('tv-'.length), stagione, episodio)) : undefined
    const nelLettore = voce && voce.posizione > 0 ? (voce.updated_at ?? null) : null
    g.episodi.push({
      id: v.id,
      nome: v.name.replace(/\.[a-z0-9]{2,4}$/i, ''),
      file: v.name,
      stagione,
      episodio,
      visto: !!nelDiario || !!voce?.visto_il || (!!voce && contaComeVisto(voce.posizione, voce.durata, voce.secondi_visti ?? 0)),
      posizione: voce?.posizione ?? 0,
      secondiVisti: voce?.secondi_visti ?? 0,
      durata: voce?.durata ?? null,
      // La più recente fra il lettore e il diario (date ISO: si confrontano come testo).
      guardato: nelDiario && (!nelLettore || nelDiario > nelLettore) ? nelDiario : nelLettore,
    })
    g.ids.push(v.id)
    gruppi.set(chiave, g)
  }

  const serie: GruppoSerie[] = []
  for (const { riconosciuta, ...g } of gruppi.values()) {
    // Un solo episodio di una serie non riconosciuta resta un video qualunque.
    if (!riconosciuta && g.ids.length < 2) sciolti.push(...g.ids)
    else serie.push(g)
  }
  return { sciolti, serie }
}
