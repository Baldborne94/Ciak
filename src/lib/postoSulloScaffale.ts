// Il posto di una custodia sullo scaffale, per prenderla da lì e rimettercela.
// Prima arrivava in mano da un punto qualunque e, rimessa a posto, svaniva a
// mezz'aria: sembrava che sparisse, non che tornasse sullo scaffale. Ora vola
// dal suo posto alla mano e dalla mano al suo posto, che nel frattempo resta
// vuoto.

export interface Rettangolo {
  left: number
  top: number
  width: number
  height: number
}

// Il volo da un rettangolo all'altro: lo spostamento dei centri e quanto
// rimpicciolire (la custodia in mano è grande quanto lo schermo, sullo
// scaffale qualche decina di pixel).
export interface Volo {
  dx: number
  dy: number
  s: number
}

export function voloVerso(da: Rettangolo, a: Rettangolo): Volo {
  return {
    dx: Math.round(a.left + a.width / 2 - (da.left + da.width / 2)),
    dy: Math.round(a.top + a.height / 2 - (da.top + da.height / 2)),
    s: da.width > 0 ? Number((a.width / da.width).toFixed(4)) : 1,
  }
}

// Fra i posti di una custodia (un titolo a metà sta anche all'ingresso, su
// «Continua a guardare») quello che si vede, il più vicino al centro dello
// schermo: è quello davanti a cui si sta. Null se nessuno si vede.
export function piuVicinoAlCentro(posti: Rettangolo[], larghezza: number, altezza: number): number | null {
  let migliore: number | null = null
  let distanza = Infinity
  posti.forEach((r, i) => {
    const visibile = r.width > 2 && r.height > 2 && r.left + r.width > 0 && r.top + r.height > 0 && r.left < larghezza && r.top < altezza
    if (!visibile) return
    const d = Math.hypot(r.left + r.width / 2 - larghezza / 2, r.top + r.height / 2 - altezza / 2)
    if (d < distanza) {
      distanza = d
      migliore = i
    }
  })
  return migliore
}

// L'attributo che ogni copertina sullo scaffale porta col suo id.
export const ATTRIBUTO_POSTO = 'data-custodia-id'

export function postoSulloScaffale(id: string): HTMLElement | null {
  if (typeof document === 'undefined') return null
  const posti = [...document.querySelectorAll<HTMLElement>(`[${ATTRIBUTO_POSTO}]`)].filter((el) => el.getAttribute(ATTRIBUTO_POSTO) === id)
  const i = piuVicinoAlCentro(
    posti.map((el) => el.getBoundingClientRect()),
    window.innerWidth,
    window.innerHeight,
  )
  return i === null ? null : posti[i]
}

// «📍 Sullo scaffale»: la custodia al suo posto in un modulo (non quella
// sull'espositore da cui la si è presa) si alza e si cerchia per qualche
// secondo, come quella puntata dal mirino. Di colpo, senza animazione: una
// transizione porterebbe la custodia su un livello grafico suo, e lo scaffale
// ridisegnato lampeggerebbe (vedi CopertinaSulloScaffale).
export const INDICATA_MS = 4000
export function indicaSulloScaffale(modulo: string, id: string, radice: ParentNode = document): HTMLElement | null {
  const suo = [...radice.querySelectorAll<HTMLElement>('[data-modulo]')].find((m) => m.dataset.modulo === modulo)
  const custodia = suo ? [...suo.querySelectorAll<HTMLElement>(`[${ATTRIBUTO_POSTO}]`)].find((c) => c.getAttribute(ATTRIBUTO_POSTO) === id) : undefined
  if (!custodia) return null
  custodia.setAttribute('data-indicata', '')
  setTimeout(() => custodia.removeAttribute('data-indicata'), INDICATA_MS)
  return custodia
}
