import { describe, it, expect } from 'vitest'
import { intestazioneVuota, italianoAccanto, italianoDaLingue } from './esameFile'

// Cosa conta come file rotto e come sottotitolo italiano, per la pagina
// «Salute della videoteca».

describe('intestazioneVuota', () => {
  it('un file che comincia con soli zeri è rotto; un MP4 o un MKV sani no', () => {
    expect(intestazioneVuota(new Uint8Array(64))).toBe(true)
    expect(intestazioneVuota(new Uint8Array(0))).toBe(true)
    const mp4 = new Uint8Array(64)
    mp4.set([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70]) // …ftyp
    expect(intestazioneVuota(mp4)).toBe(false)
    expect(intestazioneVuota(Uint8Array.from([0x1a, 0x45, 0xdf, 0xa3]))).toBe(false)
  })
})

describe('sottotitoli italiani', () => {
  it('dalle lingue: sì se c’è l’italiano, «non si sa» se uno non dice la lingua', () => {
    expect(italianoDaLingue(['en', 'it'])).toBe(true)
    expect(italianoDaLingue(['ita'])).toBe(true)
    expect(italianoDaLingue(['en'])).toBe(false)
    expect(italianoDaLingue([])).toBe(false)
    expect(italianoDaLingue(['en', null])).toBeNull()
  })

  it('accanto al video: quelli col suo nome, o tutti se nella cartella c’è solo lui', () => {
    expect(italianoAccanto('Alien.1979.mp4', ['Alien.1979.mp4', 'Alien.1979.it.srt'])).toBe(true)
    expect(italianoAccanto('B99 S7E2.mp4', ['B99 S7E2.mp4', 'B99 S7E3.mp4', 'B99 S7E3.it.srt', 'B99 S7E2.en.srt'])).toBe(false)
    expect(italianoAccanto('Alien.1979.mp4', ['Alien.1979.mp4'])).toBe(false)
  })
})
