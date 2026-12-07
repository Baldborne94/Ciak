import { describe, it, expect } from 'vitest'
import { senzaTolti, togli, unisciTolti, daMandare } from './continuaAGuardare'

describe('togliere da «Continua a guardare»', () => {
  const memories = { id: 'parti-movie-42994', inCorso: '2026-11-20T21:00:00Z' }
  const jack = { id: 'tv-2723', inCorso: '2026-11-28T21:00:00Z' }

  it('tolto, non è più in corso; gli altri restano', () => {
    const [m, j] = senzaTolti([memories, jack], togli({}, memories))
    expect(m.inCorso).toBeUndefined()
    expect(m.id).toBe('parti-movie-42994')
    expect(j).toBe(jack)
  })

  it('ripreso dopo averlo tolto, torna in fila da solo', () => {
    const tolti = togli({}, memories)
    const [m] = senzaTolti([{ ...memories, inCorso: '2026-12-02T21:00:00Z' }], tolti)
    expect(m.inCorso).toBe('2026-12-02T21:00:00Z')
  })
})

describe('i tolti del dispositivo e dell’account', () => {
  it('si mettono insieme: per ogni titolo vale l’ultima volta che lo si è tolto', () => {
    expect(unisciTolti({ a: '2026-12-01', b: '2026-11-01' }, { b: '2026-12-05', c: '' })).toEqual({ a: '2026-12-01', b: '2026-12-05', c: '' })
    expect(unisciTolti({ a: '2026-12-05' }, { a: '2026-12-01' })).toEqual({ a: '2026-12-05' })
  })

  it('all’account va ciò che sa solo il dispositivo, o che sa di una volta dopo', () => {
    expect(daMandare({ a: '2026-12-01', b: '2026-12-05', c: '' }, { b: '2026-12-01', c: '' })).toEqual({ a: '2026-12-01', b: '2026-12-05' })
    expect(daMandare({}, { a: '2026-12-01' })).toEqual({})
  })
})
