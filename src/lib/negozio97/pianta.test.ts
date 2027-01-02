import { expect, it } from 'vitest'
import { cammino, centro, pianta, regolatore } from './pianta'
it('conserva gli indici tra ripiani, preferiti, novità e cofanetti', () => {
  const film = Array.from({ length: 125 }, (_, i) => ({
    id: String(i),
    titolo: 'Film',
    file: 'file',
    poster: null,
  }))
  const zone = pianta(
    [...film, { ...film[0], cofanetto: { tipo: 'Serie', dischi: [film[0]], selezione: 0 } }],
    (f) => f.id === '0',
    new Map([['55', 900]]),
  )
  expect(zone.map((z) => z.nome)).toEqual(['Nuovi arrivi', 'Preferiti', 'Cinema', 'Cinema', 'Serie TV'])
  expect(zone[0].posti).toEqual([55])
  expect(zone[1].posti).toEqual([0, 125])
  expect(zone.slice(2).flatMap((z) => z.posti)).toEqual(Array.from({ length: 126 }, (_, i) => i))
})
it('si attraversa la porta della sala solo al centro', () => {
  const z = centro(4) - 0.5
  expect(cammino(0.88, z, 0, -0.1, 4).z).toBe(z)
  expect(cammino(0, z, 0, -0.1, 4).z).toBeLessThan(z)
})
it('riduce e recupera la risoluzione senza scendere sotto la soglia del profilo', () => {
  const misura = regolatore('Bilanciato')
  for (let i = 0; i < 200; i++) misura(42)
  expect(misura(0)).toBe(0.72)
  for (let i = 0; i < 200; i++) misura(16)
  expect(misura(0)).toBe(1)
})
