import { describe, expect, it } from 'vitest'
import { codaDiDischi, daDoveCominciare, posizioneInCoda, statoPerLettore, vicinoInCoda, type FilmInCoda } from './maratona'

const coda: FilmInCoda[] = [
  { id: 'a', titolo: "Elmer's Candid Camera", file: 'a.mkv' },
  { id: 'b', titolo: 'A Wild Hare', file: 'b.mkv' },
  { id: 'c', titolo: 'Hold the Lion, Please', file: 'c.mkv' },
  { id: 'd', titolo: 'Bugs Bunny Gets the Boid', file: 'd.mkv' },
]

describe('vicinoInCoda', () => {
  it('dopo un film viene il successivo della saga, prima il precedente; ai capi niente', () => {
    expect(vicinoInCoda(coda, 'b', 1)?.id).toBe('c')
    expect(vicinoInCoda(coda, 'b', -1)?.id).toBe('a')
    expect(vicinoInCoda(coda, 'd', 1)).toBeNull()
    expect(vicinoInCoda(coda, 'a', -1)).toBeNull()
  })

  it('fuori coda, o senza coda, niente: un film aperto da solo non ne fa partire altri', () => {
    expect(vicinoInCoda(coda, 'z', 1)).toBeNull()
    expect(vicinoInCoda(undefined, 'a', 1)).toBeNull()
  })
})

describe('posizioneInCoda', () => {
  it('dice a che punto della maratona si è', () => {
    expect(posizioneInCoda(coda, 'c')).toBe('3 di 4')
    expect(posizioneInCoda(coda, 'z')).toBeNull()
  })
})

describe('daDoveCominciare', () => {
  const stati = (s: Record<string, 'nuovo' | 'riprendi' | 'visto'>) => (id: string) => s[id] ?? 'nuovo'

  it('il film lasciato a metà prima di tutto', () => {
    expect(daDoveCominciare(coda, stati({ a: 'visto', c: 'riprendi' }))?.id).toBe('c')
  })

  it('se no il primo non visto dopo l’ultimo visto, anche se prima ne resta uno saltato', () => {
    expect(daDoveCominciare(coda, stati({ a: 'visto', c: 'visto' }))?.id).toBe('d')
    expect(daDoveCominciare(coda, stati({}))?.id).toBe('a')
  })

  it('visto l’ultimo, torna al primo che manca; visti tutti, dall’inizio', () => {
    expect(daDoveCominciare(coda, stati({ a: 'visto', d: 'visto' }))?.id).toBe('b')
    expect(daDoveCominciare(coda, stati({ a: 'visto', b: 'visto', c: 'visto', d: 'visto' }))?.id).toBe('a')
    expect(daDoveCominciare([], stati({}))).toBeNull()
  })
})

describe('statoPerLettore', () => {
  it('il film e la sua coda; una coda di un film solo non serve', () => {
    expect(statoPerLettore(coda[1], coda)).toEqual({ titolo: 'A Wild Hare', file: 'b.mkv', coda })
    expect(statoPerLettore(coda[1], [coda[1]])).toEqual({ titolo: 'A Wild Hare', file: 'b.mkv' })
  })
})

describe('codaDiDischi', () => {
  const disco = (videoId: string) => ({ videoId, titoloLettore: `Film ${videoId}`, file: `${videoId}.mkv` })

  it('un cofanetto fa la coda dei suoi dischi, in ordine', () => {
    expect(codaDiDischi({ tipo: 'cofanetto', dischi: [disco('1'), disco('2')] })?.map((f) => f.id)).toEqual(['1', '2'])
  })

  it('una serie no (un disco per stagione), né un film solo', () => {
    expect(codaDiDischi({ tipo: 'serie', dischi: [disco('1'), disco('2')] })).toBeUndefined()
    expect(codaDiDischi({ tipo: 'film', dischi: [disco('1')] })).toBeUndefined()
  })
})
