import { describe, it, expect } from 'vitest'
import { classificazioniDa, etaDaClassificazioni } from './etaConsigliata'

describe('etaDaClassificazioni', () => {
  it('prima l’Italia, poi gli Stati Uniti e gli altri', () => {
    expect(etaDaClassificazioni([{ paese: 'US', sigla: 'R' }, { paese: 'IT', sigla: '14+' }])).toBe(14)
    expect(etaDaClassificazioni([{ paese: 'US', sigla: 'TV-Y7' }])).toBe(7)
    expect(etaDaClassificazioni([{ paese: 'DE', sigla: '6' }, { paese: 'JP', sigla: 'G' }])).toBe(6)
  })
  it('più uscite dello stesso paese: vale la più severa; sigle ignote non contano', () => {
    expect(etaDaClassificazioni([{ paese: 'IT', sigla: 'T' }, { paese: 'IT', sigla: 'VM14' }])).toBe(14)
    expect(etaDaClassificazioni([{ paese: 'IT', sigla: '???' }, { paese: 'US', sigla: 'PG' }])).toBe(8)
  })
  it('senza classificazioni note, nessuna età', () => {
    expect(etaDaClassificazioni([])).toBeNull()
    expect(etaDaClassificazioni([{ paese: 'JP', sigla: 'G' }])).toBeNull()
  })
})

describe('classificazioniDa', () => {
  it('dalle date d’uscita dei film e dai bollini delle serie, senza le sigle vuote', () => {
    expect(
      classificazioniDa(
        { results: [{ iso_3166_1: 'IT', release_dates: [{ certification: '' }, { certification: 'T' }] }] },
        { results: [{ iso_3166_1: 'US', rating: 'TV-PG' }, { iso_3166_1: 'GB', rating: '' }] },
      ),
    ).toEqual([
      { paese: 'IT', sigla: 'T' },
      { paese: 'US', sigla: 'TV-PG' },
    ])
    expect(classificazioniDa(undefined, undefined)).toEqual([])
  })
})
