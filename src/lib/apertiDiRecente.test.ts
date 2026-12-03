import { describe, it, expect } from 'vitest'
import { CHIAVE_APERTI, QUANTI_APERTI, comeRisultati, conAperto, leggiAperti, ricordaAperto, type Aperto } from './apertiDiRecente'

const film = (id: number, titolo = `Film ${id}`): Aperto => ({ tipo: 'movie', id, titolo, poster: null, anno: '1979' })

function memoria(iniziale: Record<string, string> = {}) {
  const m = new Map(Object.entries(iniziale))
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
}

describe('aperti di recente', () => {
  it('l’ultimo in testa, senza doppioni, al più QUANTI_APERTI', () => {
    let lista: Aperto[] = []
    for (let i = 1; i <= QUANTI_APERTI + 2; i++) lista = conAperto(lista, film(i))
    lista = conAperto(lista, film(5))
    expect(lista[0].id).toBe(5)
    expect(lista).toHaveLength(QUANTI_APERTI)
    expect(lista.filter((a) => a.id === 5)).toHaveLength(1)
  })

  it('un film e una serie con lo stesso id sono due titoli', () => {
    const lista = conAperto([film(348)], { tipo: 'tv', id: 348, titolo: 'Una serie', poster: null, anno: null })
    expect(lista).toHaveLength(2)
  })

  it('diventano risultati che aprono la scheda', () => {
    expect(comeRisultati([film(348, 'Alien')])[0]).toMatchObject({ titolo: 'Alien', sotto: 'Film · 1979', href: '/title/movie/348' })
  })

  it('si ricordano nel dispositivo, e una cronologia illeggibile vale come vuota', () => {
    const m = memoria()
    ricordaAperto(film(1, 'Alien'), m)
    ricordaAperto(film(2, 'Aliens'), m)
    expect(leggiAperti(m).map((a) => a.titolo)).toEqual(['Aliens', 'Alien'])
    expect(leggiAperti(memoria({ [CHIAVE_APERTI]: '{rotto' }))).toEqual([])
  })
})
