import { describe, expect, it } from 'vitest'
import { canaleYoutube, cartellaYoutube, miniaturaDi, titoloYoutube } from './youtube'

describe('cartellaYoutube', () => {
  it('la cartella «YouTube», scritta in qualunque modo', () => {
    expect(cartellaYoutube('YouTube')).toBe(true)
    expect(cartellaYoutube('youtube')).toBe(true)
    expect(cartellaYoutube('You Tube')).toBe(true)
    expect(cartellaYoutube('FILM')).toBe(false)
    expect(cartellaYoutube('Video YouTube vecchi')).toBe(false)
    expect(cartellaYoutube(null)).toBe(false)
  })
})

describe('titoloYoutube', () => {
  it('il nome del file senza estensione né il codice che yt-dlp aggiunge in fondo', () => {
    expect(titoloYoutube('DEATH STRANDING 2 Gameplay Walkthrough FULL GAME [4K 60FPS PS5 PRO] [fmmc3vnF54c].mp4')).toBe('DEATH STRANDING 2 Gameplay Walkthrough FULL GAME [4K 60FPS PS5 PRO]')
    expect(titoloYoutube('Outlast 2 Full Game.webm')).toBe('Outlast 2 Full Game')
  })
})

describe('canaleYoutube', () => {
  it('lo scaffale è la sottocartella (un canale, una playlist); senza, «Video»', () => {
    expect(canaleYoutube({ cartella: 'Games' })).toBe('Games')
    expect(canaleYoutube({ cartella: null })).toBe('Video')
  })
})

describe('miniaturaDi', () => {
  it('la miniatura è l’immagine col nome del video, accanto', () => {
    const accanto = ['Outlast [abcdefghijk].mp4', 'Outlast [abcdefghijk].webp', 'Altro [zzzzzzzzzzz].jpg', 'Outlast [abcdefghijk].it.srt']
    expect(miniaturaDi('Outlast [abcdefghijk].mp4', accanto)).toBe('Outlast [abcdefghijk].webp')
    expect(miniaturaDi('Senza [yyyyyyyyyyy].mp4', accanto)).toBeNull()
  })
})
