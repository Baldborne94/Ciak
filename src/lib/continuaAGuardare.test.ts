import { describe, it, expect } from 'vitest'
import { senzaTolti, togli } from './continuaAGuardare'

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
