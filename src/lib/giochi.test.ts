import { describe, it, expect } from 'vitest'
import { giocoDaTitolo, sceltaCopertina, sceltaGioco, variantiNome } from './giochi'

describe('giocoDaTitolo', () => {
  it('il nome del gioco dai titoli veri dei walkthrough', () => {
    const casi: [string, string][] = [
      ['SILENT HILL F Gameplay Walkthrough FULL GAME 100% [4K 60FPS PS5] - No Commentary', 'SILENT HILL F'],
      ['DEATH STRANDING 2 Gameplay Walkthrough FULL GAME [4K 60FPS PS5 PRO] - No Commentary', 'DEATH STRANDING 2'],
      ['FINAL FANTASY 16 Gameplay Walkthrough Part 1 FULL GAME [PS5] - No Commentary', 'FINAL FANTASY 16'],
      ['LUTO | FULL GAME MOVIE | 4K/60fps | Longplay Walkthrough Gameplay No Commentary', 'LUTO'],
      ['Outlast 2: Full Game Walkthrough (4K 60fps)', 'Outlast 2'],
      ['RESONANCE A PLAGUE TALE LEGACY Gameplay Walkthrough FULL GAME [4K 60FPS PC ULTRA] - No Commentary', 'RESONANCE A PLAGUE TALE LEGACY'],
      ['SILENT HILL 2 REMAKE Gameplay Walkthrough FULL GAME [PS5 4K 60FPS] - No Commentary', 'SILENT HILL 2 REMAKE'],
      ['Star Wars: Outlaws Walkthrough Part 1', 'Star Wars: Outlaws'],
    ]
    for (const [titolo, gioco] of casi) expect(giocoDaTitolo(titolo)).toBe(gioco)
  })

  it('un video che non dice di essere un gioco non lo è: niente copertine a caso', () => {
    expect(giocoDaTitolo('Rick Astley - Never Gonna Give You Up')).toBeNull()
    expect(giocoDaTitolo('Vlog dal Giappone parte 3')).toBeNull()
  })
})

describe('variantiNome', () => {
  it('com’è, senza l’edizione, e col numero romano', () => {
    expect(variantiNome('SILENT HILL 2 REMAKE')).toEqual(['SILENT HILL 2 REMAKE', 'SILENT HILL 2', 'SILENT HILL II'])
    expect(variantiNome('FINAL FANTASY 16')).toEqual(['FINAL FANTASY 16', 'FINAL FANTASY XVI'])
    expect(variantiNome('SCORN')).toEqual(['SCORN'])
  })
})

describe('sceltaGioco', () => {
  const r = (id: number, name: string) => ({ id, name })

  it('il nome uguale, senza badare a maiuscole e punteggiatura', () => {
    expect(sceltaGioco([r(1, 'Resonance: A Plague Tale Requiem'), r(2, 'Resonance: A Plague Tale Legacy')], 'RESONANCE A PLAGUE TALE LEGACY')?.id).toBe(2)
  })

  it('se no il più lungo contenuto nel nome, poi il più corto che lo contiene', () => {
    expect(sceltaGioco([r(1, 'Silent Hill'), r(2, 'Silent Hill 2')], 'SILENT HILL 2 REMAKE')?.id).toBe(2)
    expect(sceltaGioco([r(3, 'Death Stranding 2: On the Beach'), r(4, 'Death Stranding 2: On the Beach Deluxe')], 'DEATH STRANDING 2')?.id).toBe(3)
  })

  it('un gioco diverso no: meglio nessuna copertina', () => {
    expect(sceltaGioco([r(1, 'Final Fantasy VII')], 'FINAL FANTASY 16')).toBeNull()
    expect(sceltaGioco([], 'SCORN')).toBeNull()
  })
})

describe('sceltaCopertina', () => {
  it('verticale, senza scherzi, la più votata', () => {
    expect(
      sceltaCopertina([
        { url: 'orizzontale', width: 920, height: 430, score: 99 },
        { url: 'scherzo', width: 600, height: 900, score: 50, humor: true },
        { url: 'buona', width: 600, height: 900, score: 10 },
        { url: 'migliore', width: 600, height: 900, score: 20 },
      ]),
    ).toBe('migliore')
    expect(sceltaCopertina([])).toBeNull()
  })
})
