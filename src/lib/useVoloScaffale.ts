import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { postoSulloScaffale, voloVerso, type Rettangolo, type Volo } from './postoSulloScaffale'

// La custodia presa dallo scaffale ci vola dal suo posto, e rimessa a posto ci
// torna (vedi postoSulloScaffale.ts). Nel frattempo il posto resta vuoto: la
// copertina sullo scaffale si nasconde e ricompare quando la custodia si posa.
//
// `scatola` è il riquadro della custodia chiusa, senza trasformazioni (quelle
// dell'animazione falserebbero la misura): orizzontale è largo due custodie,
// con quella chiusa al centro.
export function useVoloScaffale(id: string, scatola: RefObject<HTMLElement>, L: number, A: number, verticale: boolean) {
  const posto = useRef<HTMLElement | null>(null)
  const [andata, setAndata] = useState<Volo | null>(null)

  const custodiaChiusa = useCallback((): Rettangolo | null => {
    const r = scatola.current?.getBoundingClientRect()
    if (!r || r.width === 0) return null
    return { left: verticale ? r.left : r.left + L / 2, top: r.top, width: L, height: A }
  }, [scatola, L, A, verticale])

  const verso = useCallback((): Volo | null => {
    const da = custodiaChiusa()
    const a = posto.current?.getBoundingClientRect()
    return da && a && a.width > 0 ? voloVerso(da, a) : null
  }, [custodiaChiusa])

  // Prima del primo fotogramma: la custodia parte già dal suo posto.
  useLayoutEffect(() => {
    const el = postoSulloScaffale(id)
    posto.current = el
    if (!el) return
    setAndata(verso())
    el.style.visibility = 'hidden'
    return () => {
      el.style.visibility = ''
    }
    // Una volta sola: la custodia in mano è sempre la stessa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Il volo di ritorno, misurato quando parte: la custodia è già richiusa.
  return { andata, ritorno: verso }
}

// Le misure del volo come variabili CSS, per le animazioni in index.css.
export function variabiliVolo(v: Volo | null): Record<string, string> {
  return v ? { '--dx': `${v.dx}px`, '--dy': `${v.dy}px`, '--s': String(v.s) } : {}
}
