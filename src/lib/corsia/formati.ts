export const supporti = ['VHS', 'DVD', 'Blu-ray'] as const
export type Supporto = (typeof supporti)[number]
export function ritaglio(r: number, righe: number) {
  return { y: 1 - (r + 0.98) / righe, h: 0.96 / righe }
}
// Le soglie sono una scelta scenografica, non metadati del file.
export function formato(nome: string, anno?: number): Supporto {
  const etichetta = nome
    .replace(/_/g, ' ')
    .match(/\b(vhs|dvd|blu[ .-]?ray|bd|br)(?:[ .-]?(?:rip|remux|scr|mux|r|5|9|25|50|66|100))?\b/i)?.[1]
    ?.toLowerCase()
  if (etichetta) return etichetta === 'vhs' ? 'VHS' : etichetta === 'dvd' ? 'DVD' : 'Blu-ray'
  return !anno || anno < 1997 ? 'VHS' : anno < 2006 ? 'DVD' : 'Blu-ray'
}
export function inventario(id: string) {
  let numero = 0
  for (const c of id) numero = (Math.imul(numero, 31) + c.charCodeAt(0)) >>> 0
  return 'CV-' + numero.toString(36).toUpperCase().padStart(6, '0')
}

export const colori: Record<Supporto, string> = { VHS: '#241f25', DVD: '#41424d', 'Blu-ray': '#0857bc' }
