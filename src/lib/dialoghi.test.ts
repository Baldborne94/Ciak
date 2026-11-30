import { describe, it, expect } from 'vitest'
import { battuteDaVtt, cercaDialoghi, MASSIMO, normalizza, PER_TITOLO, perTitolo, tracciaDaIndicizzare, type VoceDialoghi } from './dialoghi'

const VTT = `WEBVTT

1
00:01:02.500 --> 00:01:04.000
<i>Ti piacciono</i> i film
di gladiatori?

2
00:01:05.000 --> 00:01:06.000
Ti piacciono i film di gladiatori?

3
01:00:00.000 --> 01:00:02.000
Perché no?
`

describe('battuteDaVtt', () => {
  it('una battuta per sottotitolo, su una riga, senza tag e senza doppioni di seguito', () => {
    expect(battuteDaVtt(VTT)).toEqual([
      { t: 62, testo: 'Ti piacciono i film di gladiatori?' },
      { t: 3600, testo: 'Perché no?' },
    ])
  })
})

describe('tracciaDaIndicizzare', () => {
  it('l’italiano intero prima, poi l’inglese, poi la prima', () => {
    const it = { lingua: 'it', tipo: null }
    const itCartelli = { lingua: 'it', tipo: 'solo cartelli' }
    const en = { lingua: 'en' }
    const altro = { lingua: null }
    expect(tracciaDaIndicizzare([en, itCartelli, it])).toBe(it)
    expect(tracciaDaIndicizzare([altro, en, itCartelli])).toBe(en)
    expect(tracciaDaIndicizzare([altro])).toBe(altro)
    expect(tracciaDaIndicizzare([])).toBeNull()
  })
})

describe('normalizza', () => {
  it('senza accenti, maiuscole né punteggiatura', () => {
    expect(normalizza('  Perché, NO?! ')).toBe('perche no')
    expect(normalizza('C’era una volta')).toBe("c'era una volta")
  })
})

const voce = (id: string, testi: string[]): VoceDialoghi => ({ id, titolo: `Film ${id}`, lingua: 'it', battute: testi.map((testo, i) => ({ t: i * 10, testo })) })

describe('cercaDialoghi', () => {
  it('trova la frase senza badare ad accenti e maiuscole, col suo minuto', () => {
    const r = cercaDialoghi([voce('a', ['Ciao', 'Perché lo fai?']), voce('b', ['Niente'])], 'perche lo')
    expect(r).toEqual([{ id: 'a', titolo: 'Film a', t: 10, testo: 'Perché lo fai?' }])
  })

  it('anche a cavallo di due sottotitoli, dall’ora del primo, una volta sola', () => {
    const r = cercaDialoghi([voce('a', ['Non sono io', 'il cattivo.', 'Il cattivo è lui'])], 'io il cattivo')
    expect(r).toEqual([{ id: 'a', titolo: 'Film a', t: 0, testo: 'Non sono io il cattivo.' }])
    // La frase intera nella seconda: si trova lì, non due volte.
    expect(cercaDialoghi([voce('a', ['Ehi', 'il cattivo è lui'])], 'il cattivo').map((t) => t.t)).toEqual([10])
  })

  it('meno di tre lettere non cercano niente; al più qualche battuta per titolo e un tetto in tutto', () => {
    expect(cercaDialoghi([voce('a', ['no'])], 'no')).toEqual([])
    const tante = Array.from({ length: 20 }, () => 'sempre la stessa')
    expect(cercaDialoghi([voce('a', tante)], 'stessa')).toHaveLength(PER_TITOLO)
    const molti = Array.from({ length: 30 }, (_, i) => voce(String(i), tante))
    expect(cercaDialoghi(molti, 'stessa')).toHaveLength(MASSIMO)
  })
})

describe('perTitolo', () => {
  it('raggruppa le battute per titolo, nell’ordine', () => {
    const r = cercaDialoghi([voce('a', ['uno due', 'tre due']), voce('b', ['due'])], 'due')
    expect(perTitolo(r).map((g) => [g.id, g.battute.length])).toEqual([
      ['a', 2],
      ['b', 1],
    ])
  })
})
