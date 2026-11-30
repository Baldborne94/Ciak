import { describe, it, expect } from 'vitest'
import { barraNascosta, VOCI_BARRA } from './barraInBasso'

const attiva = (p: string) => VOCI_BARRA.filter((v) => v.attiva(p)).map((v) => v.etichetta)

describe('barra in basso', () => {
  it('accende la voce della pagina aperta, anche nelle sue sottopagine', () => {
    expect(attiva('/')).toEqual(['Sala'])
    expect(attiva('/search')).toEqual(['Cerca'])
    expect(attiva('/person/12')).toEqual(['Cerca'])
    expect(attiva('/streaming/salute')).toEqual(['Videoteca'])
    expect(attiva('/diario')).toEqual(['Liste'])
    expect(attiva('/liste/abc')).toEqual(['Liste'])
    // Una pagina che non è di nessuna voce non ne accende nessuna.
    expect(attiva('/statistiche')).toEqual([])
    // «/streamingx» non è la videoteca.
    expect(attiva('/streamingx')).toEqual([])
  })

  it('si nasconde nel lettore e nella Cineteca, non nelle altre pagine della videoteca', () => {
    expect(barraNascosta('/streaming/loc-abc123')).toBe(true)
    expect(barraNascosta('/streaming/jf-0123')).toBe(true)
    expect(barraNascosta('/streaming/cineteca')).toBe(true)
    expect(barraNascosta('/streaming')).toBe(false)
    expect(barraNascosta('/streaming/salute')).toBe(false)
    expect(barraNascosta('/streaming/valigia')).toBe(false)
    expect(barraNascosta('/')).toBe(false)
  })
})
