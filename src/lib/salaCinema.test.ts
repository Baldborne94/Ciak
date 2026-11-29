import { describe, it, expect } from 'vitest'
import { disponiNegozio, muovi, type Comandi, type Posa, type Scaffale } from './negozio'
import { CINEMA, COPIONE, DURATA_PROIEZIONE, conSalaCinema, faseDopo, inizioDi, numeroDelConto } from './salaCinema'
import { custodia } from './negozioProva'

// La sala cinema dietro la parete di fondo: dov'è, come ci si entra, e il
// copione della proiezione.

const scaffale = (nome: string, n: number): Scaffale => ({ nome, custodie: Array.from({ length: n }, (_, i) => custodia(`${nome} ${i}`)) })
const pianta = conSalaCinema(disponiNegozio([{ nome: 'Film', scaffali: [scaffale('Horror', 24), scaffale('Azione', 24)] }]))
const c = pianta.cinema!
const fermo: Comandi = { avanti: 0, lato: 0, gira: 0 }
const cammina = (p: Posa, comandi: Partial<Comandi>, passi = 60) => {
  for (let i = 0; i < passi; i++) p = muovi(p, { ...fermo, ...comandi }, 0.1, pianta)
  return p
}

describe('la sala cinema', () => {
  it('sta dietro la parete di fondo, al centro, con la porta nel mezzo', () => {
    expect(c.stanza.z1).toBe(pianta.stanza.z0)
    expect((c.stanza.x0 + c.stanza.x1) / 2).toBe((pianta.stanza.x0 + pianta.stanza.x1) / 2)
    expect(c.porta.x1 - c.porta.x0).toBe(CINEMA.porta)
    // Lo schermo sulla parete in fondo alla sala, il proiettore su quella della porta.
    expect(c.schermo.z).toBe(c.stanza.z0)
    expect(c.proiettore.z).toBe(c.stanza.z1)
  })

  it('le poltrone in file, coi due blocchi ai lati del corridoio centrale', () => {
    expect(c.poltrone).toHaveLength(CINEMA.file * CINEMA.poltroneLato * 2)
    const cx = (c.stanza.x0 + c.stanza.x1) / 2
    expect(c.poltrone.every((p) => Math.abs(p.x - cx) >= CINEMA.corridoio / 2)).toBe(true)
    expect(c.poltrone.every((p) => p.x > c.stanza.x0 && p.x < c.stanza.x1)).toBe(true)
  })

  it('ci si entra a piedi dalla porta, e si arriva fino alle poltrone dal corridoio', () => {
    const cx = (c.stanza.x0 + c.stanza.x1) / 2
    // Dal fondo della cineteca, davanti alla porta, dritti verso lo schermo.
    const davanti: Posa = { x: cx, z: pianta.stanza.z0 + 100, direzione: 0, inclinazione: 0 }
    const dentro = cammina(davanti, { avanti: 1 })
    expect(dentro.z).toBeLessThan(c.stanza.z1)
    expect(dentro.z).toBeGreaterThan(c.stanza.z0)
  })

  it('la parete di fondo fuori dalla porta non si attraversa, e le file di poltrone nemmeno', () => {
    const fianco: Posa = { x: c.porta.x0 - 150, z: pianta.stanza.z0 + 100, direzione: 0, inclinazione: 0 }
    expect(cammina(fianco, { avanti: 1 }).z).toBeGreaterThan(pianta.stanza.z0)
    // In sala, dietro l'ultima fila e di lato al corridoio, andando verso lo schermo ci si ferma.
    const ultima = Math.max(...c.poltrone.map((p) => p.z))
    const dietro: Posa = { x: c.poltrone[0].x - CINEMA.poltrona, z: ultima + 150, direzione: 0, inclinazione: 0 }
    expect(cammina(dietro, { avanti: 1 }).z).toBeGreaterThan(ultima)
  })

  it('il posto per vedere il film è nel corridoio, libero, e guarda lo schermo', () => {
    expect(c.posto.direzione).toBe(0)
    expect(c.posto.z).toBeGreaterThan(c.schermo.z)
    expect(c.arredi.some((a) => c.posto.x > a.x0 && c.posto.x < a.x1 && c.posto.z > a.z0 && c.posto.z < a.z1)).toBe(false)
    // Da lì ci si alza e si cammina.
    expect(cammina(c.posto, { avanti: -1 }, 5).z).toBeGreaterThan(c.posto.z)
  })
})

describe('il copione della proiezione', () => {
  it('buio, sala, tende, conto alla rovescia, schermo, e poi il film', () => {
    expect(COPIONE.map((p) => p.fase)).toEqual(['buio', 'sala', 'tende', 'conto', 'schermo'])
    expect(faseDopo(0)).toBe('buio')
    expect(faseDopo(inizioDi('tende'))).toBe('tende')
    expect(faseDopo(inizioDi('schermo') - 1)).toBe('conto')
    expect(faseDopo(DURATA_PROIEZIONE)).toBe('fine')
    // Un rito, non un'attesa: meno di cinque secondi.
    expect(DURATA_PROIEZIONE).toBeLessThan(5000)
  })

  it('il conto alla rovescia: 3, 2, 1, solo durante la sua fase', () => {
    const da = inizioDi('conto')
    const passo = COPIONE.find((p) => p.fase === 'conto')!.ms / 3
    expect(numeroDelConto(da - 1)).toBeNull()
    expect([da, da + passo, da + 2 * passo].map(numeroDelConto)).toEqual([3, 2, 1])
    expect(numeroDelConto(da + 3 * passo)).toBeNull()
  })
})
