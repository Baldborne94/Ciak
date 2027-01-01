import { expect, test } from 'vitest'
import { cammina, postoSala } from './percorso'

test('si passa in entrambe le direzioni solo in atrio e senza attraversare i ripiani', () => {
  expect(cammina(0.91, 2, 0.08, 0, 0, 3)).toEqual({ x: 0.92, z: 2, pagina: 0 })
  expect(cammina(2.24, 5, 0.08, 0, 0, 3)).toEqual({ x: -0.72, z: 5, pagina: 1 })
  expect(cammina(-2.24, 5, -0.08, 0, 1, 3)).toEqual({ x: 0.72, z: 5, pagina: 0 })
  expect(cammina(1.6, 4.14, 0, -0.08, 0, 3).z).toBe(4.12)
  expect(cammina(0.91, 5, 0.08, 0, 2, 3).pagina).toBe(2)
  expect(cammina(-0.91, 5, -0.08, 0, 0, 3).pagina).toBe(0)
})
test('entrando in sala ci si siede al posto scelto mentre si abbassano le luci', () => {
  expect(postoSala(0, 0).luci).toBe(1)
  expect(postoSala(1, 0).luci).toBeLessThan(1)
  expect(postoSala(2.2, -1)).toEqual({ x: -0.88, y: 0.22, z: 6.1, luci: 0 })
  expect(postoSala(2.2, 1).x).toBe(0.88)
})
