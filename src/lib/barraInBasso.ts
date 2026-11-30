// La barra in basso del telefono e del tablet (BarraInBasso): le cinque
// destinazioni di tutti i giorni a portata di pollice. Prima tutto stava nel
// «☰ Menu» in alto: due tocchi per ogni cambio di pagina, nell'angolo più
// lontano dal pollice, e nell'app installata nemmeno il tasto indietro del
// browser.

export const EVENTO_APRI_MENU = 'ciak:apri-menu'

export interface VoceBarra {
  to: string
  etichetta: string
  icona: string
  // Quando la voce è quella della pagina aperta.
  attiva: (percorso: string) => boolean
}

const inizia = (percorso: string, ...prefissi: string[]) => prefissi.some((p) => percorso === p || percorso.startsWith(`${p}/`))

export const VOCI_BARRA: VoceBarra[] = [
  { to: '/', etichetta: 'Sala', icona: '🏠', attiva: (p) => p === '/' },
  { to: '/search', etichetta: 'Cerca', icona: '🔎', attiva: (p) => inizia(p, '/search', '/explore', '/genre', '/person', '/studio', '/collection') },
  { to: '/streaming', etichetta: 'Videoteca', icona: '🎬', attiva: (p) => inizia(p, '/streaming') },
  { to: '/lists/watchlist', etichetta: 'Liste', icona: '📋', attiva: (p) => inizia(p, '/lists', '/diario', '/favorites', '/liste') },
]

// Dove la barra non c'è: il lettore (lo schermo è del film) e la Cineteca,
// che sta a tutto schermo e ha i suoi comandi.
export function barraNascosta(percorso: string): boolean {
  if (inizia(percorso, '/streaming/cineteca', '/streaming/negozio')) return true
  const m = /^\/streaming\/([^/]+)$/.exec(percorso)
  return !!m && !['salute', 'valigia', 'anno', 'dialoghi'].includes(m[1])
}
