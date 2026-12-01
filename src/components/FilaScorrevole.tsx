import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

// Una fila di locandine che scorre di lato, come sulle piattaforme di
// streaming: niente barra di scorrimento sotto, ma una freccia ai lati, dove
// c'è altro da vedere, che scorre di una schermata. Col dito e col trackpad
// si scorre come sempre; dove non c'è un mouse (`hover: none`) le frecce non
// ci sono, il dito basta.
export default function FilaScorrevole({ etichetta, children }: { etichetta: string; children: ReactNode }) {
  const fila = useRef<HTMLUListElement>(null)
  const [altro, setAltro] = useState({ prima: false, dopo: false })
  const misura = useCallback(() => {
    const el = fila.current
    if (!el) return
    const prima = el.scrollLeft > 4
    const dopo = el.scrollLeft + el.clientWidth < el.scrollWidth - 4
    setAltro((a) => (a.prima === prima && a.dopo === dopo ? a : { prima, dopo }))
  }, [])
  useEffect(() => {
    misura()
    const el = fila.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const osserva = new ResizeObserver(misura)
    osserva.observe(el)
    return () => osserva.disconnect()
  }, [misura])
  const scorri = (verso: 1 | -1) => {
    const el = fila.current
    el?.scrollBy?.({ left: verso * el.clientWidth * 0.85, behavior: 'smooth' })
  }
  // La freccia sta all'altezza delle locandine, non dei titoli sotto.
  const freccia =
    'absolute top-[38%] z-10 flex h-16 w-10 -translate-y-1/2 items-center justify-center rounded-lg border border-white/15 bg-theatre-950/80 text-3xl leading-none text-zinc-100 opacity-0 shadow-lg backdrop-blur transition hover:bg-theatre-800 focus-visible:opacity-100 group-hover/fila:opacity-100 [@media(hover:none)]:hidden'
  return (
    <div className="group/fila relative">
      <ul
        ref={fila}
        aria-label={etichetta}
        onScroll={misura}
        className="-mx-1 flex snap-x scroll-px-1 gap-4 overflow-x-auto px-1 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </ul>
      {altro.prima && (
        <button type="button" aria-label={`${etichetta}: scorri indietro`} onClick={() => scorri(-1)} className={`${freccia} left-1`}>
          ‹
        </button>
      )}
      {altro.dopo && (
        <button type="button" aria-label={`${etichetta}: scorri avanti`} onClick={() => scorri(1)} className={`${freccia} right-1`}>
          ›
        </button>
      )}
    </div>
  )
}
