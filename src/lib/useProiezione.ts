import { useCallback, useEffect, useRef, useState } from 'react'
import { COPIONE, DURATA_PROIEZIONE, faseDopo, inizioDi, numeroDelConto, type Fase } from './salaCinema'

// La regia della proiezione: segue il copione (salaCinema.ts) fase per fase.
// Quando si entra in sala chiama `inSala` (che porta lì la vista), alla fine
// `alFilm`, che apre il lettore. Chi ha chiesto meno animazioni va dritto al
// film: un rito di sei secondi non deve diventare un ostacolo.

export interface Proiezione<T> {
  cosa: T
  titolo: string
  fase: Fase
  numero: number | null
}

export function menoMovimento(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

// I momenti in cui qualcosa cambia sullo schermo: gli inizi delle fasi e i
// numeri del conto alla rovescia. Fra uno e l'altro non serve ridisegnare.
const PASSO_CONTO = COPIONE.find((p) => p.fase === 'conto')!.ms / 3
const MOMENTI = [...new Set([...COPIONE.map((p) => inizioDi(p.fase)), ...[1, 2].map((i) => inizioDi('conto') + i * PASSO_CONTO)])].sort((a, b) => a - b)

export function useProiezione<T>({ inSala, alFilm, allaPartenza }: { inSala: () => void; alFilm: (cosa: T) => void; allaPartenza?: () => void }) {
  const [proiezione, setProiezione] = useState<Proiezione<T> | null>(null)
  const timer = useRef<number[]>([])
  const chiamate = useRef({ inSala, alFilm, allaPartenza })
  chiamate.current = { inSala, alFilm, allaPartenza }

  const ferma = useCallback(() => {
    for (const t of timer.current) window.clearTimeout(t)
    timer.current = []
  }, [])
  useEffect(() => ferma, [ferma])

  const proietta = useCallback(
    (cosa: T, titolo: string) => {
      ferma()
      if (menoMovimento()) {
        chiamate.current.alFilm(cosa)
        return
      }
      const a = (ms: number) => setProiezione({ cosa, titolo, fase: faseDopo(ms) as Fase, numero: numeroDelConto(ms) })
      a(0)
      // Subito, mentre si fa buio: ci si gira verso la sala.
      chiamate.current.allaPartenza?.()
      for (const ms of MOMENTI.filter((m) => m > 0)) timer.current.push(window.setTimeout(() => a(ms), ms))
      timer.current.push(window.setTimeout(() => chiamate.current.inSala(), inizioDi('sala')))
      timer.current.push(
        window.setTimeout(() => {
          setProiezione(null)
          chiamate.current.alFilm(cosa)
        }, DURATA_PROIEZIONE),
      )
    },
    [ferma],
  )

  return { proiezione, proietta }
}
