// Come entra una pagina nuova (Layout): un passaggio breve dice «sei arrivato
// altrove» senza lo stacco secco. Non tutte le pagine lo reggono allo stesso modo.

export type Passaggio = 'scorre' | 'dissolve' | 'nessuno'

// Le pagine sotto /streaming che NON sono il lettore: tutto il resto,
// `/streaming/:fileId`, è un video. Le tiene allineate a App.tsx un test.
export const PAGINE_STREAMING = new Set(['cineteca', 'negozio', 'salute', 'valigia', 'anno', 'dialoghi'])

export function eLettore(pathname: string): boolean {
  const m = /^\/streaming\/([^/]+)\/?$/.exec(pathname)
  return m !== null && !PAGINE_STREAMING.has(m[1])
}

export function passaggioPer(pathname: string): Passaggio {
  // Il lettore ha già il suo ingresso (il buio della sala dalla Cineteca) e
  // chiede lo schermo intero appena montato: una dissolvenza sopra farebbe
  // lampeggiare il nero. E la modalità cinema è `position: fixed`.
  if (eLettore(pathname)) return 'nessuno'
  // La Cineteca misura il suo contenitore e mette la sala in 3D: uno
  // spostamento dell'antenato, anche di pochi pixel, sfaserebbe le misure e
  // i piani fissi. Lì solo l'opacità.
  if (/^\/streaming\/(cineteca|negozio)\/?$/.test(pathname)) return 'dissolve'
  return 'scorre'
}

export function classePassaggio(pathname: string): string | undefined {
  const p = passaggioPer(pathname)
  return p === 'nessuno' ? undefined : `pagina-${p}`
}
