import { expect, it, vi } from 'vitest'
import * as T from 'three'
import { allestisci, titoli } from './scena'

vi.mock('./materiali', () => ({
  superficie: () => new T.Texture(),
  insegna: () => new T.Texture(),
  alone: () => new T.Texture(),
}))

it('raggruppa le VHS per copertina e tiene manifesti e televisore fuori dalla selezione', () => {
  const scena = new T.Scene()
  const vhs = allestisci(scena, new T.Texture())
  expect(vhs).toHaveLength(titoli.length)
  expect(vhs.reduce((n, m) => n + m.count, 0)).toBe(720)
  scena.updateMatrixWorld()
  const raggio = new T.Raycaster(new T.Vector3(0, 1.6, 2.52), new T.Vector3(0, 0, -1))
  expect(raggio.intersectObjects(vhs)).toHaveLength(0)
  for (const x of [-1, 1]) {
    raggio.set(new T.Vector3(0, 1.6, 2.49), new T.Vector3(x, 0, 0))
    const [colpo] = raggio.intersectObjects(vhs)
    expect(titoli[Number(colpo.object.name)]).toBeTruthy()
  }
})

it.each([1, 31, 720])('associa le %i VHS reali alle celle corrette anche con una fila incompleta', (totale) => {
  const [vhs] = allestisci(new T.Scene(), new T.Texture(), { texture: new T.Texture(), totale })
  const posti: number[] = vhs.userData.posti
  expect(vhs.count).toBe(totale)
  expect([...posti].sort((a, b) => a - b)).toEqual(Array.from({ length: totale }, (_, i) => i))
  const uv = vhs.geometry.getAttribute('casella')
  posti.forEach((n, i) => {
    expect(uv.getX(i)).toBe(n % 30)
    expect(uv.getY(i)).toBe(Math.ceil(totale / 30) - 1 - Math.floor(n / 30))
  })
})
