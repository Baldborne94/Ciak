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

it.each([1, 31, 61, 83, 410, 720])(
  'associa le %i VHS reali alle celle corrette anche con una fila incompleta',
  (totale) => {
    const [vhs] = allestisci(new T.Scene(), new T.Texture(), { texture: new T.Texture(), totale })
    const posti: number[] = vhs.userData.posti
    expect(vhs.count).toBe(totale)
    expect([...posti].sort((a, b) => a - b)).toEqual(Array.from({ length: totale }, (_, i) => i))
    const uv = vhs.geometry.getAttribute('casella')
    posti.forEach((n, i) => {
      expect(uv.getX(i)).toBe(n % 30)
      expect(uv.getY(i)).toBe(Math.ceil(totale / 30) - 1 - Math.floor(n / 30))
    })
  },
)

it('un risultato singolo si può prendere al centro dello schermo', () => {
  const scena = new T.Scene()
  const facce = allestisci(scena, new T.Texture(), {
    texture: new T.Texture(),
    totale: 1,
    film: [{ supporto: 'Blu-ray' }],
  })
  scena.updateMatrixWorld()
  const raggio = new T.Raycaster(
    new T.Vector3(-0.89, 1.51, 2.982),
    new T.Vector3(-0.46, 0.065, 0).normalize(),
  )
  expect(raggio.intersectObjects(facce)).toHaveLength(1)
})

it('ogni faccia individua il guscio dello stesso supporto', () => {
  const scena = new T.Scene()
  const [facce] = allestisci(scena, new T.Texture(), {
    texture: new T.Texture(),
    totale: 3,
    film: [{ supporto: 'VHS' }, { supporto: 'DVD' }, { supporto: 'Blu-ray' }],
  })
  const gusci = scena.getObjectByName('gusci') as T.InstancedMesh
  const mat = new T.Matrix4()
  expect(gusci.count).toBe(3)
  for (let i = 0; i < 3; i++) {
    gusci.getMatrixAt(facce.userData.corpi[i], mat)
    expect(new T.Vector3().setFromMatrixScale(mat).y).toBeCloseTo(
      [0.252, 0.233, 0.211][facce.userData.posti[i]],
    )
  }
})
