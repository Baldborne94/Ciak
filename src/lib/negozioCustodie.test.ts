import { describe, it, expect } from 'vitest'
import { componiVideoteca } from './elencoVideoteca'
import type { VideoFile } from './fileVideo'
import type { InfoTitoli } from './useInfoTitoli'
import type { VoceStreaming } from './streaming'
import type { Raccolta } from './raccolte'
import { chiaviPerLoghi, chiaviTitoli, custodiaDi as custodiaDiTitolo, custodieDaVideoteca, etichettaDisco, filtraCustodie, loghiCofanetto, quantiDischi, schedeNegozio, type Custodia, type Studio } from './negozioCustodie'
import { custodia } from './negozioProva'

// Le custodie del negozio: una per film, una per serie, un cofanetto per
// saga, e cosa c'è sui loro dischi.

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

describe('custodieDaVideoteca', () => {
  const saga = { id: 8091, name: 'Alien', posterPath: '/alien-saga.jpg' }
  const mostrati = [
    video('loc-a1', 'Alien.1979.mp4', { categoria: 'FILM' }),
    video('loc-a2', 'Aliens.1986.mp4', { categoria: 'FILM' }),
    video('loc-a3', 'Alien.3.1992.mp4', { categoria: 'FILM' }),
    video('loc-b', 'Blade.Runner.1982.mp4', { categoria: 'FILM' }),
    video('loc-p', 'Paprika.2006.mp4', { categoria: 'ANIME' }),
    video('loc-s1', 'Shogun S01E01.mp4', { categoria: 'SERIE TV' }),
    video('loc-s2', 'Shogun S01E02.mp4', { categoria: 'SERIE TV' }),
    video('loc-s3', 'Shogun S01E03.mp4', { categoria: 'SERIE TV' }),
  ]
  const episodio = (id: string, n: number, campi: Partial<VoceStreaming> = {}) =>
    [id, voce(id, { tmdb_id: 126308, media_type: 'tv', titolo: 'Shōgun', poster_path: '/shogun.jpg', stagione: 1, episodio: n, ...campi })] as const
  const archivio = new Map([
    ['loc-a1', voce('loc-a1', { tmdb_id: 348, media_type: 'movie', titolo: 'Alien', poster_path: '/a1.jpg', visto_il: '2026-01-01T00:00:00Z' })],
    ['loc-a2', voce('loc-a2', { tmdb_id: 679, media_type: 'movie', titolo: 'Aliens', poster_path: '/a2.jpg', posizione: 3000, durata: 8000, secondi_visti: 3000 })],
    ['loc-a3', voce('loc-a3', { tmdb_id: 8077, media_type: 'movie', titolo: 'Alien³', poster_path: '/a3.jpg' })],
    ['loc-b', voce('loc-b', { tmdb_id: 78, media_type: 'movie', titolo: 'Blade Runner', poster_path: '/br.jpg', visto_il: '2026-01-02T00:00:00Z' })],
    episodio('loc-s1', 1, { visto_il: '2026-02-01T00:00:00Z', updated_at: '2026-02-01T00:00:00Z' }),
    episodio('loc-s2', 2),
    episodio('loc-s3', 3),
  ])
  const info: InfoTitoli = {
    anni: new Map([['movie-348', '1979'], ['movie-679', '1986'], ['movie-8077', '1992'], ['movie-78', '1982'], ['tv-126308', '2024']]),
    generi: new Map([['movie-348', [27, 28]], ['movie-679', [28]], ['movie-8077', [878]], ['movie-78', [878]], ['tv-126308', [18]]]),
    titoli: new Map([['movie-348', ['Alien - Lo straniero']], ['movie-78', ['Blade Runner (versione finale)']]]),
    saghe: new Map([['movie-348', saga], ['movie-679', saga], ['movie-8077', saga]]),
  }
  const persone = new Map([
    ['movie-348', { registi: ['Ridley Scott'], attori: ['Sigourney Weaver', 'Tom Skerritt'] }],
    ['movie-679', { registi: ['James Cameron'], attori: ['Sigourney Weaver', 'Michael Biehn'] }],
    ['movie-78', { registi: ['Ridley Scott'], attori: ['Harrison Ford'] }],
    ['tv-126308', { registi: ['Rachel Kondo'], attori: ['Hiroyuki Sanada'] }],
  ])
  const composta = componiVideoteca(mostrati, archivio, info, [])
  const custodie = custodieDaVideoteca(composta, archivio, persone)
  const di = (titolo: string) => custodie.find((c) => c.titolo === titolo) as Custodia

  it('una custodia per film, una per serie e un cofanetto per saga', () => {
    expect(custodie.map((c) => [c.titolo, c.tipo]).sort()).toEqual([
      ['Alien', 'cofanetto'],
      ['Blade Runner', 'film'],
      ['Paprika.2006', 'film'],
      ['Shōgun', 'serie'],
    ])
  })

  it('il cofanetto ha un disco per film, in ordine d’uscita, e propone il primo non visto', () => {
    const cofanetto = di('Alien')
    expect(cofanetto.dischi.map((d) => [d.titolo, d.anno, d.stato])).toEqual([
      ['Alien', '1979', 'visto'],
      ['Aliens', '1986', 'riprendi'],
      ['Alien³', '1992', 'nuovo'],
    ])
    expect(cofanetto.disco.videoId).toBe('loc-a2')
    expect(cofanetto).toMatchObject({ anno: '1979', poster: '/alien-saga.jpg', scheda: 'Film' })
    // Ogni disco porta la locandina del suo film.
    expect(cofanetto.dischi.map((d) => d.poster)).toEqual(['/a1.jpg', '/a2.jpg', '/a3.jpg'])
  })

  it('nel cofanetto stanno tutti i nomi e i titoli dei suoi film: lo si trova cercandone uno', () => {
    const cofanetto = di('Alien')
    expect(cofanetto.registi).toEqual(['Ridley Scott', 'James Cameron'])
    expect(cofanetto.attori).toEqual(['Sigourney Weaver', 'Tom Skerritt', 'Michael Biehn'])
    expect(cofanetto.generi).toEqual([27, 28, 878])
    expect(cofanetto.titoli).toEqual(expect.arrayContaining(['Aliens', 'Alien³', 'Alien - Lo straniero']))
  })

  it('il cofanetto di una saga di TMDB ha la sua locandina; le chiavi sono quelle dei suoi film', () => {
    expect(di('Alien').mosaico).toBeUndefined()
    expect(di('Alien').chiavi).toEqual(['movie-348', 'movie-679', 'movie-8077'])
    expect(di('Blade Runner').chiavi).toEqual(['movie-78'])
    expect(di('Shōgun').chiavi).toEqual(['tv-126308'])
    expect(di('Paprika.2006').chiavi).toEqual([])
  })

  it('un cofanetto dalla cartella, senza un’immagine sua, mostra il mosaico dei suoi film', () => {
    // «Studio Ghibli Collection/…»: la copertina era quella del primo film, e
    // il cofanetto si scambiava per quel film.
    const ghibli = [
      video('loc-g1', 'Grave.of.the.Fireflies.1988.mp4', { categoria: 'FILM', cartella: 'Studio Ghibli Collection' }),
      video('loc-g2', 'Porco.Rosso.1992.mp4', { categoria: 'FILM', cartella: 'Studio Ghibli Collection' }),
      video('loc-g3', 'Spirited.Away.2001.mp4', { categoria: 'FILM', cartella: 'Studio Ghibli Collection' }),
    ]
    const voci = new Map([
      ['loc-g1', voce('loc-g1', { tmdb_id: 12477, media_type: 'movie', titolo: 'La tomba delle lucciole', poster_path: '/g1.jpg' })],
      ['loc-g2', voce('loc-g2', { tmdb_id: 11621, media_type: 'movie', titolo: 'Porco Rosso', poster_path: '/g2.jpg' })],
      ['loc-g3', voce('loc-g3', { tmdb_id: 129, media_type: 'movie', titolo: 'La città incantata', poster_path: '/g3.jpg' })],
    ])
    const cofanetto = custodieDaVideoteca(componiVideoteca(ghibli, voci, { ...info, saghe: new Map() }, []), voci).find((c) => c.tipo === 'cofanetto') as Custodia
    expect(cofanetto.mosaico).toEqual(['/g1.jpg', '/g2.jpg', '/g3.jpg'])
    expect(cofanetto.loghi).toBeUndefined()
    // Gli studi servono solo per i film di raccolte fatte dalla cartella.
    expect(chiaviPerLoghi(componiVideoteca(ghibli, voci, { ...info, saghe: new Map() }, []), voci)).toEqual(['movie-11621', 'movie-12477', 'movie-129'])
    expect(chiaviPerLoghi(composta, archivio)).toEqual([])
    // Quando il catalogo dice che li ha fatti tutti lo Studio Ghibli, il suo logo è la copertina.
    const ghibliStudio = { registi: [], attori: [], studi: [{ nome: 'Studio Ghibli', logo: '/ghibli.png' }] }
    const conStudi = new Map(['movie-12477', 'movie-11621', 'movie-129'].map((k) => [k, ghibliStudio]))
    const conLogo = custodieDaVideoteca(componiVideoteca(ghibli, voci, { ...info, saghe: new Map() }, []), voci, conStudi).find((c) => c.tipo === 'cofanetto') as Custodia
    expect(conLogo.loghi).toEqual([{ nome: 'Studio Ghibli', logo: '/ghibli.png' }])
  })

  it('ogni custodia sa quando è arrivata: una serie o un cofanetto, col video più recente', () => {
    const datati = mostrati.map((v, i) => ({ ...v, aggiunto: `2026-0${(i % 8) + 1}-01T00:00:00Z` }))
    const conDate = custodieDaVideoteca(componiVideoteca(datati, archivio, info, []), archivio)
    const quando = (titolo: string) => conDate.find((c) => c.titolo === titolo)?.aggiunto
    expect(quando('Blade Runner')).toBe('2026-04-01T00:00:00Z')
    expect(quando('Alien')).toBe('2026-03-01T00:00:00Z') // il cofanetto: Alien³, il suo ultimo arrivato
    expect(quando('Shōgun')).toBe('2026-08-01T00:00:00Z')
  })

  it('finito tutto il cofanetto, è visto', () => {
    const tutti = new Map([...archivio].map(([id, v]) => [id, id.startsWith('loc-a') ? { ...v, visto_il: '2026-03-01T00:00:00Z' } : v]))
    const visto = custodieDaVideoteca(componiVideoteca(mostrati, tutti, info, []), tutti).find((c) => c.tipo === 'cofanetto') as Custodia
    expect(visto.disco).toMatchObject({ videoId: 'loc-a1', stato: 'visto' })
  })

  it('una saga fatta a mano è un cofanetto con la sua copertina; una di un film solo no', () => {
    const lista: Raccolta = {
      id: 'l1',
      nome: 'Ridley Scott sci-fi',
      chiavi: new Set(['movie-78', 'movie-348']),
      voci: new Map(),
      copertina: 'https://esempio.it/copertina.jpg',
      comeSaga: true,
    } as unknown as Raccolta
    const conLista = custodieDaVideoteca(componiVideoteca(mostrati, archivio, info, [lista]), archivio)
    const fattaAMano = conLista.find((c) => c.tipo === 'cofanetto' && c.titolo === 'Ridley Scott sci-fi')
    expect(fattaAMano?.copertina).toBe('https://esempio.it/copertina.jpg')
    // Con la copertina scelta, niente mosaico.
    expect(fattaAMano?.mosaico).toBeUndefined()
    expect(fattaAMano?.dischi.map((d) => d.titolo)).toEqual(['Alien', 'Blade Runner'])
    // Alien è passato alla saga fatta a mano: quella di TMDB ha solo due film.
    expect(conLista.find((c) => c.titolo === 'Alien' && c.tipo === 'cofanetto')?.dischi.map((d) => d.titolo)).toEqual(['Aliens', 'Alien³'])
  })

  it('il disco di un film fa partire il suo file, e sa se è visto o lasciato a metà', () => {
    expect(di('Blade Runner').disco).toMatchObject({ videoId: 'loc-b', file: 'Blade.Runner.1982.mp4', titoloLettore: 'Blade Runner', stato: 'visto' })
    expect(di('Paprika.2006').disco.stato).toBe('nuovo')
    expect(di('Blade Runner').dischi).toHaveLength(1)
  })

  it('una serie è una custodia sola, col prossimo episodio sul disco', () => {
    const shogun = di('Shōgun')
    expect(shogun).toMatchObject({ tipo: 'serie', anno: '2024', poster: '/shogun.jpg' })
    expect(shogun.disco).toMatchObject({ videoId: 'loc-s2', episodio: 'S1E2', titoloLettore: 'Shōgun · S1E2', titolo: 'Shōgun', stato: 'nuovo' })
  })

  it('finita la serie, sul disco torna il primo episodio, da riguardare', () => {
    const tutti = new Map([...archivio].map(([id, v]) => [id, v.media_type === 'tv' ? { ...v, visto_il: '2026-03-01T00:00:00Z' } : v]))
    const finita = custodieDaVideoteca(componiVideoteca(mostrati, tutti, info, []), tutti).find((c) => c.tipo === 'serie') as Custodia
    expect(finita.disco).toMatchObject({ videoId: 'loc-s1', episodio: 'S1E1', stato: 'visto' })
    expect(etichettaDisco(finita.disco)).toBe('▶ Riguarda «Shōgun» · S1E1')
  })

  it('una serie con più stagioni è un cofanetto di dischi, uno per stagione', () => {
    // The Last Kingdom: la prima vista tutta, la seconda a metà, la terza mai iniziata.
    const tlk = (id: string, s: number, e: number) => video(id, `The Last Kingdom S0${s}E0${e}.mp4`, { categoria: 'SERIE TV' })
    const ep = (id: string, s: number, e: number, campi: Partial<VoceStreaming> = {}) =>
      [id, voce(id, { tmdb_id: 63333, media_type: 'tv', titolo: 'The Last Kingdom', poster_path: '/tlk.jpg', stagione: s, episodio: e, ...campi })] as const
    const visto = (giorno: number) => ({ visto_il: `2026-04-0${giorno}T00:00:00Z`, updated_at: `2026-04-0${giorno}T00:00:00Z` })
    const video3 = [tlk('t11', 1, 1), tlk('t12', 1, 2), tlk('t21', 2, 1), tlk('t22', 2, 2), tlk('t23', 2, 3), tlk('t31', 3, 1), tlk('t32', 3, 2)]
    const arch = new Map([ep('t11', 1, 1, visto(1)), ep('t12', 1, 2, visto(2)), ep('t21', 2, 1, visto(3)), ep('t22', 2, 2, visto(4)), ep('t23', 2, 3), ep('t31', 3, 1), ep('t32', 3, 2)])
    const serie = custodieDaVideoteca(componiVideoteca(video3, arch, { ...info, anni: new Map([['tv-63333', '2015']]) }, []), arch).find((c) => c.tipo === 'serie') as Custodia
    // Il disco da proporre è sempre quello di «▶ Continua».
    expect(serie.disco).toMatchObject({ videoId: 't23', episodio: 'S2E3', stato: 'nuovo' })
    expect(serie.dischi.map((d) => [d.stagione, d.episodio, d.stato])).toEqual([
      [1, 'S1E1', 'visto'],
      [2, 'S2E3', 'nuovo'],
      [3, 'S3E1', 'nuovo'],
    ])
    // Il disco della stagione in corso è proprio quello proposto.
    expect(serie.dischi[1]).toBe(serie.disco)
    expect(serie.dischi.every((d) => d.titoloLettore.startsWith('The Last Kingdom · S'))).toBe(true)
  })

  it('sa cosa è in corso, e da quando: un film a metà, il cofanetto che lo contiene, una serie cominciata e non finita', () => {
    // Aliens è a metà: il cofanetto di Alien è in corso.
    expect(di('Alien').inCorso).toBe('')
    expect(di('Blade Runner').inCorso).toBeUndefined()
    expect(di('Paprika.2006').inCorso).toBeUndefined()
    // Shōgun: visto il primo episodio (fino ai titoli di coda), il secondo da cominciare.
    const cominciata = new Map(archivio)
    cominciata.set('loc-s1', { ...archivio.get('loc-s1')!, posizione: 2500, durata: 2600, secondi_visti: 2500 })
    const shogun = custodieDaVideoteca(componiVideoteca(mostrati, cominciata, info, []), cominciata).find((c) => c.tipo === 'serie')
    expect(shogun?.inCorso).toBe('2026-02-01T00:00:00Z')
    expect(di('Shōgun').inCorso).toBe('')
    const tutti = new Map([...archivio].map(([id, v]) => [id, v.media_type === 'tv' ? { ...v, visto_il: '2026-03-01T00:00:00Z' } : v]))
    const finita = custodieDaVideoteca(componiVideoteca(mostrati, tutti, info, []), tutti).find((c) => c.tipo === 'serie') as Custodia
    expect(finita.inCorso).toBeUndefined()
    const mai = new Map([...archivio].filter(([, v]) => v.media_type !== 'tv'))
    const nuova = custodieDaVideoteca(componiVideoteca(mostrati, mai, info, []), mai).find((c) => c.tipo === 'serie')
    expect(nuova?.inCorso).toBeUndefined()
  })

  it('sa di che saga di TMDB è, anche un film solo, e quanto dura il disco proposto', () => {
    const conPersone = new Map([...persone].map(([k, p]) => [k, { ...p, durata: k === 'movie-679' ? 137 : k === 'tv-126308' ? 58 : 100 }]))
    const sagaSola = new Map([...info.saghe, ['movie-78', { id: 422837, name: 'Blade Runner Collection', posterPath: null }]])
    const tutte = custodieDaVideoteca(composta, archivio, conPersone, sagaSola)
    const di = (t: string) => tutte.find((c) => c.titolo === t) as Custodia
    expect(di('Alien').saga).toEqual({ id: 8091, nome: 'Alien' })
    // Il cofanetto propone Aliens (il primo non visto): dura quanto lui.
    expect(di('Alien').durata).toBe(137)
    expect(di('Blade Runner').saga).toEqual({ id: 422837, nome: 'Blade Runner Collection' })
    expect(di('Paprika.2006').saga).toBeUndefined()
    // Di una serie, un episodio.
    expect(di('Shōgun').durata).toBe(58)
  })

  // Dal NAS: le tre parti di Memories erano tre custodie uguali sullo scaffale.
  it('un film in più parti è una custodia sola, con un disco per parte', () => {
    const parti = ['01 - Magnetic Rose', '02 - Stink Bomb', '03 - Cannon Fodder'].map((p, i) => video(`jf-m${i + 1}`, `Memories (1995) - ${p}.mkv`, { categoria: 'ANIME', cartella: 'Memories (1995)' }))
    const arch = new Map(parti.map((v, i) => [v.id, voce(v.id, { tmdb_id: 42994, media_type: 'movie', titolo: 'Memories', poster_path: '/m.jpg', ...(i === 0 ? { visto_il: '2026-03-01T00:00:00Z' } : {}) })]))
    const durate = new Map([['movie-42994', { registi: ['Katsuhiro Otomo'], attori: [], durata: 113 }]])
    const tutte = custodieDaVideoteca(componiVideoteca(parti, arch, { ...info, generi: new Map([['movie-42994', [16]]]) }, []), arch, durate)
    expect(tutte).toHaveLength(1)
    const [memories] = tutte
    expect(memories).toMatchObject({ titolo: 'Memories', tipo: 'cofanetto', parti: true, poster: '/m.jpg', scheda: 'Anime', chiavi: ['movie-42994'], registi: ['Katsuhiro Otomo'] })
    // La locandina del film, non un mosaico di tre locandine uguali.
    expect(memories.mosaico).toBeUndefined()
    expect(memories.dischi.map((d) => [d.parte, d.videoId, d.stato])).toEqual([
      ['Parte 1 · Magnetic Rose', 'jf-m1', 'visto'],
      ['Parte 2 · Stink Bomb', 'jf-m2', 'nuovo'],
      ['Parte 3 · Cannon Fodder', 'jf-m3', 'nuovo'],
    ])
    // Si riprende dalla prima parte non vista; il lettore dice quale.
    expect(memories.disco).toMatchObject({ videoId: 'jf-m2', titoloLettore: 'Memories · 02 - Stink Bomb', chiave: 'movie-42994' })
    // La durata del film divisa fra i dischi: tre volte 113 minuti non è una serata.
    expect(memories.durate).toEqual([38, 38, 38])
    expect(memories.durata).toBe(38)
    expect(quantiDischi(memories)).toBe('3 parti')
    // Lo si trova cercando il film.
    expect(custodiaDiTitolo(tutte, 'movie-42994')).toBe(memories)
  })

  it('quanti dischi: i film di un cofanetto, le stagioni di una serie, niente per un film solo', () => {
    expect(quantiDischi(di('Alien'))).toBe('3 film')
    expect(quantiDischi(di('Blade Runner'))).toBeNull()
    expect(quantiDischi(di('Shōgun'))).toBeNull()
  })

  it('una serie di una stagione sola resta un disco solo', () => {
    expect(di('Shōgun').dischi).toEqual([di('Shōgun').disco])
  })

  it('ogni custodia sa in che scheda della videoteca sta: la serie, quella dei suoi episodi', () => {
    expect(custodie.map((c) => [c.titolo, c.scheda]).sort()).toEqual([
      ['Alien', 'Film'],
      ['Blade Runner', 'Film'],
      ['Paprika.2006', 'Anime'],
      ['Shōgun', 'Serie TV'],
    ])
    // Senza cartelle di categoria restano «Film» e «Serie».
    const senza = mostrati.map((v) => ({ ...v, categoria: null }))
    const sciolte = custodieDaVideoteca(componiVideoteca(senza, archivio, info, []), archivio)
    expect([...new Set(sciolte.map((c) => c.scheda))].sort()).toEqual(['Film', 'Serie'])
  })

  it('porta regista, attori e titoli originali, quando il catalogo li ha dati', () => {
    expect(di('Blade Runner')).toMatchObject({ registi: ['Ridley Scott'], attori: ['Harrison Ford'], titoli: ['Blade Runner (versione finale)'] })
    expect(di('Shōgun')).toMatchObject({ registi: ['Rachel Kondo'], attori: ['Hiroyuki Sanada'] })
    // Chi non è riconosciuto resta senza nomi, non senza custodia.
    expect(di('Paprika.2006')).toMatchObject({ registi: [], attori: [] })
  })

  it('le chiavi da chiedere al catalogo: una per titolo riconosciuto, film e serie', () => {
    expect(chiaviTitoli(composta, archivio)).toEqual(['movie-348', 'movie-679', 'movie-78', 'movie-8077', 'tv-126308'])
  })

  it('il disco dice cosa farà', () => {
    expect(etichettaDisco(di('Alien').dischi[1])).toBe('▶ Riprendi «Aliens»')
    expect(etichettaDisco(di('Paprika.2006').disco)).toBe('▶ Guarda «Paprika.2006»')
  })
})

describe('cosa si mette sugli scaffali', () => {
  const custodie = [
    custodia('Alien', { titoli: ['Alien - Lo straniero'], registi: ['Ridley Scott'], attori: ['Sigourney Weaver'] }),
    custodia('La città incantata', { scheda: 'Anime', titoli: ['Spirited Away', '千と千尋の神隠し'], registi: ['Hayao Miyazaki'] }),
    custodia('Shōgun', { tipo: 'serie', scheda: 'Serie TV', attori: ['Hiroyuki Sanada'] }),
    custodia('Arcane', { tipo: 'serie', scheda: 'Serie TV' }),
  ]
  const titoli = (filtro: Parameters<typeof filtraCustodie>[1]) => filtraCustodie(custodie, filtro).map((c) => c.titolo)

  it('le schede presenti, nell’ordine della videoteca, con quante custodie', () => {
    expect(schedeNegozio(custodie, ['Film', 'Serie TV', 'Anime', 'Cartoni'])).toEqual([
      { nome: 'Film', quante: 1 },
      { nome: 'Serie TV', quante: 2 },
      { nome: 'Anime', quante: 1 },
    ])
    // Una scheda che la videoteca non elenca va in fondo, non sparisce.
    expect(schedeNegozio(custodie, ['Anime']).map((c) => c.nome)).toEqual(['Anime', 'Film', 'Serie TV'])
  })

  it('una scheda sola separa le serie dai film; nessuna scheda, tutto', () => {
    expect(titoli({ scheda: 'Serie TV', cerca: '' })).toEqual(['Shōgun', 'Arcane'])
    expect(titoli({ scheda: 'Film', cerca: '' })).toEqual(['Alien'])
    expect(titoli({ scheda: null, cerca: '' })).toHaveLength(4)
  })

  it('si cerca per titolo, anche originale e senza accenti, per regista e per attore', () => {
    expect(titoli({ scheda: null, cerca: 'shogun' })).toEqual(['Shōgun'])
    expect(titoli({ scheda: null, cerca: 'spirited' })).toEqual(['La città incantata'])
    expect(titoli({ scheda: null, cerca: 'miyazaki' })).toEqual(['La città incantata'])
    expect(titoli({ scheda: null, cerca: 'weaver' })).toEqual(['Alien'])
    expect(titoli({ scheda: null, cerca: 'niente del genere' })).toEqual([])
  })

  it('scheda e ricerca insieme restringono entrambe', () => {
    expect(titoli({ scheda: 'Film', cerca: 'sanada' })).toEqual([])
    expect(titoli({ scheda: 'Serie TV', cerca: 'sanada' })).toEqual(['Shōgun'])
  })
})

describe('loghiCofanetto', () => {
  const disney: Studio = { nome: 'Walt Disney Pictures', logo: '/disney.png' }
  const pixar: Studio = { nome: 'Pixar', logo: '/pixar.png' }
  const wdas: Studio = { nome: 'Walt Disney Animation Studios', logo: '/wdas.png' }
  const altro: Studio = { nome: 'Altro Studio', logo: '/altro.png' }

  it('i loghi che la cartella nomina, nell’ordine della cartella, uno per nome', () => {
    // «Disney» nomina sia Walt Disney Pictures sia Walt Disney Animation Studios: uno solo.
    expect(loghiCofanetto('Disney-Pixar Collection', [[disney, wdas, pixar], [pixar, wdas, disney]])).toEqual([disney, pixar])
    expect(loghiCofanetto('Pixar Collection', [[disney, pixar], [disney, pixar]])).toEqual([pixar])
  })

  it('se la cartella non ne nomina nessuno, il logo comune solo se è uno', () => {
    expect(loghiCofanetto('I miei preferiti 3 film', [[altro, disney], [altro]])).toEqual([altro])
    expect(loghiCofanetto('I miei preferiti 3 film', [[altro, disney], [altro, disney]])).toBeUndefined()
  })

  it('mai un logo indovinato: se manca uno studio, un film o il logo, il mosaico', () => {
    expect(loghiCofanetto('Pixar Collection', [[pixar], [disney]])).toBeUndefined()
    expect(loghiCofanetto('Pixar Collection', [[pixar], undefined])).toBeUndefined()
    expect(loghiCofanetto('Pixar Collection', [[pixar]])).toBeUndefined()
    expect(loghiCofanetto('Pixar Collection', [[{ ...pixar, logo: null }], [{ ...pixar, logo: null }]])).toBeUndefined()
  })
})
