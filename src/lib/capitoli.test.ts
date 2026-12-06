import { describe, it, expect } from 'vitest'
import { capitoloAl, capitoliDa } from './capitoli'

const c = (secondi: number, Name?: string) => ({ StartPositionTicks: secondi * 10_000_000, Name })

describe('capitoliDa', () => {
  it('i capitoli veri, in secondi e in ordine; uno senza nome prende il suo numero', () => {
    expect(capitoliDa([c(600, 'La battaglia'), c(0, 'Apertura'), c(1500)])).toEqual([
      { inizio: 0, nome: 'Apertura' },
      { inizio: 600, nome: 'La battaglia' },
      { inizio: 1500, nome: 'Capitolo 3' },
    ])
  })

  it('quelli che Jellyfin inventa ogni cinque minuti («Chapter 1»…) no: non dicono niente', () => {
    expect(capitoliDa([c(0, 'Chapter 1'), c(300, 'Chapter 2'), c(600, 'Chapter 3')])).toEqual([])
    expect(capitoliDa([c(0, 'Capitolo 1'), c(300, '02')])).toEqual([])
  })

  it('nemmeno quelli che portano solo l’ora d’inizio (MakeMKV, mkvmerge) o un «Ch. 3»: tacche che non dicono niente', () => {
    expect(capitoliDa([c(0, '00:00:00.000'), c(312, '00:05:12.000'), c(700, '00:11:40.125')])).toEqual([])
    expect(capitoliDa([c(0, '0:00'), c(312, '5:12')])).toEqual([])
    expect(capitoliDa([c(0, 'Ch. 1'), c(312, 'Ch. 2'), c(700, 'Chapter 03')])).toEqual([])
  })

  it('i capitoli di YouTube (yt-dlp --embed-chapters) sì: hanno un nome', () => {
    expect(capitoliDa([c(0, 'Intro'), c(95, 'Chapter 1: The Swamp'), c(1800, 'Boss: Val')]).map((x) => x.nome)).toEqual(['Intro', 'Chapter 1: The Swamp', 'Boss: Val'])
  })

  it('uno solo, nessuno o doppioni allo stesso punto non fanno una barra di capitoli', () => {
    expect(capitoliDa([c(0, 'Tutto il film')])).toEqual([])
    expect(capitoliDa(undefined)).toEqual([])
    expect(capitoliDa([c(0, 'A'), c(0.2, 'A bis'), c(60, 'B')]).map((x) => x.nome)).toEqual(['A', 'B'])
  })
})

describe('capitoloAl', () => {
  const capitoli = capitoliDa([c(0, 'Apertura'), c(600, 'La battaglia')])
  it('il capitolo in cui cade il secondo', () => {
    expect(capitoloAl(capitoli, 0)?.nome).toBe('Apertura')
    expect(capitoloAl(capitoli, 599)?.nome).toBe('Apertura')
    expect(capitoloAl(capitoli, 600)?.nome).toBe('La battaglia')
    expect(capitoloAl([], 10)).toBeNull()
  })
})
