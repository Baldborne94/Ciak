import { describe, it, expect } from 'vitest'
import { componiVideoteca } from './elencoVideoteca'
import type { VideoFile } from './fileVideo'
import type { InfoTitoli } from './useInfoTitoli'
import type { VoceStreaming } from './streaming'
import {
  LARGHEZZA_MODULO,
  MISURE,
  PER_MODULO,
  SCAFFALI_PERSONE,
  ammorbidisci,
  chiaviTitoli,
  custodieDaVideoteca,
  filtraCustodie,
  schedeNegozio,
  davantiA,
  decennio,
  disponiNegozio,
  etichettaDisco,
  guarda,
  muovi,
  posaIniziale,
  scaffaliPer,
  trasformazioneSala,
  INCLINAZIONE_MAX,
  type Custodia,
} from './negozio'

// Il negozio senza il browser: quali custodie finiscono sugli scaffali, come
// si dividono i reparti, dove stanno le gondole e come ci si cammina in mezzo
// senza attraversarle. Che la sala si disegni lo prova e2e/negozio.spec.ts.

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

function custodia(titolo: string, campi: Partial<Custodia> = {}): Custodia {
  return {
    id: titolo,
    titolo,
    anno: null,
    generi: [],
    poster: null,
    tipo: 'film',
    scheda: 'Film',
    registi: [],
    attori: [],
    titoli: [],
    disco: { videoId: `loc-${titolo}`, file: `${titolo}.mp4`, titoloLettore: titolo, episodio: null, stato: 'nuovo' },
    ...campi,
  }
}

const GENERI = new Map([
  [27, 'Horror'],
  [28, 'Azione'],
  [35, 'Commedia'],
])

describe('custodieDaVideoteca', () => {
  const saga = { id: 8091, name: 'Alien', posterPath: '/alien.jpg' }
  const mostrati = [
    video('loc-a1', 'Alien.1979.mp4', { categoria: 'FILM' }),
    video('loc-a2', 'Aliens.1986.mp4', { categoria: 'FILM' }),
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
    episodio('loc-s1', 1, { visto_il: '2026-02-01T00:00:00Z', updated_at: '2026-02-01T00:00:00Z' }),
    episodio('loc-s2', 2),
    episodio('loc-s3', 3),
  ])
  const info: InfoTitoli = {
    anni: new Map([['movie-348', '1979'], ['movie-679', '1986'], ['tv-126308', '2024']]),
    generi: new Map([['movie-348', [27, 28]], ['movie-679', [28]], ['tv-126308', [18]]]),
    titoli: new Map([['movie-348', ['Alien - Lo straniero']]]),
    saghe: new Map([['movie-348', saga], ['movie-679', saga]]),
  }
  const persone = new Map([
    ['movie-348', { registi: ['Ridley Scott'], attori: ['Sigourney Weaver', 'Tom Skerritt'] }],
    ['tv-126308', { registi: ['Rachel Kondo'], attori: ['Hiroyuki Sanada'] }],
  ])
  const composta = componiVideoteca(mostrati, archivio, info, [])
  const custodie = custodieDaVideoteca(composta, archivio, persone)
  const di = (titolo: string) => custodie.find((c) => c.titolo === titolo) as Custodia

  it('i film di una saga hanno ognuno la sua custodia, non una cartella', () => {
    expect(custodie.map((c) => c.titolo).sort()).toEqual(['Alien', 'Aliens', 'Paprika.2006', 'Shōgun'])
    expect(di('Alien')).toMatchObject({ tipo: 'film', anno: '1979', generi: [27, 28], poster: '/a1.jpg' })
  })

  it('il disco di un film fa partire il suo file, e sa se è visto o lasciato a metà', () => {
    expect(di('Alien').disco).toMatchObject({ videoId: 'loc-a1', file: 'Alien.1979.mp4', titoloLettore: 'Alien', stato: 'visto' })
    expect(di('Aliens').disco.stato).toBe('riprendi')
    expect(di('Paprika.2006').disco.stato).toBe('nuovo')
  })

  it('una serie è una custodia sola, col prossimo episodio sul disco', () => {
    const shogun = di('Shōgun')
    expect(shogun).toMatchObject({ tipo: 'serie', anno: '2024', poster: '/shogun.jpg' })
    expect(shogun.disco).toMatchObject({ videoId: 'loc-s2', episodio: 'S1E2', titoloLettore: 'Shōgun · S1E2', stato: 'nuovo' })
  })

  it('finita la serie, sul disco torna il primo episodio, da riguardare', () => {
    const tutti = new Map([...archivio].map(([id, v]) => [id, v.media_type === 'tv' ? { ...v, visto_il: '2026-03-01T00:00:00Z' } : v]))
    const finita = custodieDaVideoteca(componiVideoteca(mostrati, tutti, info, []), tutti).find((c) => c.tipo === 'serie') as Custodia
    expect(finita.disco).toMatchObject({ videoId: 'loc-s1', episodio: 'S1E1', stato: 'visto' })
    expect(etichettaDisco(finita)).toBe('▶ Riguarda «Shōgun» · S1E1')
  })

  it('ogni custodia sa in che scheda della videoteca sta: la serie, quella dei suoi episodi', () => {
    expect(custodie.map((c) => [c.titolo, c.scheda]).sort()).toEqual([
      ['Alien', 'Film'],
      ['Aliens', 'Film'],
      ['Paprika.2006', 'Anime'],
      ['Shōgun', 'Serie TV'],
    ])
    // Senza cartelle di categoria restano «Film» e «Serie».
    const senza = mostrati.map((v) => ({ ...v, categoria: null }))
    const sciolte = custodieDaVideoteca(componiVideoteca(senza, archivio, info, []), archivio)
    expect([...new Set(sciolte.map((c) => c.scheda))].sort()).toEqual(['Film', 'Serie'])
  })

  it('porta regista, attori e titoli originali, quando il catalogo li ha dati', () => {
    expect(di('Alien')).toMatchObject({ registi: ['Ridley Scott'], attori: ['Sigourney Weaver', 'Tom Skerritt'], titoli: ['Alien - Lo straniero'] })
    expect(di('Shōgun')).toMatchObject({ registi: ['Rachel Kondo'], attori: ['Hiroyuki Sanada'] })
    // Chi non è ancora arrivato (o non è riconosciuto) resta senza nomi, non senza custodia.
    expect(di('Aliens')).toMatchObject({ registi: [], attori: [] })
    expect(di('Paprika.2006')).toMatchObject({ registi: [], attori: [] })
  })

  it('le chiavi da chiedere al catalogo: una per titolo riconosciuto, film e serie', () => {
    expect(chiaviTitoli(composta, archivio)).toEqual(['movie-348', 'movie-679', 'tv-126308'])
  })

  it('il disco dice cosa farà', () => {
    expect(etichettaDisco(di('Aliens'))).toBe('▶ Riprendi «Aliens»')
    expect(etichettaDisco(di('Paprika.2006'))).toBe('▶ Guarda «Paprika.2006»')
  })
})

describe('scaffaliPer', () => {
  const custodie = [
    custodia('Zombi', { anno: '1978', generi: [27] }),
    custodia('Alien', { anno: '1979', generi: [27, 28] }),
    custodia('Aliens', { anno: '1986', generi: [28] }),
    custodia('Èra glaciale', { anno: '2002', generi: [35] }),
    custodia('2001: Odissea nello spazio', { anno: '1968', generi: [999] }),
    custodia('Senza niente'),
    custodia('Shōgun', { anno: '2024', tipo: 'serie', scheda: 'Serie TV', generi: [28] }),
    custodia('Paprika', { anno: '2006', scheda: 'Anime' }),
  ]
  const nomi = (reparto: Parameters<typeof scaffaliPer>[1]) => scaffaliPer(custodie, reparto, GENERI).map((s) => `${s.nome}: ${s.custodie.map((c) => c.titolo).join(', ')}`)

  it('per genere: una copia sola, sotto il genere principale; chi non ne ha in fondo', () => {
    expect(nomi('genere')).toEqual([
      'Azione: Aliens, Shōgun',
      'Commedia: Èra glaciale',
      // Alien è anche d'azione, ma sta una volta sola: sotto il primo genere.
      'Horror: Alien, Zombi',
      // Un genere che non ha nome (id sconosciuto) vale come nessun genere.
      'Senza genere: 2001: Odissea nello spazio, Paprika, Senza niente',
    ])
  })

  it('per anno: i decenni dal più recente, dentro in ordine d’anno', () => {
    expect(nomi('decennio')).toEqual([
      'Anni 2020: Shōgun',
      'Anni 2000: Èra glaciale, Paprika',
      "Anni '80: Aliens",
      "Anni '70: Zombi, Alien",
      "Anni '60: 2001: Odissea nello spazio",
      'Anno sconosciuto: Senza niente',
    ])
  })

  it('in ordine alfabetico: senza accenti, e i numeri in fondo', () => {
    expect(nomi('alfabeto')).toEqual(['A: Alien, Aliens', 'E: Èra glaciale', 'P: Paprika', 'S: Senza niente, Shōgun', 'Z: Zombi', '#: 2001: Odissea nello spazio'])
  })

  it('per categoria: le schede della videoteca', () => {
    expect(nomi('tipo')).toEqual(['Anime: Paprika', 'Film: 2001: Odissea nello spazio, Alien, Aliens, Èra glaciale, Senza niente, Zombi', 'Serie TV: Shōgun'])
  })

  it('nello stesso scaffale i film vengono prima delle serie, ognuno nel suo ordine', () => {
    const misti = [
      custodia('Zeta', { generi: [27] }),
      custodia('Alfa (serie)', { generi: [27], tipo: 'serie', anno: '1990' }),
      custodia('Beta', { generi: [27], anno: '2001' }),
      custodia('Omega (serie)', { generi: [27], tipo: 'serie', anno: '1985' }),
    ]
    expect(scaffaliPer(misti, 'genere', GENERI)[0].custodie.map((c) => c.titolo)).toEqual(['Beta', 'Zeta', 'Alfa (serie)', 'Omega (serie)'])
    // Per anno, lo stesso: prima i film in ordine d'anno, poi le serie.
    const anni90 = [custodia('Film 99', { anno: '1999' }), custodia('Serie 91', { anno: '1991', tipo: 'serie' }), custodia('Film 93', { anno: '1993' })]
    expect(scaffaliPer(anni90, 'decennio', GENERI)[0].custodie.map((c) => c.titolo)).toEqual(['Film 93', 'Film 99', 'Serie 91'])
  })

  it('i decenni si dicono come si dicono', () => {
    expect(decennio('1994')).toBe("Anni '90")
    expect(decennio('2010-07-16')).toBe('Anni 2010')
    expect(decennio(null)).toBeNull()
    expect(decennio('')).toBeNull()
  })
})

describe('scaffali per regista e per attore', () => {
  const custodie = [
    custodia('Alien', { anno: '1979', registi: ['Ridley Scott'], attori: ['Sigourney Weaver', 'Tom Skerritt'] }),
    custodia('Blade Runner', { anno: '1982', registi: ['Ridley Scott'], attori: ['Harrison Ford'] }),
    custodia('Aliens', { anno: '1986', registi: ['James Cameron'], attori: ['Sigourney Weaver', 'Michael Biehn'] }),
    custodia('Il fuggitivo', { anno: '1993', registi: ['Andrew Davis'], attori: ['Harrison Ford'] }),
    custodia('Shōgun', { anno: '2024', tipo: 'serie', registi: ['Rachel Kondo', 'Justin Marks'], attori: ['Hiroyuki Sanada'] }),
    custodia('Sconosciuto'),
  ]
  const nomi = (reparto: 'regista' | 'attore', da = custodie) => scaffaliPer(da, reparto, GENERI).map((s) => `${s.nome}: ${s.custodie.map((c) => c.titolo).join(', ')}`)

  it('ha uno scaffale suo chi ha almeno due titoli, in ordine d’anno; gli altri stanno insieme, per nome del regista', () => {
    expect(nomi('regista')).toEqual([
      'Ridley Scott: Alien, Blade Runner',
      // Andrew Davis, James Cameron, poi la serie (Rachel Kondo), e in fondo chi non ha regista.
      'Altri registi: Il fuggitivo, Aliens, Sconosciuto, Shōgun',
    ])
  })

  it('per attore un titolo sta sotto ognuno dei suoi attori che ha uno scaffale, come in una ricerca', () => {
    expect(nomi('attore')).toEqual([
      'Harrison Ford: Blade Runner, Il fuggitivo',
      'Sigourney Weaver: Alien, Aliens',
      'Altri attori: Sconosciuto, Shōgun',
    ])
  })

  it('i più presenti per primi, e mai più scaffali del tetto: gli altri finiscono fra gli «Altri»', () => {
    const tanti = Array.from({ length: SCAFFALI_PERSONE + 3 }, (_, i) => [
      custodia(`A${i}`, { registi: [`Regista ${String(i).padStart(2, '0')}`] }),
      custodia(`B${i}`, { registi: [`Regista ${String(i).padStart(2, '0')}`] }),
    ]).flat()
    const conTre = [...tanti, custodia('C', { registi: ['Regista 20'] })]
    const scaffali = scaffaliPer(conTre, 'regista', GENERI)
    expect(scaffali).toHaveLength(SCAFFALI_PERSONE + 1)
    expect(scaffali[0].nome).toBe('Regista 20')
    expect(scaffali[scaffali.length - 1].nome).toBe('Altri registi')
    // Nessun titolo perso: chi resta fuori dal tetto è fra gli altri.
    expect(scaffali.flatMap((s) => s.custodie)).toHaveLength(conTre.length)
  })

  it('finché il catalogo non ha risposto, tutto sta fra gli «Altri» invece di sparire', () => {
    expect(nomi('regista', [custodia('Uno'), custodia('Due')])).toEqual(['Altri registi: Due, Uno'])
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

describe('disponiNegozio', () => {
  const tanti = (n: number, prefisso: string) => Array.from({ length: n }, (_, i) => custodia(`${prefisso} ${i}`))

  it('ogni reparto comincia su un modulo suo, e uno lungo continua sul modulo accanto', () => {
    const pianta = disponiNegozio([
      { nome: 'Azione', custodie: tanti(PER_MODULO + 3, 'A') },
      { nome: 'Horror', custodie: tanti(2, 'H') },
    ])
    expect(pianta.moduli.map((m) => [m.reparto, m.primo, m.custodie.length])).toEqual([
      ['Azione', true, PER_MODULO],
      ['Azione', false, 3],
      ['Horror', true, 2],
    ])
    // Nessuna custodia persa né doppia.
    expect(pianta.moduli.flatMap((m) => m.custodie.map((c) => c.titolo))).toHaveLength(PER_MODULO + 5)
  })

  const reparti = (n: number) => Array.from({ length: n }, (_, i) => ({ nome: `R${i}`, custodie: tanti(1, `R${i}`) }))
  const centro = (g: { x0: number; x1: number }) => (g.x0 + g.x1) / 2

  it('le gondole corrono dall’ingresso verso il fondo, e sono almeno due: in mezzo c’è la corsia', () => {
    const pianta = disponiNegozio(reparti(1))
    expect(pianta.gondole).toHaveLength(2)
    for (const g of pianta.gondole) expect(g.z1 - g.z0).toBeGreaterThan(g.x1 - g.x0)
    expect(pianta.gondole[1].x0 - pianta.gondole[0].x1).toBe(MISURE.corridoio)
  })

  it('si riempiono prima i due lati della corsia in mezzo: entrando ci sono scaffali da una parte e dall’altra', () => {
    const [sinistra, destra] = disponiNegozio(reparti(2)).moduli
    // Il primo sta sulla gondola di sinistra e guarda a destra, verso la
    // corsia; il secondo gli sta di fronte.
    expect([sinistra.verso, destra.verso]).toEqual([1, -1])
    expect(destra.x - sinistra.x).toBe(MISURE.corridoio)
    expect(destra.z).toBe(sinistra.z)
  })

  it('con pochi titoli le gondole sono corte; piene, hanno al massimo quattro moduli per lato', () => {
    const corta = disponiNegozio(reparti(4))
    expect(corta.gondole[0].z1 - corta.gondole[0].z0).toBe(2 * LARGHEZZA_MODULO + MISURE.stacco)
    const piena = disponiNegozio(reparti(9))
    expect(piena.gondole).toHaveLength(2)
    expect(piena.moduli.map((m) => m.verso)).toEqual([1, 1, 1, 1, -1, -1, -1, -1, -1])
    // Finita la corsia in mezzo, il nono va sul lato che guarda la parete di sinistra.
    expect(piena.moduli[8].x).toBe(piena.gondole[0].x0)
    expect(piena.moduli[4].x).toBe(piena.gondole[1].x0)
  })

  it('finite le corsie, si aggiunge una gondola a destra', () => {
    const pianta = disponiNegozio(reparti(4 * MISURE.moduliPerLato + 1))
    expect(pianta.gondole).toHaveLength(3)
    // Le facce interne, da sinistra: quattro in tutto; la quinta è la prima che guarda una parete.
    const facce = [0, 4, 8, 12, 16].map((i) => pianta.moduli[i])
    expect(facce.map((m) => [pianta.gondole.findIndex((g) => m.x === g.x0 || m.x === g.x1), m.verso])).toEqual([
      [0, 1],
      [1, -1],
      [1, 1],
      [2, -1],
      [0, -1],
    ])
  })

  it('un reparto lungo continua sul modulo alla destra di chi lo guarda', () => {
    const pianta = disponiNegozio(reparti(8))
    const [a, b] = pianta.moduli // guardano a destra: chi li guarda ha l'ingresso a sinistra
    expect(a.z - b.z).toBe(LARGHEZZA_MODULO + MISURE.stacco)
    const [c, d] = pianta.moduli.slice(4) // guardano a sinistra: l'ingresso è a destra
    expect(d.z - c.z).toBe(LARGHEZZA_MODULO + MISURE.stacco)
  })

  it('il cartello di una gondola dice i reparti che ospita', () => {
    const pianta = disponiNegozio([
      { nome: 'Azione', custodie: tanti(PER_MODULO + 1, 'A') },
      { nome: 'Horror', custodie: tanti(1, 'H') },
      { nome: 'Western', custodie: tanti(1, 'W') },
    ])
    // Quattro moduli, due per lato: Azione a sinistra della corsia, gli altri a destra.
    expect(pianta.gondole.map((g) => g.reparti)).toEqual([['Azione'], ['Horror', 'Western']])
  })

  it('i moduli stanno sulle facce delle gondole, e le gondole dentro la stanza', () => {
    const pianta = disponiNegozio(Array.from({ length: 11 }, (_, i) => ({ nome: `R${i}`, custodie: tanti(30, `R${i}`) })))
    for (const m of pianta.moduli) {
      const g = pianta.gondole.find((g) => m.x === (m.verso === 1 ? g.x1 : g.x0))
      expect(g, `modulo ${m.chiave}`).toBeDefined()
      expect(m.z - LARGHEZZA_MODULO / 2).toBeGreaterThanOrEqual(g!.z0)
      expect(m.z + LARGHEZZA_MODULO / 2).toBeLessThanOrEqual(g!.z1)
    }
    // Due moduli non stanno mai nello stesso posto.
    expect(new Set(pianta.moduli.map((m) => `${m.x}/${m.z}/${m.verso}`)).size).toBe(pianta.moduli.length)
    for (const g of pianta.gondole) {
      expect(g.x0).toBeGreaterThan(pianta.stanza.x0)
      expect(g.x1).toBeLessThan(pianta.stanza.x1)
      expect(g.z0).toBeGreaterThan(pianta.stanza.z0)
      expect(g.z1).toBeLessThan(pianta.stanza.z1)
    }
  })

  it('si entra davanti a una corsia, non contro la testa di una gondola', () => {
    for (const n of [1, 9, 17, 30, 50]) {
      const pianta = disponiNegozio(reparti(n))
      const p = posaIniziale(pianta)
      expect(pianta.gondole.some((g) => p.x > g.x0 - 100 && p.x < g.x1 + 100), `${n} reparti`).toBe(false)
      // La corsia più vicina al centro della sala.
      expect(Math.abs(p.x)).toBeLessThanOrEqual((MISURE.corridoio + MISURE.profondita) / 2)
      expect(Math.abs(p.x - centro(pianta.gondole[0]))).toBeGreaterThan(0)
    }
  })

  it('un negozio senza titoli ha comunque una stanza in cui stare', () => {
    const pianta = disponiNegozio([])
    expect(pianta.moduli).toEqual([])
    const p = posaIniziale(pianta)
    expect(p.z).toBeLessThan(pianta.stanza.z1)
    expect(p.z).toBeGreaterThan(pianta.stanza.z0)
  })
})

describe('camminare nel negozio', () => {
  const pianta = disponiNegozio(Array.from({ length: 9 }, (_, i) => ({ nome: `R${i}`, custodie: [custodia(`T${i}`)] })))
  const fermo = { avanti: 0, lato: 0, gira: 0 }
  // Tanti passi da un decimo di secondo.
  const cammina = (da: ReturnType<typeof posaIniziale>, comandi: Partial<typeof fermo> & { corsa?: boolean }, secondi: number) => {
    let p = da
    for (let i = 0; i < secondi * 10; i++) p = muovi(p, { ...fermo, ...comandi }, 0.1, pianta)
    return p
  }

  it('si entra guardando gli scaffali, e avanti porta verso il fondo', () => {
    const p = posaIniziale(pianta)
    const dopo = cammina(p, { avanti: 1 }, 0.5)
    expect(dopo.z).toBeLessThan(p.z)
    expect(dopo.x).toBeCloseTo(p.x)
    expect(dopo.direzione).toBe(0)
  })

  it('girati a destra, avanti porta a destra; il passo di lato non gira', () => {
    const p = { ...posaIniziale(pianta), direzione: Math.PI / 2 }
    expect(cammina(p, { avanti: 1 }, 0.5).x).toBeGreaterThan(p.x)
    const diLato = cammina(posaIniziale(pianta), { lato: 1 }, 0.5)
    expect(diLato.x).toBeGreaterThan(0)
    expect(diLato.direzione).toBe(0)
  })

  it('di corsa si fa il doppio della strada', () => {
    const p = posaIniziale(pianta)
    const passo = p.z - cammina(p, { avanti: 1 }, 0.3).z
    const corsa = p.z - cammina(p, { avanti: 1, corsa: true }, 0.3).z
    expect(corsa).toBeCloseTo(passo * 2)
  })

  // In mezzo alla corsia, a metà delle gondole.
  const inCorsia = { ...posaIniziale(pianta), z: (pianta.gondole[0].z0 + pianta.gondole[0].z1) / 2 }

  it('andando dritti si percorre la corsia fino in fondo', () => {
    const dopo = cammina(posaIniziale(pianta), { avanti: 1 }, 20)
    expect(dopo.z).toBeLessThan(pianta.gondole[0].z0)
    expect(dopo.x).toBeCloseTo(posaIniziale(pianta).x)
  })

  it('non si attraversano gli scaffali: di lato ci si ferma davanti alla gondola', () => {
    const dopo = cammina(inCorsia, { lato: 1 }, 20)
    expect(dopo.x).toBeGreaterThan(inCorsia.x)
    expect(dopo.x).toBeLessThan(pianta.gondole[1].x0)
  })

  it('contro uno scaffale di sbieco si scivola lungo il fianco', () => {
    // Fermi contro la gondola di destra, camminando in diagonale verso il
    // fondo e verso lo scaffale: x resta dov'è, z continua.
    const contro = cammina(inCorsia, { lato: 1 }, 20)
    const diSbieco = cammina({ ...contro, direzione: Math.PI / 4 }, { avanti: 1 }, 1)
    expect(diSbieco.x).toBeCloseTo(contro.x, 0)
    expect(diSbieco.z).toBeLessThan(contro.z - 100)
  })

  it('non si esce dalla stanza', () => {
    const indietro = cammina(posaIniziale(pianta), { avanti: -1 }, 30)
    expect(indietro.z).toBeLessThan(pianta.stanza.z1)
    const inFondo = cammina(posaIniziale(pianta), { avanti: 1 }, 60)
    expect(inFondo.z).toBeGreaterThan(pianta.stanza.z0)
    // Dal fondo, dove le gondole non arrivano, di lato fino alla parete.
    const aDestra = cammina(inFondo, { lato: 1 }, 60)
    expect(aDestra.x).toBeGreaterThan(pianta.gondole[1].x1)
    expect(aDestra.x).toBeLessThan(pianta.stanza.x1)
  })

  it('una scheda rimasta in sottofondo non fa un salto al ritorno', () => {
    const p = posaIniziale(pianta)
    // Dieci secondi «passati» in un fotogramma contano come un decimo.
    expect(muovi(p, { ...fermo, avanti: 1 }, 10, pianta).z).toBeCloseTo(muovi(p, { ...fermo, avanti: 1 }, 0.1, pianta).z)
  })

  it('i comandi non scattano: partono piano, arrivano, e allo stesso modo si fermano', () => {
    const avanti = { ...fermo, avanti: 1 }
    const primo = ammorbidisci(fermo, avanti, 1 / 60)
    expect(primo.avanti).toBeGreaterThan(0)
    expect(primo.avanti).toBeLessThan(0.5)
    // In mezzo secondo ci si arriva per davvero, non «quasi».
    let c = { ...fermo }
    for (let i = 0; i < 30; i++) c = ammorbidisci(c, avanti, 1 / 60)
    expect(c.avanti).toBe(1)
    // Lasciato il tasto si rallenta, e poi si è fermi: il ciclo può spegnersi.
    const frenata = ammorbidisci(c, fermo, 1 / 60)
    expect(frenata.avanti).toBeLessThan(1)
    expect(frenata.avanti).toBeGreaterThan(0.5)
    for (let i = 0; i < 30; i++) c = ammorbidisci(c, fermo, 1 / 60)
    expect(c).toMatchObject({ avanti: 0, lato: 0, gira: 0 })
    // La corsa è quella dei tasti di adesso.
    expect(ammorbidisci(fermo, { ...avanti, corsa: true }, 1 / 60).corsa).toBe(true)
  })

  it('lo sguardo non si rovescia: in alto e in basso c’è un limite', () => {
    const p = posaIniziale(pianta)
    expect(guarda(p, 0.5, 5)).toMatchObject({ direzione: 0.5, inclinazione: INCLINAZIONE_MAX })
    expect(guarda(p, 0, -5).inclinazione).toBe(-INCLINAZIONE_MAX)
  })

  it('«Vai al reparto» porta in corsia davanti al modulo, guardandolo', () => {
    for (const m of pianta.moduli) {
      const p = davantiA(m)
      expect(p.z).toBe(m.z)
      // Davanti alla faccia, non dietro; e in un punto dove si può stare.
      expect(Math.sign(p.x - m.x)).toBe(m.verso)
      // Chi guarda una faccia rivolta a destra guarda a sinistra, e viceversa:
      // un passo avanti avvicina allo scaffale.
      const avanti = muovi(p, { ...fermo, avanti: 1 }, 0.1, pianta)
      expect(Math.abs(avanti.x - m.x), `davanti a ${m.chiave} un passo avanti avvicina`).toBeLessThan(Math.abs(p.x - m.x))
      expect(avanti.z).toBeCloseTo(p.z)
    }
  })

  it('la sala si mette davanti agli occhi: prima spostata, poi girata', () => {
    expect(trasformazioneSala({ x: 10, z: -20, direzione: 0.5, inclinazione: 0.1 }, 700)).toBe(
      `translateZ(700px) rotateX(0.1rad) rotateY(0.5rad) translate3d(-10px, ${MISURE.occhi}px, 20px)`,
    )
  })
})
