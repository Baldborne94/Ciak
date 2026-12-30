import { expect, it } from 'vitest'
import { sequenza } from './visione'
it('prima estrae e allinea il nastro, poi lo inserisce e accende la sala', () => {
  expect(sequenza(0).estrazione).toBe(0)
  expect(sequenza(1.9)).toMatchObject({ estrazione: 1, avvicina: 1, inserisci: 0, sala: false })
  expect(sequenza(3.56)).toMatchObject({ inserisci: 1, buio: 0, sala: false })
  expect(sequenza(4.25)).toMatchObject({ buio: 1, sala: true, proiezione: 0 })
  expect(sequenza(6).proiezione).toBe(1)
})
