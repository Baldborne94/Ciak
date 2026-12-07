import { describe, it, expect } from 'vitest'
import { durataInParole, etichettaNovita, filePerGenere, primiPiani, rigaScena } from './vetrina'
import { custodia } from './negozioProva'

describe('primiPiani', () => {
  const a = custodia('A')
  const b = custodia('B')
  const c = custodia('C')
  const d = custodia('D')
  const e = custodia('E')

  it('per primo ciò che stavi guardando, poi a turno un arrivo, un consiglio e gli altri', () => {
    const scelti = primiPiani({ inCorso: [a, b], novita: [c], consigliati: [d, e] })
    expect(scelti.map((p) => p.custodia.titolo)).toEqual(['A', 'C', 'D', 'B', 'E'])
    expect(scelti.map((p) => p.motivo)).toEqual(['Continua a guardare', 'Appena arrivato', 'Il commesso consiglia', 'Continua a guardare', 'Il commesso consiglia'])
  })

  it('un titolo che sta in più file compare una volta sola, col primo motivo', () => {
    const scelti = primiPiani({ inCorso: [a], novita: [a], consigliati: [a, b] })
    expect(scelti).toEqual([
      { custodia: a, motivo: 'Continua a guardare' },
      { custodia: b, motivo: 'Il commesso consiglia' },
    ])
  })

  it('senza niente in corso si parte dall’arrivo o dal consiglio; senza niente, niente', () => {
    expect(primiPiani({ inCorso: [], novita: [], consigliati: [d] })[0]).toEqual({ custodia: d, motivo: 'Il commesso consiglia' })
    expect(primiPiani({ inCorso: [], novita: [], consigliati: [] })).toEqual([])
  })
})

describe('etichettaNovita', () => {
  const adesso = Date.parse('2026-12-07T12:00:00Z')
  it('«Nuovo» per due settimane, poi è videoteca come il resto', () => {
    expect(etichettaNovita({ tipo: 'film', aggiunto: '2026-12-01T10:00:00Z' }, adesso)).toBe('Nuovo')
    expect(etichettaNovita({ tipo: 'film', aggiunto: '2026-11-01T10:00:00Z' }, adesso)).toBeNull()
    expect(etichettaNovita({ tipo: 'film', aggiunto: null }, adesso)).toBeNull()
  })
  it('di una serie già cominciata è arrivato un episodio, non la serie', () => {
    expect(etichettaNovita({ tipo: 'serie', aggiunto: '2026-12-06T10:00:00Z', inCorso: '2026-12-01T10:00:00Z' }, adesso)).toBe('Episodio nuovo')
    expect(etichettaNovita({ tipo: 'serie', aggiunto: '2026-12-06T10:00:00Z' }, adesso)).toBe('Nuovo')
  })
})

describe('la riga sotto una scheda', () => {
  it('voto, anno e tipo, con ciò che si sa', () => {
    expect(rigaScena({ tipo: 'film', anno: '1986-07-18' }, 8.2)).toBe('★ 8,2 · 1986 · Film')
    expect(rigaScena({ tipo: 'serie', anno: null }, null, ['Continua S1E2'])).toBe('Serie · Continua S1E2')
    expect(rigaScena({ tipo: 'cofanetto', anno: null }, undefined)).toBe('Saga')
    expect(rigaScena({ tipo: 'cofanetto', parti: true, anno: '1995' }, 7)).toBe('★ 7,0 · 1995 · Film')
  })
  it('la durata in parole', () => {
    expect(durataInParole(137)).toBe('2 h 17 min')
    expect(durataInParole(45)).toBe('45 min')
    expect(durataInParole(120)).toBe('2 h')
    expect(durataInParole(null)).toBeNull()
  })
})

describe('filePerGenere', () => {
  const nomi = new Map([[27, 'Horror'], [878, 'Fantascienza'], [35, 'Commedia']])
  const alien = custodia('Alien', { generi: [27, 878] })
  const aliens = custodia('Aliens', { generi: [878, 27] })
  const cosa = custodia('La cosa', { generi: [27, 878] })
  const solaris = custodia('Solaris', { generi: [878] })
  const frankenstein = custodia('Frankenstein Junior', { generi: [35] })
  const ignoto = custodia('Vacanze 1998')
  const tutte = [alien, aliens, cosa, solaris, frankenstein, ignoto]

  it('una fila per genere, dalla più piena; un titolo sta in ognuno dei suoi generi', () => {
    const file = filePerGenere(tutte, nomi)
    expect(file.map((f) => `${f.nome} ${f.totale}`)).toEqual(['Fantascienza 4', 'Horror 3', 'Altro 2'])
    // L'ordine dentro la fila è quello dell'elenco.
    expect(file[0].custodie.map((c) => c.titolo)).toEqual(['Alien', 'Aliens', 'La cosa', 'Solaris'])
  })

  it('un genere con pochi titoli non fa fila: chi resta fuori da tutte va in «Altro»', () => {
    const altro = filePerGenere(tutte, nomi).at(-1)
    expect(altro).toMatchObject({ id: null, nome: 'Altro' })
    expect(altro?.custodie.map((c) => c.titolo)).toEqual(['Frankenstein Junior', 'Vacanze 1998'])
  })

  it('una fila mostra le prime, e dice quante sono in tutto', () => {
    const fila = filePerGenere(tutte, nomi, { perFila: 2 })[0]
    expect(fila.custodie).toHaveLength(2)
    expect(fila.totale).toBe(4)
  })
})
