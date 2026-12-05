import { MISURE, type Pianta, type Posa } from './negozio'

// Quali moduli della Cineteca si possono vedere da dove si è. Gli altri si
// fanno trasparenti (vedi useCamminata): restano pulsanti veri, che si
// raggiungono con Tab e si trovano per nome, ma il browser non li disegna e
// non li tiene nella memoria grafica. Disegnati tutti, con una videoteca
// vera, la memoria finiva: le custodie lampeggiavano e la sala scattava.
//
// Si nasconde solo ciò che di sicuro non si vede, con margini larghi: un
// modulo che compare in ritardo girandosi si noterebbe più di uno in più.

// Vicini si vedono sempre: girandosi su sé stessi entrano nella vista prima
// che il controllo successivo li accenda.
export const SEMPRE_VICINO = 700
// Oltre, una copertina è di pochi pixel: dall'ingresso si vede comunque il
// fondo della corsia (ingresso + quattro moduli sono circa 2100).
export const LONTANO = 2800
// Mezzo angolo di vista largo: lo schermo ne mostra circa 45° per parte.
export const MEZZA_VISTA = (75 * Math.PI) / 180

// Un arredo (un espositore, un quadro, un cartello, la sala cinema) è in vista
// con le stesse regole di un modulo, senza le gondole né il verso: si vede da
// più lati, e sta quasi tutto fuori dalle corsie. `raggio` è quanto si
// allarga attorno al suo centro. Lasciati sempre accesi, all'ingresso si
// prendevano un terzo della memoria grafica anche stando in fondo a una corsia.
export interface Arredo3D {
  x: number
  z: number
  raggio: number
}

export function arredoInVista(posa: Posa, a: Arredo3D): boolean {
  const dx = a.x - posa.x
  const dz = a.z - posa.z
  const distanza = Math.hypot(dx, dz)
  if (distanza <= SEMPRE_VICINO + a.raggio) return true
  if (distanza - a.raggio > LONTANO) return false
  const avanti = { x: Math.sin(posa.direzione), z: -Math.cos(posa.direzione) }
  const coseno = (dx * avanti.x + dz * avanti.z) / distanza
  const angolo = Math.acos(Math.max(-1, Math.min(1, coseno)))
  return angolo <= MEZZA_VISTA + Math.atan2(a.raggio, distanza)
}

// Gli attributi che lo dichiarano a useCamminata, che lo fa trasparente quando
// non si vede (come i moduli, `data-modulo`).
export const ATTRIBUTO_ARREDO = 'data-in-vista'
export function arredo3D(x: number, z: number, raggio: number): Record<string, string> {
  return { [ATTRIBUTO_ARREDO]: `${Math.round(x)} ${Math.round(z)} ${Math.round(raggio)}` }
}
export function leggiArredo3D(valore: string | null): Arredo3D | null {
  const [x, z, raggio] = (valore ?? '').split(' ').map(Number)
  return [x, z, raggio].every(Number.isFinite) ? { x, z, raggio } : null
}

export function moduliInVista(posa: Posa, pianta: Pick<Pianta, 'moduli' | 'gondole'>): Set<string> {
  const z0 = Math.min(...pianta.gondole.map((g) => g.z0))
  const z1 = Math.max(...pianta.gondole.map((g) => g.z1))
  // In mezzo alle gondole, più alte degli occhi, si vedono solo le due facce
  // della propria corsia: quelle delle altre corsie stanno dietro una gondola.
  const fraLeGondole = pianta.gondole.length > 0 && posa.z > z0 && posa.z < z1
  const avanti = { x: Math.sin(posa.direzione), z: -Math.cos(posa.direzione) }
  const visti = new Set<string>()
  for (const m of pianta.moduli) {
    const davanti = (posa.x - m.x) * m.verso
    // Una faccia si vede solo dal suo lato: dall'altro c'è la schiena della gondola.
    if (davanti <= 0) continue
    if (fraLeGondole && davanti > MISURE.corridoio + MISURE.profondita) continue
    const dx = m.x - posa.x
    const dz = m.z - posa.z
    const distanza = Math.hypot(dx, dz)
    if (distanza > LONTANO) continue
    if (distanza > SEMPRE_VICINO) {
      // Il modulo è largo: anche il centro fuori vista può avere un bordo dentro.
      const coseno = (dx * avanti.x + dz * avanti.z) / distanza
      const angolo = Math.acos(Math.max(-1, Math.min(1, coseno)))
      const mezzoModulo = Math.atan2(MISURE.colonne * MISURE.passo, distanza)
      if (angolo > MEZZA_VISTA + mezzoModulo) continue
    }
    visti.add(m.chiave)
  }
  return visti
}
