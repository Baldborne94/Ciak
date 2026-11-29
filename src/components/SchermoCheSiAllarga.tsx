import { useLayoutEffect, useState, type CSSProperties } from 'react'

// L'ultimo momento della proiezione: lo schermo della sala si allarga fino a
// riempire la finestra, e lì comincia il lettore. Parte da dove sta lo schermo
// (`[data-schermo]`), così sembra che sia lui a venirti incontro.
//
// Si anima la trasformazione, non posizione e misure: un riquadro a tutta
// finestra, rimpicciolito sullo schermo della sala e poi lasciato crescere. La
// scheda grafica lo fa da sé, senza ricalcolare la pagina a ogni fotogramma.
export default function SchermoCheSiAllarga() {
  const [stile, setStile] = useState<CSSProperties | null>(null)
  useLayoutEffect(() => {
    const r = document.querySelector('[data-schermo]')?.getBoundingClientRect()
    const larga = window.innerWidth || 1
    const alta = window.innerHeight || 1
    const da = r && r.width > 0 ? r : { left: larga / 4, top: alta / 4, width: larga / 2, height: alta / 2 }
    setStile({ transform: `translate(${da.left}px, ${da.top}px) scale(${da.width / larga}, ${da.height / alta})`, background: '#f2efe6' })
    const f = requestAnimationFrame(() =>
      requestAnimationFrame(() => setStile({ transform: 'none', background: '#000', transition: 'transform 0.5s cubic-bezier(0.5, 0, 0.2, 1), background-color 0.5s' })),
    )
    return () => cancelAnimationFrame(f)
  }, [])
  return stile ? (
    <div
      aria-hidden="true"
      data-schermo-allargato=""
      className="pointer-events-none fixed left-0 top-0 z-[70] h-screen w-screen"
      style={{ ...stile, transformOrigin: '0 0', willChange: 'transform' }}
    />
  ) : null
}
