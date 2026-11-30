import { describe, it, expect } from 'vitest'
import { cinetecaPronta, passiAllestimento } from './prontezzaCineteca'

const tutto = { elenco: true, catalogo: true, arredo: true, locandine: true, scaduto: false }

describe('cinetecaPronta', () => {
  it('si entra quando il negozio è allestito, non al primo dato', () => {
    expect(cinetecaPronta(tutto)).toBe(true)
    // Senza i generi le custodie cambierebbero scaffale sotto gli occhi.
    expect(cinetecaPronta({ ...tutto, catalogo: false })).toBe(false)
    expect(cinetecaPronta({ ...tutto, locandine: false })).toBe(false)
  })

  it('dopo l’attesa massima si entra comunque', () => {
    expect(cinetecaPronta({ elenco: true, catalogo: false, arredo: false, locandine: false, scaduto: true })).toBe(true)
  })

  it('i passi dicono a che punto è, nell’ordine in cui si vedono', () => {
    expect(passiAllestimento({ ...tutto, catalogo: false, locandine: false }).map((p) => [p.nome, p.fatto])).toEqual([
      ['Accendo le luci', true],
      ['Metto i film sugli scaffali', false],
      ['Sistemo gli espositori', true],
      ['Appendo le locandine', false],
    ])
  })
})
