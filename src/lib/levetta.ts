import type { Comandi } from './negozio'

// La levetta per camminare col dito, sul telefono e sul tablet: in su si va
// avanti, in giù indietro, di lato si gira. Quanto la si spinge, tanto si va
// veloci; spinta fino in fondo si corre. Il pomello non esce dal cerchio.

export const RAGGIO = 44 // pixel: quanto si sposta il pomello dal centro
// Sotto questa spinta non si muove niente: un dito appoggiato trema sempre un po'.
export const ZONA_MORTA = 0.15
const CORSA = 0.95

export function comandiDaLevetta(dx: number, dy: number, raggio = RAGGIO): { comandi: Comandi; x: number; y: number } {
  const distanza = Math.hypot(dx, dy)
  const scala = distanza > raggio ? raggio / distanza : 1
  const x = dx * scala
  const y = dy * scala
  const forza = Math.min(1, distanza / raggio)
  if (forza < ZONA_MORTA) return { comandi: { avanti: 0, lato: 0, gira: 0 }, x, y }
  // Oltre la zona morta la spinta riparte da zero, senza scatto.
  const fattore = (forza - ZONA_MORTA) / (1 - ZONA_MORTA) / forza
  const pulito = (v: number) => Math.round(v * fattore * 1000) / 1000 + 0 // + 0: niente «-0»
  return { comandi: { avanti: pulito(-y / raggio), lato: 0, gira: pulito(x / raggio), corsa: forza >= CORSA }, x, y }
}
