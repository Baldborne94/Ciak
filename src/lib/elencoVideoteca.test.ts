import { describe, it, expect } from 'vitest'
import { componiVideoteca, titoliPerScheda } from './elencoVideoteca'
import type { VideoFile } from './fileVideo'
import type { InfoTitoli } from './useInfoTitoli'
import type { VoceStreaming } from './streaming'

// Le righe della videoteca per una scheda: i film sciolti, una riga per serie
// e una per saga, con ciò che serve a cercarle, ordinarle e sistemarle.

function video(id: string, name: string, extra: Partial<VideoFile> = {}): VideoFile {
  return { id, name, size: 1, mimeType: 'video/mp4', cartella: null, ...extra }
}

function voce(id: string, campi: Partial<VoceStreaming>): VoceStreaming {
  return {
    drive_file_id: id,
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

const VUOTE: InfoTitoli = { anni: new Map(), generi: new Map(), titoli: new Map(), saghe: new Map() }

describe('componiVideoteca', () => {
  const alien = { id: 8091, name: 'Alien', posterPath: '/alien.jpg' }
  const mostrati = [
    video('loc-a1', 'Alien.1979.mp4', { categoria: 'FILM' }),
    video('loc-a2', 'Aliens.1986.mp4', { categoria: 'FILM' }),
    video('loc-p', 'Paprika.2006.mp4', { categoria: 'FILM' }),
    video('loc-s1', 'South Park S01E01.mp4', { categoria: 'SERIE TV', serie: 'South Park', cartella: 'Season 1' }),
    video('loc-s2', 'South Park S01E02.mp4', { categoria: 'SERIE TV', serie: 'South Park', cartella: 'Season 1' }),
  ]
  const archivio = new Map([
    ['loc-a1', voce('loc-a1', { tmdb_id: 348, media_type: 'movie', titolo: 'Alien', poster_path: '/a1.jpg' })],
    ['loc-a2', voce('loc-a2', { tmdb_id: 679, media_type: 'movie', titolo: 'Aliens', poster_path: '/a2.jpg' })],
  ])
  const info: InfoTitoli = {
    ...VUOTE,
    anni: new Map([['movie-348', '1979'], ['movie-679', '1986']]),
    saghe: new Map([['movie-348', alien], ['movie-679', alien]]),
  }
  const composta = componiVideoteca(mostrati, archivio, info, [])
  const nomi = composta.voci.map((v) => v.riga.nome).sort()

  it('una riga per film sciolto, per saga e per serie', () => {
    expect(nomi).toEqual(['Alien', 'Paprika.2006', 'South Park'].sort())
    expect(composta.saghe.get('saga-8091')?.ids).toEqual(['loc-a1', 'loc-a2'])
    expect([...composta.serie.values()].map((g) => g.ids)).toEqual([['loc-s1', 'loc-s2']])
  })

  it('la saga si trova cercando uno dei suoi film, e porta il primo anno', () => {
    const saga = composta.voci.find((v) => v.riga.id === 'saga-8091')!.riga
    expect(saga.file).toContain('Aliens')
    expect(saga.anno).toBe('1979')
  })

  it('un film non riconosciuto è da sistemare; uno con titolo e locandina no', () => {
    expect(composta.voci.find((v) => v.video.id === 'loc-p')!.riga.daSistemare).toBe(true)
    expect(composta.film.find((f) => f.video.id === 'loc-a1')!.riga.daSistemare).toBe(false)
  })

  it('i film per comporre una saga: i riconosciuti, uno per titolo, in ordine', () => {
    expect(composta.filmPerSaga.map((f) => f.chiave)).toEqual(['movie-348', 'movie-679'])
    expect(composta.inSagaTmdb).toEqual(new Set(['movie-348', 'movie-679']))
    expect(composta.posterDi.get('movie-679')).toBe('/a2.jpg')
  })
})

describe('più file dello stesso film', () => {
  const partiMemories = () =>
    ['03 - Cannon Fodder', '01 - Magnetic Rose', '02 - Stink Bomb'].map((p, i) =>
      video(`jf-${i}`, `Memories (1995) - ${p}.mkv`, { categoria: 'Anime', cartella: 'Memories (1995)' }),
    )

  // Dal NAS: le tre parti di Memories erano tre righe nell'elenco, e tre
  // custodie uguali sullo scaffale della Cineteca. È un film solo.
  it('le parti numerate di un film stanno insieme sotto il suo nome, in ordine, e ognuna dice quale parte è', () => {
    const parti = partiMemories()
    const arch = new Map(parti.map((v) => [v.id, voce(v.id, { tmdb_id: 42994, media_type: 'movie', titolo: 'Memories', poster_path: '/m.jpg' })]))
    const composta = componiVideoteca(parti, arch, VUOTE, [])
    expect(composta.voci.map((v) => v.riga.nome)).toEqual(['Memories'])
    const gruppo = composta.saghe.get('parti-movie-42994')
    expect(gruppo?.saga).toMatchObject({ name: 'Memories', posterPath: '/m.jpg', parti: true })
    // In ordine di parte, non di arrivo.
    expect(gruppo?.ids.map((id) => composta.filmPerId.get(id)?.riga.nome)).toEqual(['Memories · 01 - Magnetic Rose', 'Memories · 02 - Stink Bomb', 'Memories · 03 - Cannon Fodder'])
    // Si trova anche cercando una parte.
    expect(composta.voci[0].riga.file).toContain('Stink Bomb')
  })

  it('anche non riconosciuto, col nome della cartella', () => {
    const composta = componiVideoteca(partiMemories(), new Map(), VUOTE, [])
    expect(composta.voci.map((v) => v.riga.nome)).toEqual(['Memories (1995)'])
    expect([...composta.saghe.values()][0].saga.parti).toBe(true)
  })

  it('in una saga le parti restano dischi della saga: non un cofanetto dentro l’altro', () => {
    const parti = partiMemories()
    const altro = video('jf-x', 'Akira.1988.mkv', { categoria: 'Anime' })
    const arch = new Map([
      ...parti.map((v) => [v.id, voce(v.id, { tmdb_id: 42994, media_type: 'movie', titolo: 'Memories' })] as const),
      [altro.id, voce(altro.id, { tmdb_id: 149, media_type: 'movie', titolo: 'Akira' })] as const,
    ])
    const saga = { id: 7, name: 'Otomo', posterPath: null }
    const info = { ...VUOTE, saghe: new Map([['movie-42994', saga], ['movie-149', saga]]) }
    const composta = componiVideoteca([...parti, altro], arch, info, [])
    expect([...composta.saghe.keys()]).toEqual(['saga-7'])
    expect(composta.saghe.get('saga-7')?.ids).toHaveLength(4)
  })

  it('anche non riconosciuti: due file nella stessa cartella, che ne prendono il nome, non si confondono', () => {
    const copie = ['1080p', '2160p'].map((q) => video(`loc-${q}`, `Dune.2021.${q}.mp4`, { categoria: 'FILM', cartella: 'Dune (2021)' }))
    const nomi = componiVideoteca(copie, new Map(), VUOTE, []).voci.map((v) => v.riga.nome)
    expect(nomi).toEqual(['Dune (2021) · 1080p', 'Dune (2021) · 2160p'])
  })

  it('un film solo resta col suo nome', () => {
    const solo = [video('a', 'Alien.1979.mp4')]
    const arch = new Map([['a', voce('a', { tmdb_id: 348, media_type: 'movie', titolo: 'Alien' })]])
    expect(componiVideoteca(solo, arch, VUOTE, []).voci[0].riga.nome).toBe('Alien')
  })
})

describe('saghe dalla cartella', () => {
  // Dal NAS: i quattro film di Attack on Titan, che TMDB non riconosce dal
  // nome («[Anime Time] … Movie 03 - Kakusei no Houkou»), stavano sciolti
  // nell'elenco, uno per riga, invece che in una cartella.
  const aot = (n: number, sottotitolo: string) =>
    video(`jf-aot${n}`, `[Anime Time] Attack on Titan Movie 0${n} - ${sottotitolo}.mkv`, { categoria: 'ANIME', cartella: 'Attack On Titan Movies' })
  const mostrati = [
    aot(3, 'Kakusei no Houkou'),
    aot(1, 'Guren no Yumiya'),
    aot(4, 'Chronicle'),
    aot(2, 'Jiyuu no Tsubasa'),
    video('jf-p', 'Paprika.2006.mp4', { categoria: 'ANIME', cartella: 'Paprika (2006)' }),
    // File messi direttamente nella cartella della categoria: non sono una saga.
    video('jf-x', 'Akira.1988.mkv', { categoria: 'Movies', cartella: 'Movies' }),
    video('jf-y', 'Perfect.Blue.1997.mkv', { categoria: 'Movies', cartella: 'Movies' }),
  ]

  it('i film in una cartella-raccolta diventano una saga col suo nome, in ordine di numero', () => {
    const composta = componiVideoteca(mostrati, new Map(), VUOTE, [])
    const saga = [...composta.saghe.values()].find((g) => g.saga.name === 'Attack On Titan Movies')
    expect(saga?.ids).toEqual(['jf-aot1', 'jf-aot2', 'jf-aot3', 'jf-aot4'])
    // Una riga per la saga, e gli altri tre film sciolti: i due nella cartella
    // della categoria («Movies») non sono una saga.
    expect(composta.voci.map((v) => v.riga.id).sort()).toEqual(['cartella-attack on titan movies', 'jf-p', 'jf-x', 'jf-y'])
    // Una saga dalla cartella non ha una saga di TMDB da modificare.
    expect(saga?.saga.daCartella).toBe(true)
    expect(composta.inSagaTmdb.size).toBe(0)
  })

  it('un film solo nella cartella resta sciolto', () => {
    const composta = componiVideoteca([aot(1, 'Guren no Yumiya')], new Map(), VUOTE, [])
    expect(composta.saghe.size).toBe(0)
  })

  it('una saga di TMDB vince su quella della cartella', () => {
    const archivio = new Map([
      ['jf-aot1', voce('jf-aot1', { tmdb_id: 1, media_type: 'movie', titolo: 'Crimson Bow and Arrow', poster_path: '/1.jpg' })],
      ['jf-aot2', voce('jf-aot2', { tmdb_id: 2, media_type: 'movie', titolo: 'Wings of Freedom', poster_path: '/2.jpg' })],
    ])
    const collezione = { id: 99, name: 'Attack on Titan Collection', posterPath: '/c.jpg' }
    const info: InfoTitoli = { ...VUOTE, saghe: new Map([['movie-1', collezione], ['movie-2', collezione]]) }
    const composta = componiVideoteca(mostrati.slice(0, 4), archivio, info, [])
    expect(composta.saghe.get('saga-99')?.ids.sort()).toEqual(['jf-aot1', 'jf-aot2'])
    // Gli altri due, rimasti nella cartella, sono ancora una saga dalla cartella.
    const daCartella = [...composta.saghe.values()].find((g) => g.saga.daCartella)
    expect(daCartella?.ids).toEqual(['jf-aot3', 'jf-aot4'])
  })
})

describe('i video di YouTube', () => {
  it('sono righe sciolte, mai episodi di una serie, e non c’è niente da sistemare', () => {
    const tubo = [
      video('loc-a', 'Walkthrough S01E01 [aaaaaaaaaaa].mp4', { categoria: 'YouTube', cartella: 'Games' }),
      video('loc-b', 'Walkthrough S01E02 [bbbbbbbbbbb].mp4', { categoria: 'YouTube', cartella: 'Games' }),
    ]
    const v = componiVideoteca(tubo, new Map(), VUOTE, [])
    expect(v.serieGruppi).toHaveLength(0)
    expect(v.film.map((f) => f.riga.nome).sort()).toEqual(['Walkthrough S01E01', 'Walkthrough S01E02'])
    expect(v.film.every((f) => !f.riga.daSistemare)).toBe(true)
  })

  it('i video di una cartella stanno insieme, in ordine come episodi; uno sciolto resta a sé', () => {
    const tubo = [
      video('loc-3', '010 - Mai Dire Gol - Mr. Flanagan [ccccccccccc].mp4', { categoria: 'YouTube', cartella: 'Aldo Giovanni e Giacomo' }),
      video('loc-1', '001 - Mai Dire Gol - Gli arbitri [aaaaaaaaaaa].mp4', { categoria: 'YouTube', cartella: 'Aldo Giovanni e Giacomo' }),
      video('loc-2', '002 - Mai Dire Gol - Gli arbitri e la posizione [bbbbbbbbbbb].mp4', { categoria: 'YouTube', cartella: 'Aldo Giovanni e Giacomo' }),
      video('loc-solo', 'Un video [ddddddddddd].mp4', { categoria: 'YouTube', cartella: 'Giochi' }),
      video('loc-radice', 'Un altro [eeeeeeeeeee].mp4', { categoria: 'YouTube' }),
    ]
    const v = componiVideoteca(tubo, new Map(), VUOTE, [])
    const gruppo = v.saghe.get('youtube-aldo giovanni e giacomo')
    expect(gruppo?.saga).toMatchObject({ name: 'Aldo Giovanni e Giacomo', youtube: true })
    // In ordine di numero, non di come sono arrivati né alfabetico: 001, 002, 010.
    expect(gruppo?.ids).toEqual(['loc-1', 'loc-2', 'loc-3'])
    // Nell'elenco una riga per la cartella, e i video soli a sé.
    expect(v.voci.map((x) => x.riga.id).sort()).toEqual(['loc-radice', 'loc-solo', 'youtube-aldo giovanni e giacomo'])
    expect(v.serieGruppi).toHaveLength(0)
  })
})

describe('titoliPerScheda', () => {
  it('una serie conta uno, non i suoi episodi; un film in più file anche; una cartella di YouTube anche', () => {
    const tutti = [
      ...[1, 2, 3].map((n) => video(`loc-24-${n}`, `24 S01E0${n}.mkv`, { categoria: 'SERIE TV', cartella: 'Season 1', serie: '24' })),
      ...[1, 2].map((n) => video(`loc-ar-${n}`, `Arcane S01E0${n}.mkv`, { categoria: 'SERIE TV', cartella: 'Season 1', serie: 'Arcane' })),
      video('loc-m1', 'Memories (1995) - 01 - Magnetic Rose.mkv', { categoria: 'FILM', cartella: 'Memories (1995)' }),
      video('loc-m2', 'Memories (1995) - 02 - Stink Bomb.mkv', { categoria: 'FILM', cartella: 'Memories (1995)' }),
      video('loc-alien', 'Alien (1979).mkv', { categoria: 'FILM' }),
      video('loc-alien-2', 'Alien copia.mkv', { categoria: 'FILM' }),
      video('loc-yt-1', 'Walkthrough S01E01 [aaaaaaaaaaa].mp4', { categoria: 'YouTube', cartella: 'Games' }),
      video('loc-yt-2', 'Walkthrough S01E02 [bbbbbbbbbbb].mp4', { categoria: 'YouTube', cartella: 'Games' }),
      video('loc-yt-3', 'Un video sciolto [ccccccccccc].mp4', { categoria: 'YouTube' }),
    ]
    // Le due copie di Alien sono lo stesso film per TMDB.
    const archivio = new Map(['loc-alien', 'loc-alien-2'].map((id) => [id, voce(id, { tmdb_id: 348, media_type: 'movie', titolo: 'Alien' })]))
    const conti = titoliPerScheda(tutti, archivio)
    expect(conti.get('SERIE TV')).toBe(2)
    expect(conti.get('FILM')).toBe(2)
    // La cartella «Games» (due video) è un titolo, il video sciolto un altro.
    expect(conti.get('YouTube')).toBe(2)
  })
})
