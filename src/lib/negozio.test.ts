import { describe, it, expect } from 'vitest'
import { componiVideoteca } from './elencoVideoteca'
import type { VideoFile } from './fileVideo'
import type { InfoTitoli } from './useInfoTitoli'
import type { VoceStreaming } from './streaming'
import {
  LARGHEZZA_MODULO,
  MISURE,
  PER_MODULO,
  custodieDaVideoteca,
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
    categoria: null,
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
    titoli: new Map(),
    saghe: new Map([['movie-348', saga], ['movie-679', saga]]),
  }
  const custodie = custodieDaVideoteca(componiVideoteca(mostrati, archivio, info, []), archivio)
  const di = (titolo: string) => custodie.find((c) => c.titolo === titolo) as Custodia

  it('i film di una saga hanno ognuno la sua custodia, non una cartella', () => {
    expect(custodie.map((c) => c.titolo).sort()).toEqual(['Alien', 'Aliens', 'Paprika.2006', 'Shōgun'])
    expect(di('Alien')).toMatchObject({ tipo: 'film', anno: '1979', generi: [27, 28], poster: '/a1.jpg', categoria: 'FILM' })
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
    custodia('Shōgun', { anno: '2024', tipo: 'serie', generi: [28] }),
    custodia('Paprika', { anno: '2006', categoria: 'ANIME' }),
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

  it('per tipo: le schede della videoteca, e le serie insieme', () => {
    expect(nomi('tipo')).toEqual(['ANIME: Paprika', 'Film: 2001: Odissea nello spazio, Alien, Aliens, Èra glaciale, Senza niente, Zombi', 'Serie: Shōgun'])
  })

  it('i decenni si dicono come si dicono', () => {
    expect(decennio('1994')).toBe("Anni '90")
    expect(decennio('2010-07-16')).toBe('Anni 2010')
    expect(decennio(null)).toBeNull()
    expect(decennio('')).toBeNull()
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

  it('riempie il lato verso l’ingresso, poi quello dietro, poi la gondola dopo', () => {
    const reparti = Array.from({ length: 2 * MISURE.moduliPerLato + 1 }, (_, i) => ({ nome: `R${i}`, custodie: tanti(1, `R${i}`) }))
    const pianta = disponiNegozio(reparti)
    expect(pianta.gondole).toHaveLength(2)
    const [davanti, dietro, dopo] = [pianta.moduli[0], pianta.moduli[MISURE.moduliPerLato], pianta.moduli[2 * MISURE.moduliPerLato]]
    expect(davanti.verso).toBe(1)
    expect(dietro.verso).toBe(-1)
    // I due lati della stessa gondola stanno schiena a schiena.
    expect(davanti.z - dietro.z).toBe(MISURE.profondita)
    // La gondola dopo è più in fondo, oltre il corridoio.
    expect(dopo.verso).toBe(1)
    expect(davanti.z - dopo.z).toBe(MISURE.profondita + MISURE.corridoio)
    // Chi sta dietro legge da sinistra a destra come chi sta davanti: il
    // primo modulo del lato dietro è all'estremo opposto.
    expect(dietro.x).toBe(-davanti.x)
  })

  it('i moduli stanno sulle facce delle gondole, e le gondole dentro la stanza', () => {
    const pianta = disponiNegozio(Array.from({ length: 11 }, (_, i) => ({ nome: `R${i}`, custodie: tanti(30, `R${i}`) })))
    for (const m of pianta.moduli) {
      const g = pianta.gondole.find((g) => m.z === (m.verso === 1 ? g.z1 : g.z0))
      expect(g, `modulo ${m.chiave}`).toBeDefined()
      expect(m.x - LARGHEZZA_MODULO / 2).toBeGreaterThanOrEqual(g!.x0)
      expect(m.x + LARGHEZZA_MODULO / 2).toBeLessThanOrEqual(g!.x1)
    }
    for (const g of pianta.gondole) {
      expect(g.x0).toBeGreaterThan(pianta.stanza.x0)
      expect(g.x1).toBeLessThan(pianta.stanza.x1)
      expect(g.z0).toBeGreaterThan(pianta.stanza.z0)
      expect(g.z1).toBeLessThan(pianta.stanza.z1)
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

  it('non si attraversano gli scaffali: andando dritti ci si ferma davanti alla prima gondola', () => {
    const dopo = cammina(posaIniziale(pianta), { avanti: 1 }, 20)
    expect(dopo.z).toBeGreaterThan(pianta.gondole[0].z1)
  })

  it('contro uno scaffale di sbieco si scivola lungo il fianco', () => {
    // Davanti alla gondola, camminando in diagonale: z si ferma, x continua.
    const fermoDavanti = cammina(posaIniziale(pianta), { avanti: 1 }, 20)
    const diSbieco = cammina({ ...fermoDavanti, direzione: Math.PI / 4 }, { avanti: 1 }, 1)
    expect(diSbieco.z).toBeCloseTo(fermoDavanti.z, 0)
    expect(diSbieco.x).toBeGreaterThan(fermoDavanti.x + 100)
  })

  it('non si esce dalla stanza', () => {
    const indietro = cammina(posaIniziale(pianta), { avanti: -1 }, 30)
    expect(indietro.z).toBeLessThan(pianta.stanza.z1)
    const aDestra = cammina(posaIniziale(pianta), { lato: 1 }, 60)
    expect(aDestra.x).toBeLessThan(pianta.stanza.x1)
  })

  it('una scheda rimasta in sottofondo non fa un salto al ritorno', () => {
    const p = posaIniziale(pianta)
    // Dieci secondi «passati» in un fotogramma contano come un decimo.
    expect(muovi(p, { ...fermo, avanti: 1 }, 10, pianta).z).toBeCloseTo(muovi(p, { ...fermo, avanti: 1 }, 0.1, pianta).z)
  })

  it('lo sguardo non si rovescia: in alto e in basso c’è un limite', () => {
    const p = posaIniziale(pianta)
    expect(guarda(p, 0.5, 5)).toMatchObject({ direzione: 0.5, inclinazione: INCLINAZIONE_MAX })
    expect(guarda(p, 0, -5).inclinazione).toBe(-INCLINAZIONE_MAX)
  })

  it('«Vai al reparto» porta in corridoio davanti al modulo, guardandolo', () => {
    for (const m of pianta.moduli) {
      const p = davantiA(m)
      expect(p.x).toBe(m.x)
      // Davanti alla faccia, non dietro; e in un punto dove si può stare.
      expect(Math.sign(p.z - m.z)).toBe(m.verso)
      expect(p.direzione).toBe(m.verso === 1 ? 0 : Math.PI)
      expect(muovi(p, { ...fermo, lato: 1 }, 0.1, pianta).x, `davanti a ${m.chiave} ci si muove`).not.toBe(p.x)
    }
  })

  it('la sala si mette davanti agli occhi: prima spostata, poi girata', () => {
    expect(trasformazioneSala({ x: 10, z: -20, direzione: 0.5, inclinazione: 0.1 }, 700)).toBe(
      `translateZ(700px) rotateX(0.1rad) rotateY(0.5rad) translate3d(-10px, ${MISURE.occhi}px, 20px)`,
    )
  })
})
