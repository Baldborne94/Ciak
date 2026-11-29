import { describe, it, expect } from 'vitest'
import { disponiNegozio, muovi, type Comandi, type Posa, type Scaffale } from './negozio'
import { CINEMA, COPIONE, DURATA_PROIEZIONE, conSalaCinema, durataDi, faseDopo, inizioDi, numeroDelConto, posaDiViaggio, versoLaPorta } from './salaCinema'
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

  it('il disco porta dalla porta al posto lungo il corridoio, senza passare dalle poltrone', () => {
    // L'entrata è appena dentro la porta, già verso lo schermo.
    expect(c.entrata.z).toBeLessThan(c.stanza.z1)
    expect(c.entrata.z).toBeGreaterThan(c.posto.z)
    expect(c.entrata.x).toBeGreaterThan(c.porta.x0)
    expect(c.entrata.x).toBeLessThan(c.porta.x1)
    const tappe = Array.from({ length: 11 }, (_, i) => posaDiViaggio(c.entrata, c.posto, i / 10))
    expect(tappe[0]).toEqual(c.entrata)
    expect(tappe[10]).toEqual(c.posto)
    // Sempre avanti, mai indietro; e mai dentro una fila.
    for (let i = 1; i < tappe.length; i++) expect(tappe[i].z).toBeLessThanOrEqual(tappe[i - 1].z)
    const dentroUnaFila = (p: Posa) => c.arredi.some((a) => p.x > a.x0 && p.x < a.x1 && p.z > a.z0 && p.z < a.z1)
    expect(tappe.some(dentroUnaFila)).toBe(false)
    // Si parte e si arriva piano: il primo passo è più corto di quello a metà.
    expect(c.entrata.z - tappe[1].z).toBeLessThan(tappe[5].z - tappe[6].z)
  })

  it('al clic sul disco ci si gira verso la porta della sala e si fa un passo: il viaggio comincia qui', () => {
    const porta = { x: (c.porta.x0 + c.porta.x1) / 2, z: c.porta.z }
    const distanza = (p: Posa) => Math.hypot(porta.x - p.x, porta.z - p.z)
    // Di spalle alla porta, all'ingresso della cineteca.
    const qui: Posa = { x: pianta.corsie[0].x, z: pianta.stanza.z1 - 140, direzione: Math.PI, inclinazione: 0.2 }
    const via = versoLaPorta(qui, pianta)
    // Ora la porta è davanti: «avanti» è (sin, −cos).
    const avanti = { x: Math.sin(via.direzione), z: -Math.cos(via.direzione) }
    const versoPorta = { x: (porta.x - via.x) / distanza(via), z: (porta.z - via.z) / distanza(via) }
    expect(avanti.x * versoPorta.x + avanti.z * versoPorta.z).toBeGreaterThan(0.99)
    expect(distanza(via)).toBeLessThan(distanza(qui))
    expect(distanza(qui) - distanza(via)).toBeLessThan(80)
    expect(via.inclinazione).toBe(0)
    // Con uno scaffale davanti non lo si attraversa: il passo si ferma prima.
    const gondola = pianta.gondole[0]
    const addosso: Posa = { x: (gondola.x0 + gondola.x1) / 2, z: gondola.z1 + 40, direzione: 0, inclinazione: 0 }
    const fermo = versoLaPorta(addosso, pianta)
    expect(fermo.z >= gondola.z1 || fermo.x <= gondola.x0 || fermo.x >= gondola.x1).toBe(true)
  })

  it('il tragitto gira lo sguardo dalla parte più corta', () => {
    const da: Posa = { x: 0, z: 0, direzione: 3, inclinazione: 0 }
    const a: Posa = { x: 0, z: 0, direzione: -3, inclinazione: 0 }
    // Da 3 a -3 radianti la via corta passa per π, non per lo zero.
    expect(Math.abs(posaDiViaggio(da, a, 0.5).direzione)).toBeGreaterThan(3)
  })

  it('il lettore DVD sta sul mobiletto davanti allo schermo, sotto il suo bordo', () => {
    expect(c.lettore.x).toBe(c.schermo.x)
    expect(c.lettore.z).toBeGreaterThan(c.schermo.z)
    expect(c.lettore.z).toBeLessThan(Math.min(...c.poltrone.map((p) => p.z)))
    expect(c.lettore.y).toBeLessThan(c.schermo.y - c.schermo.altezza / 2)
  })
})

describe('il copione della proiezione', () => {
  it('buio, sala, il disco nel lettore, tende, conto alla rovescia, schermo, e poi il film', () => {
    expect(COPIONE.map((p) => p.fase)).toEqual(['buio', 'sala', 'disco', 'tende', 'conto', 'schermo'])
    // Il buio scende piano, mentre ci si gira verso la porta (index.css, `cinema-buio`).
    expect(durataDi('buio')).toBe(900)
    expect(faseDopo(inizioDi('disco'))).toBe('disco')
    // Le animazioni CSS del lettore (index.css) durano 1,5 s: quanto la fase.
    expect(durataDi('disco')).toBe(1500)
    expect(faseDopo(0)).toBe('buio')
    expect(faseDopo(inizioDi('tende'))).toBe('tende')
    expect(faseDopo(inizioDi('schermo') - 1)).toBe('conto')
    expect(faseDopo(DURATA_PROIEZIONE)).toBe('fine')
    // Un rito, non un'attesa: meno di sette secondi.
    expect(DURATA_PROIEZIONE).toBeLessThan(7000)
  })

  it('il conto alla rovescia: 3, 2, 1, solo durante la sua fase', () => {
    const da = inizioDi('conto')
    const passo = COPIONE.find((p) => p.fase === 'conto')!.ms / 3
    expect(numeroDelConto(da - 1)).toBeNull()
    expect([da, da + passo, da + 2 * passo].map(numeroDelConto)).toEqual([3, 2, 1])
    expect(numeroDelConto(da + 3 * passo)).toBeNull()
  })
})
