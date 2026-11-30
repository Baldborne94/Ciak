import { describe, it, expect } from 'vitest'
import type { TitleFacts } from './types'
import {
  calcolaStatsTempo,
  confrontoAnni,
  dataIt,
  differenze,
  fraseGenere,
  giornoDelMeseIt,
  giorniDiFila,
  numeroIt,
  periodoIt,
  scoperte,
  ultimamente,
  type DatiTempo,
  type VoceDiario,
} from './statsTempo'

// Mezzogiorno: nessun fuso orario sposta «oggi» al giorno prima o dopo.
const OGGI = new Date(2026, 5, 15, 12) // 15 giugno 2026

const fatto = (over: Partial<TitleFacts>): TitleFacts => ({
  genres: [], directors: [], cast: [], runtime: null, year: null, episodes: null, ...over,
})
const voce = (chiave: string, giorno: string, voto: number | null = null): VoceDiario => ({
  chiave, giorno, voto, film: chiave.startsWith('movie-'),
})
const dati = (over: Partial<DatiTempo>): DatiTempo => ({ diario: [], episodi: [], visti: [], ...over })

describe('giorniDiFila', () => {
  it('senza visioni non c’è né record né fila aperta', () => {
    expect(giorniDiFila([], OGGI)).toEqual({ record: null, attuale: null })
  })

  it('un giorno solo è un record di un giorno, aperto se è oggi', () => {
    const f = giorniDiFila(['2026-06-15'], OGGI)
    expect(f.record).toEqual({ giorni: 1, dal: '2026-06-15', al: '2026-06-15' })
    expect(f.attuale).toEqual({ giorni: 1, dal: '2026-06-15', al: '2026-06-15' })
  })

  it('il record è la fila più lunga, anche se è finita da tempo', () => {
    const f = giorniDiFila(['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-04', '2026-06-14', '2026-06-15'], OGGI)
    expect(f.record).toEqual({ giorni: 4, dal: '2026-03-01', al: '2026-03-04' })
    expect(f.attuale?.giorni).toBe(2)
  })

  it('la fila resta aperta se l’ultima visione è di ieri, si chiude se è di ieri l’altro', () => {
    expect(giorniDiFila(['2026-06-13', '2026-06-14'], OGGI).attuale?.giorni).toBe(2)
    expect(giorniDiFila(['2026-06-12', '2026-06-13'], OGGI).attuale).toBeNull()
  })

  it('attraversa il capodanno e i mesi di lunghezza diversa', () => {
    const f = giorniDiFila(['2025-12-30', '2025-12-31', '2026-01-01', '2026-02-28', '2026-03-01'], OGGI)
    expect(f.record).toEqual({ giorni: 3, dal: '2025-12-30', al: '2026-01-01' })
  })

  it('a pari lunghezza vince la fila più recente', () => {
    const f = giorniDiFila(['2026-01-01', '2026-01-02', '2026-04-10', '2026-04-11'], OGGI)
    expect(f.record).toEqual({ giorni: 2, dal: '2026-04-10', al: '2026-04-11' })
  })

  it('più visioni nello stesso giorno contano un giorno; le date future e illeggibili si ignorano', () => {
    const f = giorniDiFila(['2026-06-15', '2026-06-15', '2026-06-16', '2026-06-17', 'boh', ''], OGGI)
    expect(f.record?.giorni).toBe(1)
  })
})

describe('confrontoAnni', () => {
  it('confronta fino allo stesso giorno dell’anno: ciò che viene dopo, l’anno prima, non conta', () => {
    const c = confrontoAnni(
      dati({
        diario: [
          voce('movie-1', '2026-01-10', 4), voce('movie-2', '2026-06-15', 3), voce('movie-3', '2026-06-16'),
          voce('movie-4', '2025-03-01', 4), voce('movie-5', '2025-06-16', 5), voce('movie-6', '2025-12-31', 5),
        ],
      }),
      new Map(),
      OGGI,
    )
    expect(c?.finoAl).toBe('06-15')
    expect(c?.quest).toMatchObject({ anno: 2026, visioni: 2 })
    expect(c?.prima).toMatchObject({ anno: 2025, visioni: 1, votoMedio: 4 })
  })

  it('senza niente l’anno prima non c’è confronto', () => {
    expect(confrontoAnni(dati({ diario: [voce('movie-1', '2026-02-01')] }), new Map(), OGGI)).toBeNull()
    expect(confrontoAnni(dati({}), new Map(), OGGI)).toBeNull()
  })

  it('il primo gennaio confronta col solo primo gennaio dell’anno prima', () => {
    const capodanno = new Date(2026, 0, 1, 12)
    const c = confrontoAnni(
      dati({ diario: [voce('movie-1', '2025-01-01'), voce('movie-2', '2025-01-02'), voce('movie-3', '2025-12-31')] }),
      new Map(),
      capodanno,
    )
    expect(c?.prima.visioni).toBe(1)
    expect(c?.quest.visioni).toBe(0)
  })

  it('le ore contano i film e gli episodi, solo se si sa la durata di quasi tutti', () => {
    const fatti = new Map([['movie-1', fatto({ runtime: 120 })], ['tv-9', fatto({ runtime: 60 })]])
    const c = confrontoAnni(
      dati({
        diario: [voce('movie-1', '2026-02-01'), voce('tv-9', '2026-02-02'), voce('movie-1', '2025-02-01'), voce('movie-7', '2025-02-02')],
        episodi: [{ chiave: 'tv-9', giorno: '2026-02-03' }, { chiave: 'tv-9', giorno: '2026-02-04' }],
      }),
      fatti,
      OGGI,
    )
    // Quest'anno: un film (2h) e due episodi (1h l'uno); la serie nel diario non si misura.
    expect(c?.quest.ore).toBe(4)
    expect(c?.quest.episodi).toBe(2)
    // L'anno prima un film su due non ha durata: le ore non si sanno.
    expect(c?.prima.ore).toBeNull()
  })
})

describe('differenze', () => {
  const periodo = (anno: number, over: object) => ({ anno, visioni: 0, episodi: 0, ore: 0, votoMedio: null, ...over })

  it('dice le differenze a parole, con la virgola dei decimali', () => {
    const d = differenze({
      finoAl: '06-15',
      quest: periodo(2026, { visioni: 30, ore: 50, votoMedio: 3.5 }),
      prima: periodo(2025, { visioni: 18, ore: 60, votoMedio: 3.8 }),
    })
    expect(d.map((x) => x.testo)).toEqual(['+12 visioni', '10 ore in meno', 'voto medio più basso di 0,3'])
    expect(d.map((x) => x.segno)).toEqual([1, -1, -1])
  })

  it('il singolare, il pari e gli episodi solo se ce ne sono', () => {
    const d = differenze({
      finoAl: '06-15',
      quest: periodo(2026, { visioni: 5, episodi: 4, votoMedio: 4.02 }),
      prima: periodo(2025, { visioni: 5, episodi: 3, votoMedio: 4 }),
    })
    expect(d.map((x) => x.testo)).toEqual(['stesse visioni', '+1 episodio', 'voto medio uguale'])
  })

  it('le ore che non si sanno non si confrontano', () => {
    const d = differenze({ finoAl: '06-15', quest: periodo(2026, { visioni: 2, ore: null }), prima: periodo(2025, { visioni: 1, ore: 3 }) })
    expect(d.map((x) => x.voce)).toEqual(['visioni'])
  })
})

describe('scoperte', () => {
  const fatti = new Map([
    ['movie-1', fatto({ directors: ['Nuova Regista'], cast: ['Attore A', 'Attore B'] })],
    ['movie-2', fatto({ directors: ['Nuova Regista'], cast: ['Attore A'] })],
    ['movie-3', fatto({ directors: ['Vecchio Maestro'] })],
    ['movie-4', fatto({ directors: ['Vecchio Maestro'] })],
    ['movie-5', fatto({ directors: ['Esordiente'] })],
    ['movie-6', fatto({ directors: ['Senza Data'] })],
    ['movie-7', fatto({ directors: ['Senza Data'] })],
  ])

  it('sono registi visti quest’anno e mai prima, ordinati per titoli', () => {
    const s = scoperte(
      dati({
        diario: [
          voce('movie-1', '2026-02-01'), voce('movie-2', '2026-03-01'), voce('movie-1', '2026-04-01'),
          voce('movie-3', '2026-05-01'), voce('movie-4', '2024-05-01'), voce('movie-5', '2026-01-01'),
          voce('movie-6', '2026-06-01'),
        ],
        // Un titolo visto senza data: è di prima, chissà quando.
        visti: [{ chiave: 'movie-7', giorno: null }],
      }),
      fatti,
      OGGI,
    )
    expect(s.anno).toBe(2026)
    // Rivisto due volte, movie-1 conta una: due titoli.
    expect(s.registi).toEqual([{ name: 'Nuova Regista', count: 2 }, { name: 'Esordiente', count: 1 }])
    // Un attore solo se in almeno due titoli dell'anno.
    expect(s.attori).toEqual([{ name: 'Attore A', count: 2 }])
  })

  it('il capodanno decide: l’ultimo dell’anno prima non è una scoperta di quest’anno', () => {
    const s = scoperte(dati({ diario: [voce('movie-5', '2025-12-31'), voce('movie-1', '2026-01-01')] }), fatti, OGGI)
    expect(s.registi.map((r) => r.name)).toEqual(['Nuova Regista'])
  })

  it('a pari titoli l’ordine è alfabetico, e se ne tengono al più cinque', () => {
    const molti = new Map(['Zeta', 'Alfa', 'Delta', 'Beta', 'Gamma', 'Epsilon'].map((n, i) => [`movie-${i}`, fatto({ directors: [n] })]))
    const s = scoperte(dati({ diario: [...molti.keys()].map((k) => voce(k, '2026-02-01')) }), molti, OGGI)
    expect(s.registi.map((r) => r.name)).toEqual(['Alfa', 'Beta', 'Delta', 'Epsilon', 'Gamma'])
  })

  it('senza dati niente scoperte', () => {
    expect(scoperte(dati({}), new Map(), OGGI)).toEqual({ anno: 2026, registi: [], attori: [] })
  })
})

describe('ultimamente', () => {
  // Venti titoli in archivio: due horror vecchi, il resto dramma; negli
  // ultimi novanta giorni sei titoli, di cui quattro horror.
  const fatti = new Map<string, TitleFacts>()
  const diario: VoceDiario[] = []
  for (let i = 0; i < 20; i++) {
    const recente = i >= 14
    const horror = i < 2 || i >= 16
    fatti.set(`movie-${i}`, fatto({ genres: [horror ? 'Horror' : 'Dramma'] }))
    diario.push(voce(`movie-${i}`, recente ? '2026-05-01' : '2025-01-01'))
  }

  it('dice il genere che sale e quello che scende', () => {
    const u = ultimamente(dati({ diario }), fatti, OGGI)
    expect(u?.titoliRecenti).toBe(6)
    expect(u?.su.map((g) => g.genere)).toEqual(['Horror'])
    expect(u?.su[0].quotaRecente).toBeCloseTo(4 / 6)
    expect(u?.su[0].quotaSolita).toBeCloseTo(6 / 20)
    expect(u?.giu.map((g) => g.genere)).toEqual(['Dramma'])
    expect(fraseGenere(u!.su[0], 'su')).toBe('Ultimamente guardi più horror del solito')
  })

  it('una differenza piccola non è una tendenza', () => {
    // Negli ultimi giorni un horror su sei, come sempre (circa il 15%).
    const pari = new Map<string, TitleFacts>()
    const voci: VoceDiario[] = []
    for (let i = 0; i < 20; i++) {
      pari.set(`movie-${i}`, fatto({ genres: [i % 6 === 0 ? 'Horror' : 'Dramma'] }))
      voci.push(voce(`movie-${i}`, i >= 14 ? '2026-05-01' : '2025-01-01'))
    }
    const u = ultimamente(dati({ diario: voci }), pari, OGGI)
    expect(u).not.toBeNull()
    expect(u?.su).toEqual([])
    expect(u?.giu).toEqual([])
  })

  it('con meno di cinque titoli recenti non si dice niente', () => {
    const pochi = diario.slice(0, 18) // ne restano quattro recenti
    expect(ultimamente(dati({ diario: pochi }), fatti, OGGI)).toBeNull()
  })

  it('la finestra è di novanta giorni: il novantesimo giorno fa è fuori', () => {
    const fuori = diario.map((d) => (d.giorno === '2026-05-01' ? { ...d, giorno: '2026-03-17' } : d))
    expect(ultimamente(dati({ diario: fuori }), fatti, OGGI)).toBeNull()
    const dentro = diario.map((d) => (d.giorno === '2026-05-01' ? { ...d, giorno: '2026-03-18' } : d))
    expect(ultimamente(dati({ diario: dentro }), fatti, OGGI)?.su).toHaveLength(1)
  })

  it('gli episodi spuntati portano la loro serie fra i recenti', () => {
    const u = ultimamente(
      dati({ diario: diario.filter((d) => d.giorno !== '2026-05-01'), episodi: [14, 15, 16, 17, 18, 19].map((i) => ({ chiave: `movie-${i}`, giorno: '2026-06-01' })) }),
      fatti,
      OGGI,
    )
    expect(u?.titoliRecenti).toBe(6)
  })
})

describe('formati italiani', () => {
  it('numeri con la virgola, date a parole', () => {
    expect(numeroIt(0.3, 1)).toBe('0,3')
    expect(dataIt('2026-03-09')).toBe('9 marzo 2026')
    expect(periodoIt('2026-03-03', '2026-03-09')).toBe('dal 3 al 9 marzo 2026')
    expect(periodoIt('2026-02-28', '2026-03-02')).toBe('dal 28 febbraio al 2 marzo 2026')
    expect(periodoIt('2025-12-30', '2026-01-01')).toBe('dal 30 dicembre 2025 al 1° gennaio 2026')
    expect(periodoIt('2026-03-09', '2026-03-09')).toBe('il 9 marzo 2026')
    expect(giornoDelMeseIt('06-15')).toBe('15 giugno')
  })

  it('il primo del mese è «1°», e davanti a 8 e 11 l’articolo si elide', () => {
    expect(dataIt('2026-05-01')).toBe('1° maggio 2026')
    expect(periodoIt('2026-03-08', '2026-03-11')).toBe('dall’8 all’11 marzo 2026')
    expect(periodoIt('2026-03-11', '2026-03-11')).toBe('l’11 marzo 2026')
    expect(periodoIt('2026-02-01', '2026-03-08')).toBe('dal 1° febbraio all’8 marzo 2026')
    expect(giornoDelMeseIt('01-01')).toBe('1° gennaio')
  })
})

describe('calcolaStatsTempo', () => {
  it('i giorni di fila contano anche gli episodi spuntati', () => {
    const t = calcolaStatsTempo(
      dati({ diario: [voce('movie-1', '2026-06-13')], episodi: [{ chiave: 'tv-2', giorno: '2026-06-14' }, { chiave: 'tv-2', giorno: '2026-06-15' }] }),
      new Map(),
      OGGI,
    )
    expect(t.fila.attuale?.giorni).toBe(3)
  })

  it('regge un archivio vuoto', () => {
    const t = calcolaStatsTempo(dati({}), new Map(), OGGI)
    expect(t).toEqual({ fila: { record: null, attuale: null }, confronto: null, scoperte: { anno: 2026, registi: [], attori: [] }, ultimamente: null })
  })
})
