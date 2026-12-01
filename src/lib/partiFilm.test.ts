import { describe, it, expect } from 'vitest'
import { distinguiFile, nomeParte, numeroParte, sonoParti } from './partiFilm'

// Più file dello stesso film: cosa li distingue, e se sono parti o copie.

const MEMORIES = ['Memories (1995) - 01 - Magnetic Rose.mkv', 'Memories (1995) - 02 - Stink Bomb.mkv', 'Memories (1995) - 03 - Cannon Fodder.mkv']

describe('distinguiFile', () => {
  it('ciò che resta dopo la parte comune, tagliata a un separatore', () => {
    expect(distinguiFile(MEMORIES)).toEqual(['01 - Magnetic Rose', '02 - Stink Bomb', '03 - Cannon Fodder'])
    expect(distinguiFile(['Aliens.1986.mp4', 'Aliens.1986.copia.mp4'])).toEqual(['', 'copia'])
    expect(distinguiFile(['Kill.Bill.Vol.1.mp4', 'Kill.Bill.Vol.2.mp4'])).toEqual(['1', '2'])
  })

  it('un file solo non ha niente da distinguere', () => {
    expect(distinguiFile(['Alien.mp4'])).toEqual([''])
  })
})

describe('sonoParti', () => {
  it('le parti numerate di un film a episodi, non le copie', () => {
    expect(sonoParti(MEMORIES)).toBe(true)
    expect(sonoParti(['Film CD1.avi', 'Film CD2.avi'])).toBe(true)
    expect(sonoParti(['Film - Parte 1.mp4', 'Film - Parte 2.mp4'])).toBe(true)
    expect(sonoParti(['Aliens.1986.mp4', 'Aliens.1986.copia.mp4'])).toBe(false)
    expect(sonoParti(['Dune.2021.1080p.mp4', 'Dune.2021.2160p.mp4'])).toBe(false)
    // Lo stesso numero due volte: copie della stessa parte.
    expect(sonoParti(['Film - 01.mp4', 'Film - 01 .copia.mp4'])).toBe(false)
    // Un numero che è una qualità: due copie, non due parti.
    expect(sonoParti(['Dune.2021.4K.mkv', 'Dune.2021.8bit.mkv'])).toBe(false)
  })
})

describe('il nome di una parte', () => {
  it('il suo numero, e come si chiama sul disco', () => {
    expect(numeroParte('02 - Stink Bomb')).toBe(2)
    expect(numeroParte('copia')).toBeNull()
    expect(nomeParte('02 - Stink Bomb')).toBe('Parte 2 · Stink Bomb')
    // Senza un nome suo, solo il numero.
    expect(nomeParte('CD1')).toBe('Parte 1')
    expect(nomeParte('Parte 3')).toBe('Parte 3')
    // Ciò che non è una parte resta com'è.
    expect(nomeParte('copia')).toBe('copia')
  })
})
