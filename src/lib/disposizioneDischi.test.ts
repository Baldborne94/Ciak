import { describe, it, expect } from 'vitest'
import { disposizioneDischi, INCAVO } from './disposizioneDischi'
import { PROPORZIONE } from './misureCustodia'

// Ci stanno tutti? La griglia, coi nomi sotto, entra nella vaschetta.
function ciStanno(L: number, quanti: number): boolean {
  const A = Math.round(L * PROPORZIONE)
  const d = disposizioneDischi(L, A, quanti)
  const righe = Math.ceil(quanti / d.colonne)
  const alta = righe * (d.misura * INCAVO + d.spazio.sotto + d.carattere * 2.4) + (righe - 1) * d.spazio.righe
  const larga = d.colonne * d.misura * INCAVO + (d.colonne - 1) * d.spazio.colonne
  return alta <= A - L * 0.06 - L * 0.94 * 0.08 && larga <= L * 0.94 * 0.92
}

describe('disposizioneDischi', () => {
  it('un disco solo riempie la vaschetta', () => {
    expect(disposizioneDischi(500, 633, 1)).toMatchObject({ colonne: 1, misura: 370 })
  })

  // Dal NAS: Veep, sette stagioni, aveva la prima fila tagliata in alto.
  it('fino a una dozzina di dischi ci stanno tutti, senza scorrere, a ogni misura della custodia', () => {
    for (const L of [300, 420, 560]) for (let n = 2; n <= 12; n++) expect(ciStanno(L, n), `${n} dischi, L ${L}`).toBe(true)
  })

  it('sette stagioni vanno su tre colonne: in due erano più piccole e non ci stavano', () => {
    expect(disposizioneDischi(560, 709, 7).colonne).toBe(3)
  })

  it('due dischi non diventano enormi', () => {
    expect(disposizioneDischi(500, 633, 2).misura).toBeLessThanOrEqual(225)
  })

  it('tantissimi dischi hanno una misura minima, e allora si scorre', () => {
    expect(disposizioneDischi(400, 506, 30).misura).toBe(68)
  })
})
