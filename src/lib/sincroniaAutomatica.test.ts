import { describe, it, expect } from 'vitest'
import { energiaVoce, migliorSpostamento, voceDa, type Intervallo } from './sincroniaAutomatica'

// Un film finto: battute irregolari (come i dialoghi veri), e la voce che
// arriva `ritardo` secondi dopo le battute del file.
function film(ritardo: number, seme = 7) {
  let x = seme
  const caso = () => ((x = (x * 16807) % 2147483647) / 2147483647)
  const battute: Intervallo[] = []
  let t = 5
  while (t < 110) {
    const durata = 1 + caso() * 3
    battute.push({ inizio: t, fine: t + durata })
    t += durata + 0.5 + caso() * 4
  }
  const campioni = []
  for (let s = 0; s < 120; s += 0.05) {
    const parla = battute.some((b) => s - ritardo >= b.inizio && s - ritardo < b.fine)
    campioni.push({ t: s, energia: (parla ? 10 : 1) + caso() })
  }
  return { battute, campioni }
}

describe('voceDa', () => {
  it('si parla sopra la mediana dell’energia', () => {
    expect(voceDa([{ t: 0, energia: 1 }, { t: 1, energia: 9 }, { t: 2, energia: 2 }, { t: 3, energia: 8 }]).map((v) => v.parla)).toEqual([false, true, false, true])
    expect(voceDa([])).toEqual([])
  })
})

describe('energiaVoce', () => {
  it('somma la potenza nella banda della voce, non fuori', () => {
    // 48 kHz, FFT da 2048: circa 23 Hz per banda. Voce solo a 1 kHz.
    const db = new Float32Array(1024).fill(-100)
    db[43] = 0
    expect(energiaVoce(db, 48000, 2048)).toBeCloseTo(1, 1)
    const grave = new Float32Array(1024).fill(-100)
    grave[2] = 0 // 47 Hz: musica, non voce
    expect(energiaVoce(grave, 48000, 2048)).toBeLessThan(0.01)
  })
})

describe('migliorSpostamento', () => {
  it('trova il ritardo della voce sulle battute, a passi di un quarto di secondo', () => {
    for (const ritardo of [2.5, -4, 0, 7.75]) {
      const { battute, campioni } = film(ritardo)
      expect(migliorSpostamento(voceDa(campioni), battute)).toEqual({ spostamento: ritardo, sicuro: true })
    }
  })

  it('con audio che non c’entra non è sicuro, e non sposta a caso', () => {
    const { battute } = film(0)
    let x = 3
    const rumore = Array.from({ length: 2400 }, (_, i) => ({ t: i * 0.05, energia: (x = (x * 16807) % 2147483647) / 2147483647 }))
    expect(migliorSpostamento(voceDa(rumore), battute).sicuro).toBe(false)
  })

  it('con troppo poco da ascoltare o troppe poche battute non decide', () => {
    const { battute, campioni } = film(1)
    expect(migliorSpostamento(voceDa(campioni.slice(0, 50)), battute).sicuro).toBe(false)
    expect(migliorSpostamento(voceDa(campioni), battute.slice(0, 3)).sicuro).toBe(false)
  })
})
