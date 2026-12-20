import { eYoutube } from './youtube'
import { titoloVideo, type VideoFile } from './fileVideo'
import type { Raccolta } from './raccolte'
import { raggruppaPerCartella, raggruppaSaghe, raggruppaYoutube, unisciSaghe, type GruppoSaga } from './saghe'
import { distinguiFile, numeroParte, sonoParti } from './partiFilm'
import { titoloDaMostrare, type VoceStreaming } from './streaming'
import { posterUrl } from './tmdb'
import type { InfoTitoli } from './useInfoTitoli'
import { raggruppaSerie, serieDaSistemare, sigla, type GruppoSerie, type RigaVideoteca } from './videoteca'

export interface FilmDellElenco {
  riga: RigaVideoteca
  video: VideoFile
}

// Un film fra cui comporre una saga fatta a mano.
export interface FilmPerSaga {
  chiave: string
  titolo: string
  anno: string | null
  poster: string | null
}

// Le righe della videoteca per i video di una scheda, con ciò che serve a
// cercarle e ordinarle. Ogni video è un film o l'episodio di una serie: gli
// episodi si raccolgono sotto la loro serie (`raggruppaSerie`), i film della
// stessa saga in una cartella sola (`raggruppaSaghe`), gli altri film restano
// una riga ciascuno.
export function componiVideoteca(
  mostrati: VideoFile[],
  archivio: Map<string, VoceStreaming>,
  info: InfoTitoli,
  raccolte: Raccolta[],
  // Gli episodi spuntati nel diario delle serie (vedi raggruppaSerie).
  vistiNelDiario: Map<string, string> = new Map(),
) {
  const infoDi = (chiave: string) => ({
    anno: info.anni.get(chiave) ?? null,
    generi: info.generi.get(chiave) ?? [],
    titoli: info.titoli.get(chiave) ?? [],
  })
  const videoPerId = new Map(mostrati.map((v) => [v.id, v]))
  // I video di YouTube non sono episodi: «Parte 2» nel titolo non fa una serie.
  const raggruppati = raggruppaSerie(
    mostrati.filter((v) => !eYoutube(v)).map((v) => ({ id: v.id, name: v.name, cartella: v.cartella, serie: v.serie ?? null, voce: archivio.get(v.id) })),
    vistiNelDiario,
  )
  const diYoutube = mostrati.filter(eYoutube).map((v) => v.id)
  // Le righe dell'elenco: i film e una per serie.
  const film: FilmDellElenco[] = [...raggruppati.sciolti, ...diYoutube].map((id) => {
    const v = videoPerId.get(id) as VideoFile
    const voce = archivio.get(id)
    return {
      video: v,
      riga: {
        id,
        nome: (voce && titoloDaMostrare(voce)) ?? titoloVideo(v),
        file: v.name,
        ...infoDi(voce?.tmdb_id && voce.media_type ? `${voce.media_type}-${voce.tmdb_id}` : ''),
        aggiunto: v.aggiunto ?? null,
        guardato: voce && voce.posizione > 0 ? (voce.updated_at ?? null) : null,
        // Un video di YouTube TMDB non lo conosce: non c'è niente da sistemare.
        daSistemare: !eYoutube(v) && (!voce?.tmdb_id || !voce.poster_path),
      },
    }
  })
  // I film della stessa saga (Alien, Harry Potter…) in una cartella sola.
  const chiaveTitolo = (id: string) => {
    const voce = archivio.get(id)
    return voce?.tmdb_id && voce.media_type === 'movie' ? `movie-${voce.tmdb_id}` : null
  }
  // Più file dello stesso film (le parti di Memories, due copie): ognuno dice
  // cosa lo distingue, se no erano righe uguali (vedi partiFilm.ts).
  const stessoFilm = new Map<string, FilmDellElenco[]>()
  for (const f of film) {
    // Non riconosciuti, valgono come lo stesso film se hanno lo stesso nome
    // (quello della cartella: «Memories (1995)» per tutte e tre le parti).
    const k = chiaveTitolo(f.riga.id) ?? `nome:${f.riga.nome}`
    stessoFilm.set(k, [...(stessoFilm.get(k) ?? []), f])
  }
  // Un film in più file numerati («- 01 - Magnetic Rose», «CD2») è un film
  // solo: le sue parti stanno insieme, in ordine, sotto il suo nome. Tre righe
  // nell'elenco, e tre custodie uguali sullo scaffale della Cineteca, lo
  // facevano sembrare tre film. Due copie dello stesso film no: restano due.
  const filmInParti: { chiave: string; nome: string; film: FilmDellElenco[] }[] = []
  for (const [k, gruppo] of stessoFilm) {
    if (gruppo.length < 2) continue
    const nomi = gruppo.map((f) => f.video.name)
    const resti = distinguiFile(nomi)
    if (sonoParti(nomi)) {
      const inOrdine = gruppo.map((f, i) => ({ f, n: numeroParte(resti[i]) ?? 0 })).sort((a, b) => a.n - b.n)
      filmInParti.push({ chiave: `parti-${k}`, nome: gruppo[0].riga.nome, film: inOrdine.map((x) => x.f) })
    }
    gruppo.forEach((f, i) => {
      if (resti[i]) f.riga.nome = `${f.riga.nome} · ${resti[i]}`
    })
  }
  const filmPerId = new Map(film.map((f) => [f.riga.id, f]))
  // I video di YouTube per cartella, come episodi (vedi raggruppaYoutube): non
  // stanno in una saga di TMDB né in una raccolta di film.
  const perYoutube = raggruppaYoutube(film.filter((f) => eYoutube(f.video)).map((f) => ({ id: f.riga.id, cartella: f.video.cartella, file: f.video.name })))
  const perSaghe = raggruppaSaghe(
    film.filter((f) => !eYoutube(f.video)).map((f) => ({ id: f.riga.id, chiave: chiaveTitolo(f.riga.id), anno: f.riga.anno })),
    // Le saghe di TMDB e quelle fatte a mano (le liste segnate come saga).
    unisciSaghe(info.saghe, raccolte),
  )
  // I film rimasti fuori, se stanno insieme in una cartella-raccolta.
  const perCartella = raggruppaPerCartella(
    perSaghe.sciolti.map((id) => {
      const f = filmPerId.get(id) as FilmDellElenco
      return { id, cartella: f.video.cartella, file: f.video.name }
    }),
  )
  // I film in parti rimasti fuori da una saga (che vince: lì ogni parte è un
  // disco del cofanetto, come ogni altro film).
  const rimasti = new Set(perCartella.sciolti)
  const perParti: GruppoSaga[] = filmInParti
    .filter((g) => g.film.every((f) => rimasti.has(f.riga.id)))
    .map((g) => ({
      chiave: g.chiave,
      saga: { chiave: g.chiave, name: g.nome, posterPath: g.film.map((f) => archivio.get(f.video.id)?.poster_path).find((p) => !!p) ?? null, parti: true },
      ids: g.film.map((f) => f.riga.id),
    }))
  const nelleParti = new Set(perParti.flatMap((g) => g.ids))
  const gruppiSaga = [...perSaghe.saghe, ...perCartella.saghe, ...perParti, ...perYoutube.saghe]
  const voci = [...perCartella.sciolti.filter((id) => !nelleParti.has(id)), ...perYoutube.sciolti].map((id) => filmPerId.get(id) as FilmDellElenco)
  const saghe = new Map<string, GruppoSaga>(gruppiSaga.map((g) => [g.chiave, g]))
  for (const g of gruppiSaga) {
    const suoi = g.ids.map((id) => (filmPerId.get(id) as FilmDellElenco).riga)
    const anni = suoi.map((r) => r.anno).filter((a): a is string => !!a)
    voci.push({
      video: (filmPerId.get(g.ids[0]) as FilmDellElenco).video,
      riga: {
        id: g.chiave,
        nome: g.saga.name,
        filmSaga: suoi.map((r) => r.nome),
        // Cercando un film della saga si trova la saga, che si apre da sola.
        file: suoi.map((r) => `${r.nome} ${r.file}`).join('\n'),
        anno: anni[0] ?? null,
        generi: [...new Set(suoi.flatMap((r) => r.generi))],
        titoli: suoi.flatMap((r) => r.titoli),
        aggiunto: suoi.map((r) => r.aggiunto ?? '').sort().pop() || null,
        guardato: suoi.map((r) => r.guardato ?? '').sort().pop() || null,
        daSistemare: suoi.some((r) => r.daSistemare),
      },
    })
  }
  const serie = new Map<string, GruppoSerie>(raggruppati.serie.map((g) => [g.chiave, g]))
  for (const g of raggruppati.serie) {
    const video = g.ids.map((id) => videoPerId.get(id) as VideoFile)
    voci.push({
      video: video[0],
      riga: {
        id: g.chiave,
        nome: g.titolo,
        // Si trova anche cercando un episodio, per nome del file o per sigla.
        file: g.episodi.map((e) => `${e.file} ${sigla(e) ?? ''}`).join('\n'),
        ...infoDi(g.tmdb),
        aggiunto: video.map((v) => v.aggiunto ?? '').sort().pop() || null,
        guardato: g.episodi.map((e) => e.guardato ?? '').sort().pop() || null,
        daSistemare: serieDaSistemare(g),
      },
    })
  }

  // I film fra cui comporre una saga: quelli riconosciuti di questa scheda,
  // uno per titolo (due versioni dello stesso film sono un titolo solo).
  const filmPerSaga: FilmPerSaga[] = [
    ...new Map(
      film.flatMap((f) => {
        const k = chiaveTitolo(f.riga.id)
        const voce = archivio.get(f.video.id)
        return k
          ? [[k, { chiave: k, titolo: f.riga.nome, anno: f.riga.anno, poster: voce?.poster_path ? posterUrl(voce.poster_path, 'w185') : null }] as const]
          : []
      }),
    ).values(),
  ].sort((a, b) => a.titolo.localeCompare(b.titolo, 'it'))
  // I film che TMDB mette già in una sua saga.
  const inSagaTmdb = new Set(perSaghe.saghe.filter((g) => !g.saga.listaId && !g.saga.daCartella).flatMap((g) => g.ids.map(chiaveTitolo)))
  // La locandina da salvare con ogni titolo scelto (percorso TMDB).
  const posterDi = new Map<string, string | null>([
    ...film.flatMap((f) => {
      const k = chiaveTitolo(f.riga.id)
      return k ? [[k, archivio.get(f.video.id)?.poster_path ?? null] as const] : []
    }),
    ...raggruppati.serie.map((g) => [g.tmdb, g.posterPath] as const),
  ])

  return {
    infoDi,
    videoPerId,
    film,
    filmPerId,
    chiaveTitolo,
    serie,
    serieGruppi: raggruppati.serie,
    saghe,
    voci,
    filmPerSaga,
    inSagaTmdb,
    posterDi,
  }
}

export type VideotecaComposta = ReturnType<typeof componiVideoteca>

// Quanti titoli ha ogni scheda (per cartella di primo livello): una serie è
// un titolo, non i suoi episodi; un film in più file (le parti, due copie)
// anche. Con i video, «Serie TV 1471» erano gli episodi, e non diceva quante
// serie ci sono.
export function titoliPerScheda(video: VideoFile[], archivio: Map<string, VoceStreaming>): Map<string | null, number> {
  const perScheda = new Map<string | null, VideoFile[]>()
  for (const v of video) perScheda.set(v.categoria ?? null, [...(perScheda.get(v.categoria ?? null) ?? []), v])
  const conti = new Map<string | null, number>()
  for (const [scheda, suoi] of perScheda) {
    const daRaggruppare = suoi.filter((v) => !eYoutube(v))
    const { sciolti, serie } = raggruppaSerie(
      daRaggruppare.map((v) => ({ id: v.id, name: v.name, cartella: v.cartella, serie: v.serie ?? null, voce: archivio.get(v.id) })),
    )
    const perId = new Map(daRaggruppare.map((v) => [v.id, v]))
    const film = new Set(
      sciolti.map((id) => {
        const voce = archivio.get(id)
        if (voce?.tmdb_id && voce.media_type === 'movie') return `movie-${voce.tmdb_id}`
        return `nome:${(voce && titoloDaMostrare(voce)) ?? titoloVideo(perId.get(id) as VideoFile)}`
      }),
    )
    // I video di YouTube: una cartella con più video è un titolo, come una serie.
    const youtube = raggruppaYoutube(suoi.filter(eYoutube).map((v) => ({ id: v.id, cartella: v.cartella, file: v.name })))
    conti.set(scheda, serie.length + film.size + youtube.saghe.length + youtube.sciolti.length)
  }
  return conti
}
