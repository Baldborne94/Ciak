import { describe, it, expect } from 'vitest'
import { leggiNome, trovaCopertina } from './copertina-gioco'

describe('leggiNome', () => {
  it('un nome di gioco sì, il resto no', () => {
    expect(leggiNome({ nome: ' SILENT HILL F ' })).toBe('SILENT HILL F')
    expect(leggiNome({ nome: 'Star Wars: Outlaws' })).toBe('Star Wars: Outlaws')
    expect(leggiNome({ nome: '../../etc/passwd' })).toBeNull()
    expect(leggiNome({ nome: 'x'.repeat(101) })).toBeNull()
    expect(leggiNome({})).toBeNull()
  })
})

describe('trovaCopertina', () => {
  it('cerca il gioco, poi ne prende la copertina verticale più votata', async () => {
    const chieste: string[] = []
    const trovata = await trovaCopertina('SILENT HILL F', async (url) => {
      chieste.push(url)
      if (url.includes('/search/autocomplete/')) return { success: true, data: [{ id: 7, name: 'Silent Hill f' }] }
      return { success: true, data: [{ url: 'https://cdn2.steamgriddb.com/grid/sh.png', width: 600, height: 900, score: 3 }] }
    })
    expect(trovata).toEqual({ url: 'https://cdn2.steamgriddb.com/grid/sh.png', gioco: 'Silent Hill f' })
    expect(chieste[0]).toBe('https://www.steamgriddb.com/api/v2/search/autocomplete/SILENT%20HILL%20F')
    expect(chieste[1]).toContain('/grids/game/7?dimensions=600x900')
  })

  it('se il nome com’è non trova niente, prova le varianti (il numero romano)', async () => {
    const trovata = await trovaCopertina('FINAL FANTASY 16', async (url) => {
      if (url.endsWith('FINAL%20FANTASY%2016')) return { success: true, data: [{ id: 1, name: 'Final Fantasy VII' }] }
      if (url.endsWith('FINAL%20FANTASY%20XVI')) return { success: true, data: [{ id: 2, name: 'FINAL FANTASY XVI' }] }
      return { success: true, data: [{ url: 'https://cdn/ff16.png', width: 600, height: 900 }] }
    })
    expect(trovata?.gioco).toBe('FINAL FANTASY XVI')
  })

  it('nessun gioco giusto, nessuna copertina', async () => {
    expect(await trovaCopertina('UN GIOCO CHE NON ESISTE', async () => ({ success: true, data: [] }))).toBeNull()
  })

  it('dal «Remake» si prende il gioco più recente col nome uguale, non l’originale', async () => {
    const trovata = await trovaCopertina('SILENT HILL 2 REMAKE', async (url) => {
      if (url.endsWith('SILENT%20HILL%202%20REMAKE')) return { success: true, data: [] }
      if (url.endsWith('SILENT%20HILL%202')) {
        return { success: true, data: [{ id: 1, name: 'Silent Hill 2', release_date: 999_302_400 }, { id: 2, name: 'SILENT HILL 2', release_date: 1_728_000_000 }] }
      }
      return { success: true, data: [{ url: url.includes('/game/2') ? 'https://cdn/remake.png' : 'https://cdn/2001.png', width: 600, height: 900 }] }
    })
    expect(trovata?.url).toBe('https://cdn/remake.png')
  })

  it('le copertine verticali di tutte le misure, non solo 600×900', async () => {
    const chieste: string[] = []
    await trovaCopertina('LUTO', async (url) => {
      chieste.push(url)
      return url.includes('autocomplete') ? { success: true, data: [{ id: 9, name: 'Luto' }] } : { success: true, data: [] }
    })
    expect(chieste[1]).toContain('dimensions=600x900,342x482,660x930')
  })
})
