import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  collegaJellyfin,
  elencaVideoJellyfin,
  esameDaElemento,
  espandiVersioni,
  flussoDiretto,
  flussoHls,
  flussoMp4,
  bitrateConversione,
  idJellyfin,
  infoDaSorgente,
  jellyfinCollegato,
  leggiJellyfin,
  normalizzaIndirizzo,
  riproducibileDirettamente,
  scollegaJellyfin,
  sottotitoloJellyfin,
  tracciaPredefinita,
  unisciFonti,
  videoDaJellyfin,
  flussoHlsRidotto,
  BITRATE_RIDOTTO,
  ErroreJellyfin,
  fileIllegibile,
  infoVideoJellyfin,
  sottotitoloEsternoDa,
  parametriVideo,
  copertineJellyfin,
} from './jellyfin'
import { senzaExtra } from './fileVideo'

beforeEach(() => {
  const dati = new Map<string, string>()
  globalThis.localStorage = {
    getItem: (k: string) => dati.get(k) ?? null,
    setItem: (k: string, v: string) => void dati.set(k, v),
    removeItem: (k: string) => void dati.delete(k),
    clear: () => dati.clear(),
    key: () => null,
    length: 0,
  }
})
afterEach(() => vi.unstubAllGlobals())

const ID = '06006283103f8493628d6b5b9a95da9d'
const ID2 = '27a641bb7cf83b9b409f4d868d9562d8'

describe('videoDaJellyfin', () => {
  it('la durata del file, quando Jellyfin la dà: il peso no (vedi senzaExtra)', () => {
    const [v] = videoDaJellyfin([{ Id: ID, Type: 'Video', Path: 'E:\\Ciak\\FILM\\Mad Max 2\\RARBG.com.mp4', RunTimeTicks: 90_000_000 }], [{ Name: 'Film', Locations: ['E:\\Ciak\\FILM'] }])
    expect(v).toMatchObject({ name: 'RARBG.com.mp4', size: null, durata: 9 })
  })

  it('una libreria per categoria: la categoria è la sua cartella, poi film, serie e stagione', () => {
    const librerie = [
      { Name: 'Film', Locations: ['E:\\Ciak\\FILM'] },
      { Name: 'Serie', Locations: ['E:\\Ciak\\SERIE TV'] },
    ]
    const v = videoDaJellyfin(
      [
        { Id: ID, Type: 'Movie', Path: 'E:\\Ciak\\FILM\\Song of the Sea (2014)\\Song.of.the.Sea.2014.mp4', DateCreated: '2026-10-11T16:54:44Z' },
        { Id: ID2, Type: 'Episode', Path: 'E:\\Ciak\\SERIE TV\\South Park\\Season 03\\01 Rainforest.mkv' },
      ],
      librerie,
    )
    expect(v).toEqual([
      {
        id: `jf-${ID}`,
        name: 'Song.of.the.Sea.2014.mp4',
        size: null,
        mimeType: 'video/mp4',
        cartella: 'Song of the Sea (2014)',
        serie: null,
        sopra: null,
        categoria: 'FILM',
        aggiunto: '2026-10-11T16:54:44Z',
      },
      expect.objectContaining({ id: `jf-${ID2}`, name: '01 Rainforest.mkv', mimeType: 'video/mkv', cartella: 'Season 03', serie: 'South Park', categoria: 'SERIE TV' }),
    ])
  })

  it('la cartella Ciak intera come libreria: la categoria è la prima cartella sotto', () => {
    const v = videoDaJellyfin(
      [
        { Id: ID, Type: 'Movie', Path: '/mnt/disco/Ciak/ANIME/Perfect Blue (1997)/Perfect.Blue.mp4' },
        { Id: ID2, Type: 'Video', Path: '/mnt/disco/Ciak/sciolto.mp4' },
      ],
      [{ Name: 'Ciak', Locations: ['/mnt/disco/Ciak/'] }],
    )
    expect(v[0]).toMatchObject({ categoria: 'ANIME', cartella: 'Perfect Blue (1997)', serie: null })
    expect(v[1]).toMatchObject({ categoria: null, cartella: null })
  })

  // Gli extra di un film nella sua cartella si nascondono sapendo la cartella
  // sopra quella degli extra (senzaExtra). Dal server di casa non la si
  // sapeva, e una cartella che Jellyfin non riconosce come extra («Extras.Sujaidr»,
  // «Featurettes/Behind the Studio») faceva delle interviste una serie col
  // nome del film, accanto al film.
  it('sa la cartella sopra, così gli extra di un film si nascondono come dalla cartella collegata', () => {
    const v = videoDaJellyfin(
      [
        { Id: ID, Type: 'Movie', Path: '/volume1/Anime/Spirited Away (2001)/Spirited Away (2001).mkv' },
        { Id: ID2, Type: 'Video', Path: '/volume1/Anime/Spirited Away (2001)/Featurettes/Behind the Microphone.mkv' },
      ],
      [{ Name: 'Anime', Locations: ['/volume1/Anime'] }],
    )
    expect(v[1]).toMatchObject({ cartella: 'Featurettes', sopra: 'Spirited Away (2001)' })
    expect(senzaExtra(v).visibili.map((x) => x.name)).toEqual(['Spirited Away (2001).mkv'])
  })

  it('un film direttamente nella cartella della categoria non ha una cartella sua', () => {
    const [v] = videoDaJellyfin([{ Id: ID, Type: 'Movie', Path: 'D:/Video/FILM/Alien.1979.mp4' }], [{ Name: 'Film', Locations: ['d:\\video\\film'] }])
    expect(v).toMatchObject({ categoria: 'FILM', cartella: null })
  })

  it('conserva l’anno dell’episodio anche senza conoscere la radice della libreria', () => {
    const [v] = videoDaJellyfin([{ Id: ID, Type: 'Episode', Path: '/media/Oz (1997)/S01/Oz.S01E01.mkv', ProductionYear: 1997 }], [])
    expect(v.annoProduzione).toBe(1997)
  })

  it('senza librerie (utente non amministratore) la cartella è quella del file', () => {
    const [v] = videoDaJellyfin([{ Id: ID, Type: 'Movie', Path: '/media/FILM/Alien (1979)/Alien.mp4' }], [])
    expect(v).toMatchObject({ categoria: null, cartella: 'Alien (1979)' })
  })

  it('salta il cestino del NAS (#recycle) e le altre cartelle di sistema: i film cancellati sarebbero doppioni', () => {
    const v = videoDaJellyfin(
      [
        { Id: ID, Type: 'Movie', Path: '/volume1/Ciak/Film/Alien (1979)/Alien.mkv' },
        { Id: ID2, Type: 'Movie', Path: '/volume1/Ciak/#recycle/Film/Alien (1979)/Alien.mkv' },
        { Id: '27a641bb7cf83b9b409f4d868d9562d9', Type: 'Video', Path: '/volume1/Ciak/Film/@eaDir/Alien.mkv' },
      ],
      [{ Name: 'Ciak', Locations: ['/volume1/Ciak'] }],
    )
    expect(v.map((x) => x.id)).toEqual([`jf-${ID}`])
  })

  it('salta gli elementi senza percorso o con un id che non è di Jellyfin', () => {
    expect(videoDaJellyfin([{ Id: ID, Type: 'Movie' }, { Id: 'x', Type: 'Movie', Path: '/a/b.mp4' }], [])).toEqual([])
  })
})

describe('indirizzo e id', () => {
  it('aggiunge https e toglie la barra finale', () => {
    expect(normalizzaIndirizzo(' casa.tail1234.ts.net/ ', true)).toBe('https://casa.tail1234.ts.net')
    expect(normalizzaIndirizzo('https://casa.ts.net:8920/jellyfin/', true)).toBe('https://casa.ts.net:8920/jellyfin')
  })

  it('un server in HTTP da una pagina HTTPS si spiega, invece di fallire in silenzio', () => {
    expect(() => normalizzaIndirizzo('http://192.168.1.10:8096', true)).toThrow(/tailscale serve/)
    expect(normalizzaIndirizzo('http://192.168.1.10:8096', false)).toBe('http://192.168.1.10:8096')
    expect(() => normalizzaIndirizzo('  ', true)).toThrow(/Scrivi/)
  })

  it('l’id di Jellyfin dentro quello di Ciak', () => {
    expect(idJellyfin(`jf-${ID}`)).toBe(ID)
    expect(idJellyfin('1AbCdEfGhIjKlMn')).toBeNull()
    expect(idJellyfin('jf-../../Users')).toBeNull()
  })
})

const sorgente = {
  Id: ID,
  Path: '/media/FILM/Song/Song.mp4',
  Container: 'mov,mp4,m4a,3gp,3g2,mj2',
  Size: 1000,
  MediaStreams: [
    { Index: 0, Type: 'Subtitle', Codec: 'subrip', Language: 'ita', IsExternal: true, IsTextSubtitleStream: true, DisplayTitle: 'Italian' },
    // Jellyfin segna predefinite anche le tracce accanto al file.
    { Index: 1, Type: 'Audio', Codec: 'aac', Language: 'eng', IsExternal: true, IsDefault: true },
    { Index: 2, Type: 'Video', Codec: 'h264', BitDepth: 8 },
    { Index: 3, Type: 'Audio', Codec: 'aac', Language: 'jpn', IsDefault: true },
    { Index: 4, Type: 'Audio', Codec: 'ac3', Language: 'ita' },
    { Index: 5, Type: 'Subtitle', Codec: 'PGSSUB', Language: 'eng', IsTextSubtitleStream: false },
  ],
}

describe('il video per il lettore', () => {
  it('le tracce audio: prima quelle del file, nel loro ordine, poi quelle accanto', () => {
    const info = infoDaSorgente(sorgente)
    expect(info.audio.map((a) => [a.indice, a.lingua])).toEqual([
      [3, 'jpn'],
      [4, 'ita'],
      [1, 'eng'],
    ])
    expect(tracciaPredefinita(info)?.indice).toBe(3)
    expect(info.pgs?.map(t => t.indice)).toEqual([5])
    expect(info.sottotitoli).toEqual([{ indice: 0, lingua: 'ita', titolo: 'Italian', esterno: true, forzato: false }])
    expect(info.nome).toBe('Song.mp4')
  })

  it('un MP4 H.264 con audio AAC si legge così com’è; MKV, HEVC e Dolby no', () => {
    expect(riproducibileDirettamente(infoDaSorgente(sorgente))).toBe(true)
    expect(riproducibileDirettamente(infoDaSorgente({ ...sorgente, Container: 'mkv' }))).toBe(false)
    const hevc = { ...sorgente, MediaStreams: sorgente.MediaStreams.map((s) => (s.Type === 'Video' ? { ...s, Codec: 'hevc' } : s)) }
    expect(riproducibileDirettamente(infoDaSorgente(hevc))).toBe(false)
    const dieciBit = { ...sorgente, MediaStreams: sorgente.MediaStreams.map((s) => (s.Type === 'Video' ? { ...s, BitDepth: 10 } : s)) }
    expect(riproducibileDirettamente(infoDaSorgente(dieciBit))).toBe(false)
    const dolby = { ...sorgente, MediaStreams: sorgente.MediaStreams.filter((s) => s.Index !== 3) }
    expect(riproducibileDirettamente(infoDaSorgente(dolby))).toBe(false)
  })

  it('gli indirizzi dei flussi portano il token e, per l’HLS, la lingua scelta', () => {
    const config = { url: 'https://casa.ts.net', token: 'tok en', userId: 'u', utente: 'ale' }
    const info = infoDaSorgente(sorgente)
    expect(flussoDiretto(`jf-${ID}`, config)).toBe(`https://casa.ts.net/Videos/${ID}/stream?static=true&ApiKey=tok+en&api_key=tok+en`)
    const hls = new URL(flussoHls(`jf-${ID}`, info, 4, 'sess1', config))
    expect(hls.pathname).toBe(`/Videos/${ID}/master.m3u8`)
    expect(hls.searchParams.get('AudioStreamIndex')).toBe('4')
    expect(hls.searchParams.get('MediaSourceId')).toBe(ID)
    expect(hls.searchParams.get('allowVideoStreamCopy')).toBe('true')
    expect(hls.searchParams.has('SubtitleStreamIndex')).toBe(false)
    for (const url of [
      flussoHls(`jf-${ID}`, info, 4, 's', config, undefined, false, 5),
      flussoHlsRidotto(`jf-${ID}`, info, 4, 'r', config, 5),
    ]) {
      const p = new URL(url).searchParams
      expect(p.get('SubtitleStreamIndex')).toBe('5')
      expect(p.get('SubtitleMethod')).toBe('Encode')
      expect(p.get('allowVideoStreamCopy')).toBe('false')
      expect(p.get('AudioStreamIndex')).toBe('4')
    }
    // Jellyfin 10.11 accetta solo `ApiKey`: con il solo `api_key` il video
    // tornava 401 e non partiva più niente. `api_key` resta per i server vecchi.
    for (const url of [hls, new URL(flussoMp4(`jf-${ID}`, info, null, 's', config)), new URL(flussoDiretto(`jf-${ID}`, config))]) {
      expect(url.searchParams.get('ApiKey')).toBe('tok en')
      expect(url.searchParams.get('api_key')).toBe('tok en')
    }
    expect(new URL(flussoHls(`jf-${ID}`, info, null, 's', config)).searchParams.has('AudioStreamIndex')).toBe(false)
    expect(sottotitoloJellyfin(`jf-${ID}`, info, 0, config)).toBe(`https://casa.ts.net/Videos/${ID}/${ID}/Subtitles/0/0/Stream.vtt?ApiKey=tok+en&api_key=tok+en`)
    expect(flussoDiretto('1AbCdEfGhIjKlMn', config)).toBe('')
  })

  it('la conversione chiede una qualità alta, non quella che Jellyfin sceglie da sé', () => {
    // Samurai Jack, un AVI XviD a 878 kbps: senza un bitrate chiesto,
    // ricompresso in H.264 si vedeva peggio che in VLC (linee nere sporche).
    const config = { url: 'https://casa.ts.net', token: 't', userId: 'u', utente: 'ale' }
    const xvid = infoDaSorgente({
      ...sorgente,
      Container: 'avi',
      MediaStreams: [
        { Index: 0, Type: 'Video', Codec: 'mpeg4', BitDepth: 8, BitRate: 878_000 },
        { Index: 1, Type: 'Audio', Codec: 'mp3', Language: 'eng' },
      ],
    })
    for (const url of [flussoHls(`jf-${ID}`, xvid, null, 's', config), flussoMp4(`jf-${ID}`, xvid, null, 's', config)]) {
      expect(Number(new URL(url).searchParams.get('VideoBitrate'))).toBeGreaterThanOrEqual(4_000_000)
    }
  })
})

describe('i file che Jellyfin non sa leggere', () => {
  // Come risponde Jellyfin per un torrent non finito: ffprobe fallisce e la
  // sorgente resta senza flussi, salvo i sottotitoli accanto al file.
  const rotto = {
    Id: ID,
    Path: '/data/Cartoni/Gumball/Season 1/The.Amazing.World.of.Gumball.S01E06.mkv',
    Container: 'mkv',
    MediaStreams: [{ Index: 0, Type: 'Subtitle', Codec: 'subrip', Language: 'ita', IsExternal: true, IsTextSubtitleStream: true }],
  }

  it('senza video né audio dentro il file è illeggibile; con dentro qualcosa no', () => {
    expect(fileIllegibile(infoDaSorgente(rotto))).toBe(true)
    expect(fileIllegibile(infoDaSorgente({ ...rotto, MediaStreams: [] }))).toBe(true)
    expect(fileIllegibile(infoDaSorgente(sorgente))).toBe(false)
    // Un file di solo audio si legge, anche se non è un video.
    expect(fileIllegibile(infoDaSorgente({ ...rotto, MediaStreams: [{ Index: 0, Type: 'Audio', Codec: 'aac' }] }))).toBe(false)
  })

  it('aprirlo lo dice subito, col nome del file e cosa fare, invece di provare a convertirlo', async () => {
    localStorage.setItem('ciak:jellyfin', JSON.stringify({ url: 'https://casa.ts.net', token: 't', userId: 'u', utente: 'ale' }))
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ Id: ID, MediaSources: [rotto] }))))
    const errore = infoVideoJellyfin(`jf-${ID}`)
    await expect(errore).rejects.toBeInstanceOf(ErroreJellyfin)
    await expect(errore).rejects.toThrow(/non riesce a leggere «The\.Amazing\.World\.of\.Gumball\.S01E06\.mkv».*Forza ricontrollo/)
  })
})

describe('sottotitoloEsternoDa', () => {
  const config = { url: 'https://casa.ts.net', token: 't' }
  const sub = (Index: number, Language: string, IsExternal = true) => ({ Index, Type: 'Subtitle', Codec: 'subrip', Language, IsExternal, IsTextSubtitleStream: true })
  it('per l’indice dei dialoghi il sottotitolo accanto al file, l’italiano prima, col titolo dell’episodio', () => {
    const s = sottotitoloEsternoDa(
      { Id: 'abc', Type: 'Episode', Name: 'Anjin', SeriesName: 'Shōgun', ParentIndexNumber: 1, IndexNumber: 1, MediaStreams: [sub(2, 'eng'), sub(3, 'ita')] },
      config,
    )
    expect(s).toEqual({ id: 'jf-abc', titolo: 'Shōgun · S1E1', lingua: 'ita', url: 'https://casa.ts.net/Videos/abc/abc/Subtitles/3/0/Stream.vtt?ApiKey=t&api_key=t' })
  })
  it('quelli dentro il file no: Jellyfin dovrebbe leggere il film intero', () => {
    expect(sottotitoloEsternoDa({ Id: 'abc', Type: 'Movie', Name: 'Kells', MediaStreams: [sub(3, 'ita', false)] }, config)).toBeNull()
    expect(sottotitoloEsternoDa({ Id: 'abc', Type: 'Movie', Name: 'Kells' }, config)).toBeNull()
  })
})

describe('infoVideoJellyfin con più versioni (le parti di Memories)', () => {
  it('apre proprio la versione scelta, non la prima', async () => {
    localStorage.setItem('ciak:jellyfin', JSON.stringify({ url: 'https://casa.ts.net', token: 't', userId: 'u', utente: 'ale' }))
    const versione = (id: string, nome: string) => ({ Id: id, Path: `Z:\\Anime\\Memories (1995)\\${nome}`, MediaStreams: [{ Index: 0, Type: 'Video', Codec: 'h264' }] })
    const prima = versione('1'.repeat(32), 'Memories (1995) - 01 - Magnetic Rose.mkv')
    const seconda = versione('2'.repeat(32), 'Memories (1995) - 02 - Stink Bomb.mkv')
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ Id: '2'.repeat(32), MediaSources: [prima, seconda] }))))
    const info = await infoVideoJellyfin(`jf-${'2'.repeat(32)}`)
    expect(info.nome).toBe('Memories (1995) - 02 - Stink Bomb.mkv')
    expect(info.sorgente).toBe('2'.repeat(32))
  })

  it('porta le anteprime per la barra del tempo della versione scelta, se Jellyfin le ha', async () => {
    localStorage.setItem('ciak:jellyfin', JSON.stringify({ url: 'https://casa.ts.net', token: 't', userId: 'u', utente: 'ale' }))
    const id = '2'.repeat(32)
    const trickplay = { [id]: { '320': { Width: 320, Height: 180, TileWidth: 10, TileHeight: 10, ThumbnailCount: 500, Interval: 10000 } } }
    const sorgente = { Id: id, Path: 'Z:\\Film\\Song.mkv', MediaStreams: [{ Index: 0, Type: 'Video', Codec: 'h264' }] }
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ Id: id, MediaSources: [sorgente], Trickplay: trickplay }))))
    const info = await infoVideoJellyfin(`jf-${id}`)
    expect(info.anteprime).toMatchObject({ larghezza: 320, colonne: 10, numero: 500, base: `https://casa.ts.net/Videos/${id}/Trickplay/320/` })
    expect(info.anteprime?.query).toContain(`MediaSourceId=${id}`)
    expect(info.anteprime?.query).toContain('ApiKey=t')
  })
})

describe('copertineJellyfin', () => {
  it('chiede in una volta quali video hanno un’immagine, e dà l’indirizzo solo di quelli', async () => {
    const config = { url: 'https://casa.ts.net', token: 't', userId: 'u', utente: 'ale' }
    const chieste: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        chieste.push(url)
        return new Response(JSON.stringify({ Items: [{ Id: ID, ImageTags: { Primary: 'abc' } }, { Id: ID2, ImageTags: {} }] }))
      }),
    )
    const copertine = await copertineJellyfin([`jf-${ID}`, `jf-${ID2}`, 'loc-123'], config)
    expect(chieste).toHaveLength(1)
    expect(chieste[0]).toContain(`Ids=${ID},${ID2}`)
    expect([...copertine.keys()]).toEqual([`jf-${ID}`])
    const url = new URL(copertine.get(`jf-${ID}`) ?? '')
    expect(url.pathname).toBe(`/Items/${ID}/Images/Primary`)
    expect(url.searchParams.get('tag')).toBe('abc')
  })

  it('senza server collegato non chiede niente', async () => {
    const fetchFinto = vi.fn()
    vi.stubGlobal('fetch', fetchFinto)
    expect((await copertineJellyfin([`jf-${ID}`], null)).size).toBe(0)
    expect(fetchFinto).not.toHaveBeenCalled()
  })
})

describe('flussoHlsRidotto', () => {
  // Il tablet lontano dal router si fermava a caricare: la qualità ridotta
  // pesa meno della metà di un episodio da 8 Mbit al secondo.
  it('chiede al più 720p e 3 Mbps, ricomprimendo il video, con la stessa lingua', () => {
    const config = { url: 'https://casa.ts.net', token: 't', userId: 'u', utente: 'ale' }
    const pesante = infoDaSorgente({
      ...sorgente,
      MediaStreams: [
        { Index: 1, Type: 'Video', Codec: 'h264', BitDepth: 8, BitRate: 8_000_000 },
        { Index: 2, Type: 'Audio', Codec: 'aac', Language: 'eng' },
        { Index: 3, Type: 'Audio', Codec: 'ac3', Language: 'ita' },
      ],
    })
    const url = new URL(flussoHlsRidotto(`jf-${ID}`, pesante, 3, 'sess-r', config))
    expect(url.pathname).toBe(`/Videos/${ID}/master.m3u8`)
    expect(Number(url.searchParams.get('VideoBitrate'))).toBe(BITRATE_RIDOTTO)
    expect(url.searchParams.get('MaxWidth')).toBe('1280')
    expect(url.searchParams.get('MaxHeight')).toBe('720')
    // Copiare il video così com'è vorrebbe dire lo stesso peso di prima.
    expect(url.searchParams.get('allowVideoStreamCopy')).toBe('false')
    expect(url.searchParams.get('AudioStreamIndex')).toBe('3')
    expect(url.searchParams.get('PlaySessionId')).toBe('sess-r')
    expect(flussoHlsRidotto('1AbCdEfGhIjKlMn', pesante, null, 's', config)).toBe('')
  })
})

describe('parametriVideo', () => {
  const conVideo = (v: Record<string, unknown>) => infoDaSorgente({ ...sorgente, Container: 'mkv', MediaStreams: [{ Index: 0, Type: 'Video', ...v }] })
  const hevc = { hevc: true, hevc10: true, av1: false }
  const soloH264 = { hevc: false, hevc10: false, av1: false }

  it('un HEVC che il browser decodifica si copia: niente conversione per la CPU del NAS', () => {
    const p = parametriVideo(conVideo({ Codec: 'hevc', BitDepth: 10, BitRate: 6_000_000, Width: 1920 }), hevc)
    expect(p.VideoCodec).toBe('h264,hevc')
    expect(p['hevc-videobitdepth']).toBe('10')
    expect(p.MaxWidth).toBeUndefined()
  })

  it('dove non lo decodifica si converte in H.264, e un 4K a 1080p', () => {
    const p = parametriVideo(conVideo({ Codec: 'hevc', BitDepth: 10, BitRate: 6_000_000, Width: 3840 }), soloH264)
    expect(p.VideoCodec).toBe('h264')
    expect(p.MaxWidth).toBe('1920')
    expect(p.MaxHeight).toBe('1080')
    expect(p['h264-videobitdepth']).toBe('8')
  })

  it('un 4K che si copia resta 4K: un tetto alla larghezza impedirebbe la copia', () => {
    expect(parametriVideo(conVideo({ Codec: 'hevc', BitDepth: 10, Width: 3840 }), hevc).MaxWidth).toBeUndefined()
  })

  // Il NAS con l'accelerazione hardware (QuickSync) regge anche il 4K: la
  // scelta è del dispositivo, e arriva qui come parametro.
  it('con «Converti in 4K» un 4K da convertire resta 4K, con un bitrate da 4K', () => {
    const uhd = conVideo({ Codec: 'hevc', BitDepth: 10, BitRate: 18_000_000, Width: 3840, Height: 2160 })
    const p = parametriVideo(uhd, soloH264, true)
    expect(p.VideoCodec).toBe('h264')
    // Il tetto è il 4K, scritto: senza una misura chiesta Jellyfin la sceglie dal bitrate.
    expect(p.MaxWidth).toBe('3840')
    expect(p.MaxHeight).toBe('2160')
    expect(Number(p.VideoBitrate)).toBe(27_000_000)
    // Spenta (di partenza), tutto come prima.
    expect(parametriVideo(uhd, soloH264)).toEqual(parametriVideo(uhd, soloH264, false))
    expect(parametriVideo(uhd, soloH264).MaxWidth).toBe('1920')
    expect(Number(parametriVideo(uhd, soloH264).VideoBitrate)).toBe(20_000_000)
  })

  it('«Converti in 4K» non tocca ciò che si copia né ciò che è già entro il Full HD', () => {
    const uhd = conVideo({ Codec: 'hevc', BitDepth: 10, BitRate: 18_000_000, Width: 3840 })
    expect(parametriVideo(uhd, hevc, true)).toEqual(parametriVideo(uhd, hevc))
    const fullHd = conVideo({ Codec: 'mpeg2video', BitDepth: 8, BitRate: 30_000_000, Width: 1920 })
    expect(parametriVideo(fullHd, soloH264, true)).toEqual(parametriVideo(fullHd, soloH264))
    expect(parametriVideo(fullHd, soloH264, true).MaxWidth).toBeUndefined()
  })

  it('un file più largo del 4K, convertito in 4K, scende a 4K', () => {
    const p = parametriVideo(conVideo({ Codec: 'hevc', BitDepth: 10, Width: 7680 }), soloH264, true)
    expect(p.MaxWidth).toBe('3840')
    expect(p.MaxHeight).toBe('2160')
  })

  it('un Blu-ray H.264 da 30 Mbps chiede il suo bitrate: col tetto di 20 Jellyfin lo riconvertiva da capo', () => {
    expect(Number(parametriVideo(conVideo({ Codec: 'h264', BitDepth: 8, BitRate: 30_000_000 }), soloH264).VideoBitrate)).toBe(30_000_000)
    // Da convertire, il tetto resta.
    expect(Number(parametriVideo(conVideo({ Codec: 'mpeg2video', BitDepth: 8, BitRate: 30_000_000 }), soloH264).VideoBitrate)).toBe(20_000_000)
  })

  it('l’indirizzo dell’HLS porta la scelta', () => {
    const config = { url: 'https://casa.ts.net', token: 't', userId: 'u', utente: 'ale' }
    const url = new URL(flussoHls(`jf-${ID}`, conVideo({ Codec: 'hevc', BitDepth: 8 }), null, 's', config, hevc))
    expect(url.searchParams.get('VideoCodec')).toBe('h264,hevc')
    expect(new URL(flussoHls(`jf-${ID}`, conVideo({ Codec: 'hevc', BitDepth: 8 }), null, 's', config)).searchParams.get('VideoCodec')).toBe('h264')
  })

  it('e «Converti in 4K»; la qualità ridotta no, resta a 720p', () => {
    const config = { url: 'https://casa.ts.net', token: 't', userId: 'u', utente: 'ale' }
    const uhd = conVideo({ Codec: 'hevc', BitDepth: 10, BitRate: 18_000_000, Width: 3840 })
    expect(new URL(flussoHls(`jf-${ID}`, uhd, null, 's', config, soloH264, true)).searchParams.get('MaxWidth')).toBe('3840')
    expect(new URL(flussoHls(`jf-${ID}`, uhd, null, 's', config, soloH264)).searchParams.get('MaxWidth')).toBe('1920')
    expect(new URL(flussoHlsRidotto(`jf-${ID}`, uhd, null, 's', config)).searchParams.get('MaxWidth')).toBe('1280')
  })
})

describe('bitrateConversione', () => {
  const conBitrate = (b?: number) => infoDaSorgente({ ...sorgente, MediaStreams: [{ Index: 0, Type: 'Video', Codec: 'hevc', BitDepth: 10, BitRate: b }] })

  it('almeno 4 Mbps, anche per un file piccolo: ricomprimere costa sempre qualcosa', () => {
    expect(bitrateConversione(conBitrate(878_000))).toBe(4_000_000)
  })

  it('un file ricco tiene il suo bitrate, con un margine: il doppio da un formato moderno, una volta e mezza dagli altri', () => {
    expect(bitrateConversione(conBitrate(6_000_000))).toBe(12_000_000)
    const xvid = infoDaSorgente({ ...sorgente, MediaStreams: [{ Index: 0, Type: 'Video', Codec: 'mpeg4', BitDepth: 8, BitRate: 4_000_000 }] })
    expect(bitrateConversione(xvid)).toBe(6_000_000)
  })

  // Un walkthrough di YouTube in VP9 a 1080p60, da 4 Mbps: convertito a 6 si
  // impastava a ogni movimento.
  it('in alta definizione almeno 8 Mbps, e a 60 fotogrammi una volta e mezza', () => {
    const youtube = (BitRate?: number, RealFrameRate = 60) =>
      infoDaSorgente({ ...sorgente, MediaStreams: [{ Index: 0, Type: 'Video', Codec: 'vp9', BitDepth: 8, BitRate, Width: 1920, Height: 1080, RealFrameRate }] })
    expect(bitrateConversione(youtube(4_000_000))).toBe(12_000_000)
    expect(bitrateConversione(youtube(4_000_000, 30))).toBe(8_000_000)
    expect(bitrateConversione(youtube(undefined))).toBe(12_000_000)
    expect(bitrateConversione(youtube(15_000_000))).toBe(20_000_000)
  })

  it('con un tetto, per non soffocare la rete fuori casa', () => {
    expect(bitrateConversione(conBitrate(60_000_000))).toBe(20_000_000)
  })

  it('senza bitrate noto, una qualità alta di partenza', () => {
    expect(bitrateConversione(conBitrate(undefined))).toBe(8_000_000)
  })

  describe('convertendo in 4K', () => {
    const uhd = (b?: number, larghezza = 3840) => infoDaSorgente({ ...sorgente, MediaStreams: [{ Index: 0, Type: 'Video', Codec: 'hevc', BitDepth: 10, BitRate: b, Width: larghezza }] })

    it('quattro volte i pixel, quattro volte il minimo', () => {
      expect(bitrateConversione(uhd(6_000_000), true)).toBe(16_000_000)
      expect(bitrateConversione(uhd(18_000_000), true)).toBe(27_000_000)
    })

    // Sotto i 28 Mbps «da 30 fotogrammi» Jellyfin rimpicciolisce da sé un 4K
    // a 1440p: il tetto (e ciò che si chiede senza bitrate noto) sta sopra
    // anche a 60 fotogrammi al secondo.
    it('al più 40 Mbps, e 40 senza bitrate noto: sotto, Jellyfin rimpicciolisce da sé', () => {
      expect(bitrateConversione(uhd(70_000_000), true)).toBe(40_000_000)
      expect(bitrateConversione(uhd(undefined), true)).toBe(40_000_000)
      expect(40_000_000 / Math.sqrt(60 / 30)).toBeGreaterThan(28_000_000)
    })

    it('entro il Full HD la scelta non cambia niente', () => {
      expect(bitrateConversione(uhd(60_000_000, 1920), true)).toBe(20_000_000)
      expect(bitrateConversione(uhd(undefined, 1920), true)).toBe(8_000_000)
    })
  })
})

describe('collegamento ed elenco', () => {
  it('collega con utente e password e ricorda solo il token', async () => {
    const fetchFinto = vi.fn(async () => new Response(JSON.stringify({ AccessToken: 'TOK', User: { Id: 'U1', Name: 'Ale' } })))
    vi.stubGlobal('fetch', fetchFinto)
    vi.stubGlobal('location', { protocol: 'https:' })
    await collegaJellyfin('casa.ts.net', 'ale', 'segreta')
    const [url, init] = fetchFinto.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://casa.ts.net/Users/AuthenticateByName')
    expect(JSON.parse(init.body as string)).toEqual({ Username: 'ale', Pw: 'segreta' })
    expect(leggiJellyfin()).toEqual({ url: 'https://casa.ts.net', token: 'TOK', userId: 'U1', utente: 'Ale' })
    expect(JSON.stringify(leggiJellyfin())).not.toContain('segreta')
    scollegaJellyfin()
    expect(jellyfinCollegato()).toBe(false)
    // Il token si revoca anche sul server.
    const [uscita, initUscita] = fetchFinto.mock.calls[1] as unknown as [string, RequestInit]
    expect(uscita).toBe('https://casa.ts.net/Sessions/Logout')
    expect((initUscita.headers as Record<string, string>).Authorization).toContain('Token="TOK"')
  })

  it('una password sbagliata e un server spento si dicono in chiaro', async () => {
    vi.stubGlobal('location', { protocol: 'https:' })
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 401 })))
    await expect(collegaJellyfin('casa.ts.net', 'ale', 'x')).rejects.toThrow('Utente o password sbagliati.')
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))))
    await expect(collegaJellyfin('casa.ts.net', 'ale', 'x')).rejects.toThrow(/Tailscale/)
    expect(jellyfinCollegato()).toBe(false)
  })

  it('l’elenco usa le librerie; senza i permessi per leggerle va avanti col solo percorso', async () => {
    localStorage.setItem('ciak:jellyfin', JSON.stringify({ url: 'https://casa.ts.net', token: 'TOK', userId: 'U1', utente: 'ale' }))
    const elementi = { Items: [{ Id: ID, Type: 'Movie', Path: '/m/FILM/Alien (1979)/Alien.mp4' }] }
    const conLibrerie = vi.fn(async (url: string) =>
      url.includes('VirtualFolders') ? new Response(JSON.stringify([{ Name: 'Film', Locations: ['/m/FILM'] }])) : new Response(JSON.stringify(elementi)),
    )
    vi.stubGlobal('fetch', conLibrerie)
    expect((await elencaVideoJellyfin())[0]).toMatchObject({ categoria: 'FILM', cartella: 'Alien (1979)' })
    const chiamata = conLibrerie.mock.calls[1] as unknown as [string, RequestInit]
    expect(chiamata[0]).toContain('/Items?userId=U1&Recursive=true')
    expect((chiamata[1].headers as Record<string, string>).Authorization).toContain('Token="TOK"')

    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.includes('VirtualFolders') ? new Response('', { status: 403 }) : new Response(JSON.stringify(elementi)))))
    expect((await elencaVideoJellyfin())[0]).toMatchObject({ categoria: null, cartella: 'Alien (1979)' })

    // Un token tolto dal server non si ingoia: va ricollegato.
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 401 })))
    await expect(elencaVideoJellyfin()).rejects.toMatchObject({ sessione: true })
  })
})

describe('unisciFonti', () => {
  const v = (id: string, name: string) => ({ id, name, size: null, mimeType: 'video/mp4', cartella: null })
  it('lo stesso file nella cartella e a casa compare una volta, quella di casa', () => {
    const tutti = unisciFonti([v('d1', 'Alien.1979.mp4'), v('d2', 'Brazil.1985.mp4')], [v(`jf-${ID}`, 'alien.1979.MP4')])
    expect(tutti.map((x) => x.id)).toEqual([`jf-${ID}`, 'd2'])
  })
  it('senza il server di casa l’elenco della cartella resta quello', () => {
    const cartella = [v('d1', 'Alien.1979.mp4')]
    expect(unisciFonti(cartella, [])).toBe(cartella)
  })
})

describe('esameDaElemento (la pagina «Salute della videoteca»)', () => {
  const video = { Index: 0, Type: 'Video' }
  const sub = (Language: string | undefined, testo = true) => ({ Index: 1, Type: 'Subtitle', Language, IsTextSubtitleStream: testo })

  it('senza traccia video il file è rotto: Jellyfin non ne ha letto niente', () => {
    expect(esameDaElemento({ Id: 'abc', MediaStreams: [] })).toEqual({ id: 'jf-abc', rotto: true, italiano: false })
    expect(esameDaElemento({ Id: 'abc', MediaStreams: [video] }).rotto).toBe(false)
  })

  it('i sottotitoli italiani contano solo se di testo; uno senza lingua non dice niente', () => {
    expect(esameDaElemento({ Id: 'a', MediaStreams: [video, sub('ita')] }).italiano).toBe(true)
    expect(esameDaElemento({ Id: 'a', MediaStreams: [video, sub('ita', false)] }).italiano).toBe(false)
    expect(esameDaElemento({ Id: 'a', MediaStreams: [video, sub('eng'), sub(undefined)] }).italiano).toBeNull()
  })
})

describe('espandiVersioni (le parti di Memories)', () => {
  it('un film con più versioni diventa un video per versione, col suo id e il suo file', () => {
    const memories = { Id: 'a'.repeat(32), Type: 'Movie', Path: 'Z:\\Anime\\Memories (1995)\\Memories (1995) - 01 - Magnetic Rose.mkv', MediaSourceCount: 3 }
    const altro = { Id: 'b'.repeat(32), Type: 'Movie', Path: 'Z:\\Film\\Alien.mkv' }
    const sorgenti = new Map([
      [
        memories.Id,
        ['01 - Magnetic Rose', '02 - Stink Bomb', '03 - Cannon Fodder'].map((p, i) => ({ Id: String(i + 1).repeat(32), Path: `Z:\\Anime\\Memories (1995)\\Memories (1995) - ${p}.mkv` })),
      ],
    ])
    const tutti = espandiVersioni([memories, altro], sorgenti)
    expect(tutti.map((e) => e.Id)).toEqual(['1'.repeat(32), '2'.repeat(32), '3'.repeat(32), 'b'.repeat(32)])
    expect(tutti[1].Path).toMatch(/02 - Stink Bomb\.mkv$/)
  })

  it('senza le sue versioni (non lette) resta com’era', () => {
    const e = { Id: 'a'.repeat(32), Type: 'Movie', Path: 'x.mkv', MediaSourceCount: 2 }
    expect(espandiVersioni([e], new Map())).toEqual([e])
  })
})
