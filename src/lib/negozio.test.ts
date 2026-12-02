import { describe, it, expect } from 'vitest'
import {
  LARGHEZZA_MODULO,
  MISURE,
  SCAFFALI_PERSONE,
  ammorbidisci,
  arredaSala,
  ESPOSITORE,
  davantiA,
  decennio,
  disponiNegozio,
  guarda,
  guideDi,
  GUIDE_DA,
  intervallo,
  lettereDi,
  moduloDi,
  muovi,
  posaIniziale,
  riempiModuli,
  scaffaliPer,
  sezioniPer,
  trasformazioneSala,
  INCLINAZIONE_MAX,
  type Scaffale,
  type Sezione,
} from './negozio'
import { custodia } from './negozioProva'

// Il negozio senza il browser: come si dividono corsie e scaffali, dove
// stanno le gondole e come ci si cammina in mezzo senza attraversarle. Le
// custodie stanno in negozioCustodie.test.ts; che la sala si disegni lo prova
// e2e/negozio.spec.ts.

const GENERI = new Map([
  [27, 'Horror'],
  [28, 'Azione'],
  [35, 'Commedia'],
])

const tanti = (n: number, prefisso: string) => Array.from({ length: n }, (_, i) => custodia(`${prefisso} ${i}`))
const scaffale = (nome: string, n: number): Scaffale => ({ nome, custodie: tanti(n, nome) })
const sezione = (nome: string, ...scaffali: Scaffale[]): Sezione => ({ nome, scaffali })

describe('scaffaliPer', () => {
  const custodie = [
    custodia('Zombi', { anno: '1978', generi: [27] }),
    custodia('Alien', { anno: '1979', generi: [27, 28] }),
    custodia('Aliens', { anno: '1986', generi: [28] }),
    custodia('Èra glaciale', { anno: '2002', generi: [35] }),
    custodia('2001: Odissea nello spazio', { anno: '1968', generi: [999], chiavi: ['movie-62'] }),
    // Mai trovato su TMDB: niente chiavi.
    custodia('Senza niente'),
    custodia('Shōgun', { anno: '2024', tipo: 'serie', generi: [28] }),
    // Trovato, ma TMDB non gli dà generi.
    custodia('Paprika', { anno: '2006', chiavi: ['movie-4977'] }),
  ]
  const nomi = (reparto: Parameters<typeof scaffaliPer>[1]) => scaffaliPer(custodie, reparto, GENERI).map((s) => `${s.nome}: ${s.custodie.map((c) => c.titolo).join(', ')}`)

  it('per genere: una copia sola, sotto il genere principale; chi non ne ha in fondo', () => {
    expect(nomi('genere')).toEqual([
      'Azione: Aliens, Shōgun',
      'Commedia: Èra glaciale',
      // Alien è anche d'azione, ma sta una volta sola: sotto il primo genere.
      'Horror: Alien, Zombi',
      // Un genere che non ha nome (id sconosciuto) vale come nessun genere.
      'Senza genere: 2001: Odissea nello spazio, Paprika',
      // Chi non è stato riconosciuto è un'altra cosa: si sistema scegliendo il titolo.
      'Da riconoscere: Senza niente',
    ])
  })

  it('per genere: un genere che hanno quasi tutti (l’animazione fra i cartoni) non fa da scaffale', () => {
    const cartoni = [
      custodia('Shrek', { generi: [16, 35] }),
      custodia('Coco', { generi: [16, 35] }),
      custodia('Coraline', { generi: [16, 27] }),
      custodia('Fantasia', { generi: [16] }),
      custodia('Toy Story', { generi: [16, 35] }),
    ]
    const nomiGeneri = new Map([...GENERI, [16, 'Animazione']])
    const scaffali = scaffaliPer(cartoni, 'genere', nomiGeneri).map((s) => `${s.nome}: ${s.custodie.map((c) => c.titolo).join(', ')}`)
    // Chi ha solo l'animazione resta lì: non lo si inventa d'altro genere.
    expect(scaffali).toEqual(['Animazione: Fantasia', 'Commedia: Coco, Shrek, Toy Story', 'Horror: Coraline'])
    // Con pochi titoli non si conclude niente: il primo genere, come sempre.
    expect(scaffaliPer(cartoni.slice(0, 2), 'genere', nomiGeneri).map((s) => s.nome)).toEqual(['Animazione'])
  })

  it('per genere: fra i film un titolo animato sta in Animazione, anche se per TMDB il primo genere è un altro', () => {
    // Flow, Fantastic Mr. Fox e L'isola dei cani: per TMDB prima Avventura,
    // e finivano accanto a Interstellar. Chi li cerca, li cerca fra i film
    // d'animazione.
    const film = [
      custodia('Flow', { generi: [12, 16, 14] }),
      custodia('Fantastic Mr. Fox', { generi: [12, 16, 35] }),
      custodia('Interstellar', { generi: [12, 878] }),
      custodia('Lawrence d’Arabia', { generi: [12, 18] }),
      custodia('Alien', { generi: [27, 878] }),
      custodia('Shrek', { generi: [16, 35] }),
    ]
    const nomiGeneri = new Map([...GENERI, [12, 'Avventura'], [16, 'Animazione'], [14, 'Fantasy'], [18, 'Dramma'], [878, 'Fantascienza']])
    const scaffali = scaffaliPer(film, 'genere', nomiGeneri).map((s) => `${s.nome}: ${s.custodie.map((c) => c.titolo).join(', ')}`)
    expect(scaffali).toEqual([
      'Animazione: Fantastic Mr. Fox, Flow, Shrek',
      'Avventura: Interstellar, Lawrence d’Arabia',
      'Horror: Alien',
    ])
  })

  it('per sottogenere: «Horror: Slasher» dentro il genere principale; chi non ne ha resta nel genere', () => {
    const horror = [
      custodia('Halloween', { generi: [27], chiavi: ['movie-948'], parole: ['slasher'] }),
      custodia('Scream', { generi: [27, 9648], chiavi: ['movie-4232'], parole: ['slasher', 'whodunit'] }),
      custodia('Zombi', { generi: [27], chiavi: ['movie-923'], parole: ['zombie'] }),
      // Scelto a mano: vince sulle parole chiave.
      custodia('Profondo rosso', { generi: [27], chiavi: ['movie-20126'], parole: ['slasher'], sottogenere: 'Giallo all’italiana' }),
      custodia('Alien', { generi: [27], chiavi: ['movie-348'], parole: ['spaceship'] }),
      custodia('Mai trovato'),
    ]
    const scaffali = scaffaliPer(horror, 'sottogenere', GENERI)
    expect(scaffali.map((s) => `${s.nome}: ${s.custodie.map((c) => c.titolo).join(', ')}`)).toEqual([
      'Horror: Alien',
      'Horror: Giallo all’italiana: Profondo rosso',
      'Horror: Slasher: Halloween, Scream',
      'Horror: Zombie: Zombi',
      'Da riconoscere: Mai trovato',
    ])
    // In ordine di titolo, come per genere: le guide delle lettere valgono anche qui.
    expect(scaffali.every((s) => s.perLettera)).toBe(true)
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

  it('nello stesso scaffale i film (e i cofanetti) vengono prima delle serie, ognuno nel suo ordine', () => {
    const misti = [
      custodia('Zeta', { generi: [27] }),
      custodia('Alfa (serie)', { generi: [27], tipo: 'serie', anno: '1990' }),
      custodia('Beta', { generi: [27], anno: '2001', tipo: 'cofanetto' }),
      custodia('Omega (serie)', { generi: [27], tipo: 'serie', anno: '1985' }),
    ]
    expect(scaffaliPer(misti, 'genere', GENERI)[0].custodie.map((c) => c.titolo)).toEqual(['Beta', 'Zeta', 'Alfa (serie)', 'Omega (serie)'])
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
      // Andrew Davis, James Cameron, poi chi non ha regista, e la serie in fondo.
      'Altri registi: Il fuggitivo, Aliens, Sconosciuto, Shōgun',
    ])
  })

  it('per attore un titolo sta sotto ognuno dei suoi attori che ha uno scaffale, e gli scaffali sono in ordine alfabetico', () => {
    expect(nomi('attore')).toEqual([
      'Harrison Ford: Blade Runner, Il fuggitivo',
      'Sigourney Weaver: Alien, Aliens',
      'Altri attori: Sconosciuto, Shōgun',
    ])
  })

  it('oltre il tetto restano i più presenti, ma sugli scaffali vanno in ordine alfabetico', () => {
    const nome = (i: number) => `Regista ${String(i).padStart(2, '0')}`
    const coppie = Array.from({ length: SCAFFALI_PERSONE + 3 }, (_, i) => [custodia(`A${i}`, { registi: [nome(i)] }), custodia(`B${i}`, { registi: [nome(i)] })]).flat()
    // L'ultimo ha tre titoli: è il più presente, e resta anche se è l'ultimo per nome.
    const conTre = [...coppie, custodia('C', { registi: [nome(SCAFFALI_PERSONE + 2)] })]
    const scaffali = scaffaliPer(conTre, 'regista', GENERI).map((s) => s.nome)
    expect(scaffali).toHaveLength(SCAFFALI_PERSONE + 1)
    expect(scaffali).toContain(nome(SCAFFALI_PERSONE + 2))
    expect(scaffali.slice(0, -1)).toEqual([...scaffali.slice(0, -1)].sort((a, b) => a.localeCompare(b, 'it')))
    expect(scaffali[scaffali.length - 1]).toBe('Altri registi')
    // Nessun titolo perso: chi resta fuori dal tetto è fra gli altri.
    expect(scaffaliPer(conTre, 'regista', GENERI).flatMap((s) => s.custodie)).toHaveLength(conTre.length)
  })

  it('finché il catalogo non ha risposto, tutto sta fra gli «Altri» invece di sparire', () => {
    expect(nomi('regista', [custodia('Uno'), custodia('Due')])).toEqual(['Altri registi: Due, Uno'])
  })
})

describe('sezioniPer', () => {
  it('una corsia per scheda, nell’ordine della videoteca, e dentro gli scaffali del reparto', () => {
    const custodie = [
      custodia('Shōgun', { scheda: 'Serie TV', generi: [28] }),
      custodia('Alien', { generi: [27] }),
      custodia('Paprika', { scheda: 'Anime', generi: [35] }),
      custodia('Akira', { scheda: 'Anime', generi: [28] }),
      custodia('Aliens', { generi: [28] }),
    ]
    const sezioni = sezioniPer(custodie, 'genere', GENERI, ['Film', 'Serie TV', 'Anime'])
    expect(sezioni.map((s) => `${s.nome}: ${s.scaffali.map((c) => c.nome).join(', ')}`)).toEqual(['Film: Azione, Horror', 'Serie TV: Azione', 'Anime: Azione, Commedia'])
  })

  it('un cartello dice in breve cosa c’è: il primo e l’ultimo', () => {
    expect(intervallo(['A', 'B', 'C', 'H'])).toBe('da A a H')
    // Ciò che non si sa classificare non fa da capo: «da Animazione a Senza genere» non dice niente.
    expect(intervallo(['Animazione', 'Commedia', 'Horror', 'Senza genere', 'Da riconoscere'])).toBe('da Animazione a Horror')
    expect(intervallo(['Senza genere', 'Da riconoscere'])).toBe('Senza genere · Da riconoscere')
    // Per sottogenere il cartello dice i generi, una volta sola.
    expect(intervallo(['Azione: Arti marziali', 'Azione', 'Horror: Slasher', 'Western: Spaghetti western'])).toBe('da Azione a Western')
    expect(intervallo(['Horror', 'Horror: Slasher', 'Horror: Zombie'])).toBe('Horror')
    expect(intervallo(['Azione', 'Horror'])).toBe('Azione · Horror')
    expect(intervallo(['Horror'])).toBe('Horror')
  })
})

describe('riempiModuli', () => {
  const forma = (moduli: ReturnType<typeof riempiModuli>) => moduli.map((m) => m.map((b) => `${b.reparto}${b.primo ? '' : '…'}×${b.righe.length}`).join(' + '))

  it('gli scaffali piccoli dividono un modulo, ognuno sui suoi ripiani', () => {
    expect(forma(riempiModuli([scaffale('Scott', 2), scaffale('Cameron', 7), scaffale('Fincher', 3)]))).toEqual(['Scott×1 + Cameron×2 + Fincher×1'])
  })

  it('uno scaffale che non ci sta in quello che resta comincia sul modulo dopo, invece di spezzarsi', () => {
    // Azione: 3 ripiani; Horror: 2. Nel primo modulo ne resta uno: Horror va nel secondo.
    expect(forma(riempiModuli([scaffale('Azione', 18), scaffale('Horror', 12)]))).toEqual(['Azione×3', 'Horror×2'])
  })

  // Dal NAS: «Dramma #-D» da solo sull'ultimo ripiano di un modulo, e il resto altrove.
  it('uno scaffale più lungo di un modulo comincia su un modulo nuovo e continua nel successivo, dove il nome si ripete', () => {
    expect(forma(riempiModuli([scaffale('Commedia', 6), scaffale('Dramma', 40)]))).toEqual(['Commedia×1', 'Dramma×4', 'Dramma…×3'])
  })

  // Dal NAS: il Dramma cominciava in fondo a un lato e continuava dall'altra
  // parte della corsia, e non si trovava.
  it('con i lati, un reparto che ci sta in un lato non si spezza: lo spazio in fondo lo prendono i piccoli che vengono dopo', () => {
    // Lati da due moduli. Azione ne prende uno; Dramma due: non sta nel resto
    // del primo lato, e lì va Horror, piccolo, che viene dopo.
    const moduli = riempiModuli([scaffale('Azione', 24), scaffale('Dramma', 48), scaffale('Horror', 12), scaffale('Western', 6)], 2)
    expect(forma(moduli)).toEqual(['Azione×4', 'Horror×2 + Western×1', 'Dramma×4', 'Dramma…×4'])
    // Senza niente che ci stia, il resto del lato resta vuoto.
    expect(forma(riempiModuli([scaffale('Azione', 24), scaffale('Dramma', 48)], 2))).toEqual(['Azione×4', '', 'Dramma×4', 'Dramma…×4'])
  })

  it('un reparto più lungo di un lato comincia all’inizio di un lato', () => {
    const moduli = riempiModuli([scaffale('Azione', 6), scaffale('Dramma', 72)], 2)
    expect(forma(moduli)).toEqual(['Azione×1', '', 'Dramma×4', 'Dramma…×4', 'Dramma…×4'])
  })

  it('un genere su più moduli dice su ognuno le sue lettere; su uno solo non serve', () => {
    const titoli = ['Alien', 'Babadook', 'Carrie', 'Dracula', 'Evil Dead', 'Frankenstein', 'Get Out', 'Halloween', 'It', 'Jaws', 'Krampus', 'Lamb', 'Midsommar', 'Nope', 'Oculus', 'Pearl', 'Rec', 'Saw', 'Shining', 'Them', 'Us', 'Vivarium', 'Wolfen', 'X', 'Zombi', 'Zodiac']
    const horror: Scaffale = { nome: 'Horror', custodie: titoli.map((t) => custodia(t)), perLettera: true }
    const moduli = riempiModuli([horror])
    expect(moduli.map((m) => m.map((b) => b.lettere))).toEqual([['A–X'], ['Z']])
    expect(riempiModuli([{ ...horror, custodie: horror.custodie.slice(0, 8) }])[0][0].lettere).toBeUndefined()
    // Per anno o per regista l'ordine non è alfabetico: niente lettere.
    expect(riempiModuli([{ ...horror, perLettera: false }]).flat().every((b) => !b.lettere && !b.guide)).toBe(true)
  })

  it('le lettere e le guide: dove comincia ogni lettera, e le serie a parte perché ricominciano', () => {
    const film = ['Alien', 'Aliens', 'Blade', 'Brazil', 'Cube'].map((t) => custodia(t))
    const serie = ['Atlanta', 'Dark'].map((t) => custodia(t, { tipo: 'serie' }))
    expect(lettereDi(film)).toBe('A–C')
    expect(lettereDi(film.slice(0, 2))).toBe('A')
    expect(lettereDi([...film, ...serie])).toBe('A–C, serie A–D')
    expect(guideDi([...film, ...serie])).toEqual({ Alien: 'A', Blade: 'B', Cube: 'C', Atlanta: 'A', Dark: 'D' })
    // Le guide su ogni scaffale in ordine di titolo, lungo o corto (dal NAS: il
    // Dramma era l'unico con le lettere); non su quello di un titolo solo.
    const molti: Scaffale = { nome: 'Horror', custodie: Array.from({ length: 5 }, (_, i) => film.map((c) => ({ ...c, id: `${c.id}${i}` }))).flat(), perLettera: true }
    expect(riempiModuli([molti])[0][0].guide).toMatchObject({ Alien0: 'A' })
    expect(riempiModuli([{ ...molti, custodie: film }])[0][0].guide).toEqual({ Alien: 'A', Blade: 'B', Cube: 'C' })
    expect(film.length).toBeGreaterThanOrEqual(GUIDE_DA)
    expect(riempiModuli([{ ...molti, custodie: film.slice(0, 1) }])[0][0].guide).toBeUndefined()
  })

  it('nessuna custodia persa né doppia, e mai più ripiani di quelli del modulo', () => {
    const scaffali = [scaffale('A', 1), scaffale('B', 25), scaffale('C', 13), scaffale('D', 6), scaffale('E', 49)]
    const moduli = riempiModuli(scaffali)
    const tutte = moduli.flatMap((m) => m.flatMap((b) => b.righe.flat()))
    expect(tutte).toHaveLength(scaffali.reduce((n, s) => n + s.custodie.length, 0))
    expect(new Set(tutte.map((c) => c.id)).size).toBe(tutte.length)
    for (const m of moduli) expect(m.reduce((n, b) => n + b.righe.length, 0)).toBeLessThanOrEqual(MISURE.ripiani)
  })
})

describe('disponiNegozio', () => {
  // Un modulo per scaffale: ogni scaffale riempie i suoi quattro ripiani.
  const pieni = (prefisso: string, n: number) => Array.from({ length: n }, (_, i) => scaffale(`${prefisso}${i}`, 24))

  it('le gondole corrono dall’ingresso verso il fondo; con una corsia sola sono due, ai suoi lati', () => {
    const pianta = disponiNegozio([sezione('Film', scaffale('Horror', 2))])
    expect(pianta.gondole).toHaveLength(2)
    expect(pianta.corsie).toHaveLength(1)
    for (const g of pianta.gondole) expect(g.z1 - g.z0).toBeGreaterThan(g.x1 - g.x0)
    expect(pianta.gondole[1].x0 - pianta.gondole[0].x1).toBe(MISURE.corridoio)
  })

  it('ogni sezione ha le sue corsie, col cartello che dice cosa c’è', () => {
    const pianta = disponiNegozio([sezione('Film', scaffale('Azione', 30), scaffale('Horror', 3)), sezione('Serie TV', scaffale('Dramma', 4))])
    expect(pianta.corsie.map((c) => [c.sezione, c.reparti])).toEqual([
      ['Film', ['Azione', 'Horror']],
      ['Serie TV', ['Dramma']],
    ])
    // Una corsia fra ogni due gondole.
    expect(pianta.gondole).toHaveLength(3)
    // Nessun modulo di una sezione nella corsia di un'altra.
    for (const m of pianta.moduli) {
      const corsia = pianta.corsie.reduce((vicina, c) => (Math.abs(c.x - m.x) < Math.abs(vicina.x - m.x) ? c : vicina))
      expect(corsia.sezione, `modulo ${m.chiave}`).toBe(m.sezione)
    }
  })

  it('in una corsia si legge come si cammina: a sinistra verso il fondo, poi a destra tornando', () => {
    const pianta = disponiNegozio([sezione('Film', ...pieni('R', 8))])
    const [corsia] = pianta.corsie
    const reparto = (m: (typeof pianta.moduli)[number]) => m.blocchi[0].reparto
    const sinistra = pianta.moduli.filter((m) => m.x < corsia.x)
    const destra = pianta.moduli.filter((m) => m.x > corsia.x)
    // A sinistra guardano a destra, verso la corsia; dall'ingresso al fondo.
    expect(sinistra.every((m) => m.verso === 1)).toBe(true)
    expect([...sinistra].sort((a, b) => b.z - a.z).map(reparto)).toEqual(['R0', 'R1', 'R2', 'R3'])
    // A destra dal fondo all'ingresso: chi li guarda ha il fondo a sinistra.
    expect(destra.every((m) => m.verso === -1)).toBe(true)
    expect([...destra].sort((a, b) => a.z - b.z).map(reparto)).toEqual(['R4', 'R5', 'R6', 'R7'])
  })

  it('con pochi titoli le gondole sono corte; piene, hanno al massimo quattro moduli per lato', () => {
    const corta = disponiNegozio([sezione('Film', ...pieni('R', 4))])
    expect(corta.gondole[0].z1 - corta.gondole[0].z0).toBe(2 * LARGHEZZA_MODULO + MISURE.stacco)
    const lunga = disponiNegozio([sezione('Film', ...pieni('R', 9))])
    expect(lunga.gondole[0].z1 - lunga.gondole[0].z0).toBe(4 * LARGHEZZA_MODULO + 3 * MISURE.stacco)
    // Nove moduli: una corsia piena e una seconda per il nono.
    expect(lunga.corsie).toHaveLength(2)
  })

  it('i moduli stanno sulle facce delle gondole, e le gondole dentro la stanza', () => {
    const pianta = disponiNegozio([sezione('Film', ...pieni('F', 11)), sezione('Anime', scaffale('Azione', 3))])
    for (const m of pianta.moduli) {
      const g = pianta.gondole.find((g) => m.x === (m.verso === 1 ? g.x1 : g.x0))
      expect(g, `modulo ${m.chiave}`).toBeDefined()
      expect(m.z - LARGHEZZA_MODULO / 2).toBeGreaterThanOrEqual(g!.z0)
      expect(m.z + LARGHEZZA_MODULO / 2).toBeLessThanOrEqual(g!.z1)
    }
    expect(new Set(pianta.moduli.map((m) => `${m.x}/${m.z}/${m.verso}`)).size).toBe(pianta.moduli.length)
    for (const g of pianta.gondole) {
      expect(g.x0).toBeGreaterThan(pianta.stanza.x0)
      expect(g.x1).toBeLessThan(pianta.stanza.x1)
      expect(g.z0).toBeGreaterThan(pianta.stanza.z0)
      expect(g.z1).toBeLessThan(pianta.stanza.z1)
    }
  })

  it('si entra davanti alla prima corsia, guardandola per il lungo', () => {
    const pianta = disponiNegozio([sezione('Film', ...pieni('F', 9)), sezione('Serie TV', scaffale('Dramma', 4))])
    const p = posaIniziale(pianta)
    expect(p.x).toBe(pianta.corsie[0].x)
    expect(p.direzione).toBe(0)
    expect(pianta.gondole.some((g) => p.x > g.x0 - 100 && p.x < g.x1 + 100)).toBe(false)
  })

  it('«Vai al reparto» trova il modulo dove il reparto comincia, nella sua sezione', () => {
    const pianta = disponiNegozio([sezione('Film', scaffale('Horror', 30)), sezione('Serie TV', scaffale('Horror', 2))])
    expect(moduloDi(pianta, 'Film', 'Horror')?.sezione).toBe('Film')
    expect(moduloDi(pianta, 'Serie TV', 'Horror')?.sezione).toBe('Serie TV')
    expect(moduloDi(pianta, 'Anime', 'Horror')).toBeUndefined()
  })

  it('un negozio senza titoli ha comunque una stanza in cui stare', () => {
    const pianta = disponiNegozio([])
    expect(pianta.moduli).toEqual([])
    const p = posaIniziale(pianta)
    expect(p.z).toBeLessThan(pianta.stanza.z1)
    expect(p.z).toBeGreaterThan(pianta.stanza.z0)
  })
})

describe('arredaSala', () => {
  const pianta = disponiNegozio([sezione('Film', ...Array.from({ length: 8 }, (_, i) => scaffale(`R${i}`, 24))), sezione('Serie TV', scaffale('Dramma', 4))])
  const fermo = { avanti: 0, lato: 0, gira: 0 }

  it('l’espositore sta all’ingresso, davanti alla testa della seconda gondola, e non si attraversa', () => {
    const arredata = arredaSala(pianta, { consigliati: 5, quadri: 0 })
    const g = arredata.gondole[1]
    expect(arredata.espositore).toEqual({ x: (g.x0 + g.x1) / 2, z: g.z1 + ESPOSITORE.daTesta })
    // Camminando dall'ingresso dritti verso l'espositore ci si ferma davanti.
    const davanti = { x: arredata.espositore!.x, z: arredata.stanza.z1 - 100, direzione: 0, inclinazione: 0 }
    let p = davanti
    for (let i = 0; i < 100; i++) p = muovi(p, { ...fermo, avanti: 1 }, 0.1, arredata)
    expect(p.z).toBeGreaterThan(arredata.espositore!.z)
  })

  it('gli ultimi arrivi stanno dall’altra parte della prima corsia, davanti alla prima gondola', () => {
    const arredata = arredaSala(pianta, { consigliati: 5, novita: 3, quadri: 0 })
    const g = arredata.gondole[0]
    expect(arredata.novita).toEqual({ x: (g.x0 + g.x1) / 2, z: g.z1 + ESPOSITORE.daTesta })
    expect(arredata.novita!.x).toBeLessThan(arredata.corsie[0].x)
    expect(arredata.espositore!.x).toBeGreaterThan(arredata.corsie[0].x)
    expect(arredaSala(pianta, { consigliati: 5, novita: 0, quadri: 0 }).novita).toBeNull()
  })

  it('«Continua a guardare» è il primo espositore che si incontra: prende il posto dei consigliati, che passano a sinistra', () => {
    const arredata = arredaSala(pianta, { consigliati: 5, novita: 3, inCorso: 2, quadri: 0 })
    const testa = (i: number) => ({ x: (arredata.gondole[i].x0 + arredata.gondole[i].x1) / 2, z: arredata.gondole[i].z1 + ESPOSITORE.daTesta })
    expect(arredata.continua).toEqual(testa(1))
    expect(arredata.espositore).toEqual(testa(0))
    // Le novità vanno alla gondola dopo, e non si attraversano neanche loro.
    expect(arredata.novita).toEqual(testa(2))
    expect(arredata.arredi).toHaveLength(3)
    // Senza niente in corso tutto resta com'era.
    expect(arredaSala(pianta, { consigliati: 5, novita: 3, inCorso: 0, quadri: 0 })).toMatchObject({ continua: null, espositore: testa(1), novita: testa(0) })
  })

  it('con due gondole sole gli espositori sono due: le novità restano fuori', () => {
    const piccola = arredaSala(disponiNegozio([sezione('Film', scaffale('Horror', 4))]), { consigliati: 5, novita: 3, inCorso: 2, quadri: 0 })
    expect(piccola.gondole).toHaveLength(2)
    expect(piccola.continua).not.toBeNull()
    expect(piccola.espositore).not.toBeNull()
    expect(piccola.novita).toBeNull()
  })

  it('la pianta del negozio sta sulla parete di sinistra, appena entrati, al posto del primo quadro', () => {
    const senza = arredaSala(pianta, { consigliati: 0, quadri: 6 })
    const con = arredaSala(pianta, { consigliati: 0, quadri: 6, tabellone: true })
    expect(con.tabellone).toMatchObject({ x: pianta.stanza.x0 })
    expect(con.tabellone!.z).toBeGreaterThan(pianta.gondole[0].z1)
    expect(con.tabellone!.z + con.tabellone!.larghezza / 2).toBeLessThan(pianta.stanza.z1)
    // Il primo quadro a sinistra lascia il posto: gli altri restano.
    expect(con.quadri![0]).toEqual(senza.quadri![1])
    expect(senza.tabellone).toBeNull()
  })

  it('l’espositore non chiude la prima corsia: dall’ingresso ci si entra lo stesso', () => {
    const arredata = arredaSala(pianta, { consigliati: 5, novita: 5, quadri: 0 })
    let p = posaIniziale(arredata)
    for (let i = 0; i < 100; i++) p = muovi(p, { ...fermo, avanti: 1 }, 0.1, arredata)
    expect(p.z).toBeLessThan(arredata.gondole[0].z1 - 500)
  })

  it('senza consigliati niente espositore, e niente ostacolo', () => {
    const nuda = arredaSala(pianta, { consigliati: 0, quadri: 0 })
    expect(nuda.espositore).toBeNull()
    const vestita = arredaSala(pianta, { consigliati: 5, quadri: 0 })
    expect(vestita.arredi).toHaveLength(nuda.arredi!.length + 1)
  })

  it('nella sala niente oggetti sparsi: gli unici ostacoli sono gli espositori', () => {
    const arredata = arredaSala(pianta, { consigliati: 5, novita: 5, quadri: 4 })
    expect(arredata).not.toHaveProperty('decori')
    expect(arredata.arredi).toHaveLength(2)
  })

  it('i quadri: i primi grandi all’ingresso, alternati sinistra e destra, gli altri in alto lungo le corsie', () => {
    const arredata = arredaSala(pianta, { consigliati: 0, quadri: 6 })
    const quadri = arredata.quadri!
    expect(quadri).toHaveLength(6)
    expect(quadri.map((q) => q.verso)).toEqual([1, -1, 1, -1, 1, -1])
    expect(quadri.map((q) => q.x)).toEqual([pianta.stanza.x0, pianta.stanza.x1, pianta.stanza.x0, pianta.stanza.x1, pianta.stanza.x0, pianta.stanza.x1])
    expect(quadri.slice(0, 4).every((q) => q.grande && q.z > pianta.gondole[0].z1)).toBe(true)
    // Più in là, sopra le gondole: lì in basso la parete non si vede.
    expect(quadri.slice(4).every((q) => !q.grande && q.z < pianta.gondole[0].z1 && q.altezza > 450)).toBe(true)
    // Mai oltre il fondo della sala.
    for (const q of arredaSala(pianta, { consigliati: 0, quadri: 50 }).quadri!) expect(q.z).toBeGreaterThan(pianta.stanza.z0)
  })
})

describe('camminare nel negozio', () => {
  // Una corsia sola, piena: due gondole lunghe, ai lati.
  const pianta = disponiNegozio([sezione('Film', ...Array.from({ length: 8 }, (_, i) => scaffale(`R${i}`, 24)))])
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
    expect(cammina(p, { avanti: 1 }, 0.3).x).toBeGreaterThan(p.x)
    const diLato = cammina(posaIniziale(pianta), { lato: 1 }, 0.3)
    expect(diLato.x).toBeGreaterThan(posaIniziale(pianta).x)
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
      // Un passo avanti avvicina allo scaffale.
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
