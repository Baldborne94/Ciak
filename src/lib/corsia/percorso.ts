export interface Passaggio {
  indice: number
  nomi: string[]
  totale: number
  cambia: (pagina: number) => void
}

export function cammina(x: number, z: number, dx: number, dz: number, indice: number, totale: number) {
  // L'atrio corre dietro alle testate degli scaffali. Evitiamo di tagliare gli angoli.
  const limite = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max))
  const fondo = limite(z + dz, Math.abs(x) > 0.92 ? 4.12 : -6.14, 5.72)
  const atrio = fondo >= 4.12
  const lato = limite(x + dx, atrio && indice > 0 ? -2.25 : -0.92, atrio && indice + 1 < totale ? 2.25 : 0.92)
  const cambio = Math.abs(lato) >= 2.25 ? Math.sign(lato) : 0
  return { x: cambio ? -cambio * 0.72 : lato, z: fondo, pagina: indice + cambio }
}

export function postoSala(t: number, posto: number) {
  const curva = (n: number) => {
    const a = Math.max(0, Math.min(1, n))
    return a * a * (3 - 2 * a)
  }
  const seduta = curva((t - 0.85) / 1.25)
  return {
    x: posto * 0.88 + 0.78 * (1 - seduta),
    y: 0.22 + 0.64 * (1 - seduta),
    z: 6.1 + 2.6 * (1 - curva(t / 1.75)),
    luci: 1 - curva((t - 0.25) / 1.7),
  }
}
