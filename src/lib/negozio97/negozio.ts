import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { atlante } from '../corsia/atlante'
import { cella } from '../corsia/scaffale'
import { colori, supporti } from '../corsia/formati'
import { libera } from '../corsia/visione'
import type { FilmCorsia } from '../corsia/catalogo'
import { logFailure } from '../logFailure'
import { ambiente, ripiani } from './ambiente'
import { centro, indiceZona, profili, prossimaZona, type Progetto } from './pianta'

export function negozio(
  scena: T.Scene,
  progetto: Progetto,
  film: FilmCorsia[] | undefined,
  foto: T.Texture,
  limite: number,
  ridisegna: () => void,
) {
  const { zone, profilo } = progetto
  const { profondita, hd } = profili[profilo]
  const illumina = ambiente(scena, progetto)
  const attivi = new Map<number, ReturnType<typeof monta>>()
  const bersagli: T.Mesh[] = []
  const avvio = performance.now()
  const ridotto = matchMedia('(prefers-reduced-motion: reduce)').matches
  let timer = 0,
    chiuso = false
  function monta(i: number) {
    const gruppo = new T.Scene()
    gruppo.position.z = centro(i)
    scena.add(gruppo)
    const { nome, posti } = zone[i]
    const lampade = ripiani(gruppo, nome, posti.length)
    const raccolta = film
      ? atlante(
          posti.map((n) => film[n]),
          limite,
          ridisegna,
          true,
          { parallele: 2, intervallo: 300 },
        )
      : undefined
    const mappa = raccolta?.texture ?? foto.clone()
    const gusci = new T.InstancedMesh(
      new RoundedBoxGeometry(1, 1, 1, 1, 0.045),
      new T.MeshStandardMaterial({ roughness: 0.27 }),
      posti.length,
    )
    const fronte = new T.MeshPhysicalMaterial({
      map: mappa,
      roughness: 0.48,
      clearcoat: profilo === 'Prestazioni' ? 0 : 0.85,
      clearcoatRoughness: 0.23,
    })
    const dettagli: { n: number; matrice: T.Matrix4; pos: T.Vector3 }[] = []
    const colonne = Math.min(12, Math.ceil(posti.length / 2))
    const facce = posti.map((n, j) => {
      const s = j % 2 ? 1 : -1,
        k = Math.floor(j / 2)
      const f = film?.[n],
        supporto = f?.supporto ?? supporti[n % 3]
      const h = supporto === 'Blu-ray' ? 0.234 : supporto === 'DVD' ? 0.25 : 0.264
      const spessore = f?.cofanetto ? 0.095 : supporto === 'VHS' ? 0.047 : 0.027
      const y = 1.625 - 0.32 * Math.floor(k / 12) + h / 2
      const z = ((colonne - 1) / 2 - (k % 12)) * 0.195
      const giro = new T.Quaternion().setFromEuler(
        new T.Euler(-0.065, (-s * Math.PI) / 2, Math.sin(j * 19) * 0.019, 'YXZ'),
      )
      const p = new T.Vector3(s * 1.505, y, z)
      gusci.setMatrixAt(j, new T.Matrix4().compose(p, giro, new T.Vector3(0.174, h, spessore)))
      gusci.setColorAt(j, new T.Color(colori[supporto]))
      p.add(new T.Vector3(0, 0, spessore / 2 + 0.001).applyQuaternion(giro))
      const matrice = new T.Matrix4().compose(p, giro, new T.Vector3(0.162, h - 0.016, 1))
      dettagli.push({ n, matrice, pos: p.clone().add(gruppo.position) })
      const geo = new T.PlaneGeometry()
      const uv = geo.getAttribute('uv')
      const taglio = cella(mappa, film ? j : n, !!film, supporto !== 'VHS')
      for (let v = 0; v < 4; v++)
        uv.setXY(
          v,
          taglio.offset.x + uv.getX(v) * taglio.repeat.x,
          taglio.offset.y + uv.getY(v) * taglio.repeat.y,
        )
      taglio.dispose()
      return geo.applyMatrix4(matrice)
    })
    const stampe = new T.Mesh(mergeGeometries(facce), fronte)
    facce.forEach((f) => f.dispose())
    gruppo.add(gusci, stampe)
    gusci.userData.posti = posti
    bersagli.push(gusci)
    const alte = new Map<number, () => void>()
    const posizione = new T.Vector3(Infinity, 0, 0)
    const rotazione = new T.Quaternion()
    function avvicina(camera: T.PerspectiveCamera) {
      if (!hd || !film) return
      if (posizione.equals(camera.position) && rotazione.equals(camera.quaternion)) return
      posizione.copy(camera.position)
      rotazione.copy(camera.quaternion)
      if (Math.abs(camera.position.z - gruppo.position.z) > 2.7) {
        alte.forEach((rilascia) => rilascia())
        alte.clear()
        return
      }
      const vista = camera.getWorldDirection(new T.Vector3())
      const vicine = dettagli
        .map(({ pos }, j) => {
          const delta = pos.clone().sub(camera.position)
          return { j, d: delta.length(), angolo: delta.normalize().dot(vista) }
        })
        .filter((v) => v.d < 1.38 && v.angolo > 0.68)
        .sort((a, b) => a.d - b.d)
        .slice(0, hd)
      for (const [j, rilascia] of alte)
        if (!vicine.some((v) => v.j === j)) {
          rilascia()
          alte.delete(j)
        }
      for (const { j } of vicine) {
        const { n, matrice } = dettagli[j],
          url = film[n].hd
        if (!url || alte.has(j)) continue
        const img = new Image()
        let piano: T.Mesh<T.PlaneGeometry, T.MeshPhysicalMaterial> | undefined
        alte.set(j, () => {
          img.onload = img.onerror = null
          img.removeAttribute('src')
          if (piano) {
            gruppo.remove(piano)
            piano.geometry.dispose()
            piano.material.map?.dispose()
            piano.material.dispose()
          }
        })
        img.crossOrigin = 'anonymous'
        img.onload = () => {
          const mat = fronte.clone()
          mat.map = new T.Texture(img)
          mat.map.colorSpace = T.SRGBColorSpace
          mat.map.needsUpdate = true
          mat.polygonOffset = true
          mat.polygonOffsetFactor = -1
          mat.polygonOffsetUnits = -1
          piano = new T.Mesh(new T.PlaneGeometry(), mat)
          piano.applyMatrix4(matrice)
          gruppo.add(piano)
          ridisegna()
        }
        img.onerror = () => logFailure('Locandina HD del negozio')(new Error('Immagine non disponibile'))
        img.src = url
      }
    }
    return {
      lampade,
      avvicina,
      mappa,
      chiudi() {
        alte.forEach((fn) => fn())
        bersagli.splice(bersagli.indexOf(gusci), 1)
        raccolta?.chiudi()
        scena.remove(gruppo)
        libera(gruppo)
      },
    }
  }
  let singola: ReturnType<typeof atlante> | undefined
  return {
    bersagli,
    selezione(n: number) {
      if (!film) return { texture: foto, n }
      for (const [i, b] of attivi) {
        const j = zone[i].posti.indexOf(n)
        if (j >= 0) return { texture: b.mappa, n: j }
      }
      singola?.chiudi()
      singola = atlante([film[n]], limite, () => {})
      return { texture: singola.texture, n: 0 }
    },
    aggiorna(camera: T.PerspectiveCamera) {
      const z = camera.position.z
      const indice = Math.min(zone.length - 1, indiceZona(z))
      const t = ridotto ? 2 : (performance.now() - avvio) / 1000
      for (const [i, b] of attivi)
        if (Math.abs(i - indice) > profondita) {
          b.chiudi()
          attivi.delete(i)
        }
      const prossimo = prossimaZona(indice, zone.length, profondita, attivi)
      if (prossimo !== undefined) attivi.set(prossimo, monta(prossimo))
      const altri = prossimaZona(indice, zone.length, profondita, attivi) !== undefined
      for (const [i, b] of attivi) {
        b.lampade.color.setScalar(
          0.18 + Math.min(1, Math.max(0, (t - Math.min(4, i) * 0.14) * 5)) * (0.89 + 0.08 * Math.sin(i * 17)),
        )
        b.avvicina(camera)
      }
      illumina(z, t)
      if ((altri || t < 1) && !timer && !chiuso)
        timer = window.setTimeout(() => {
          timer = 0
          ridisegna()
        }, 50)
    },
    chiudi() {
      chiuso = true
      clearTimeout(timer)
      singola?.chiudi()
      attivi.forEach((b) => b.chiudi())
      attivi.clear()
    },
  }
}
