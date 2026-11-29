import { useLayoutEffect, useState, type CSSProperties } from 'react'

// L'ultimo momento della proiezione: lo schermo della sala si allarga fino a
// riempire la finestra, e lì comincia il lettore. Parte da dove sta lo schermo
// (`[data-schermo]`), così sembra che sia lui a venirti incontro.
export default function SchermoCheSiAllarga() {
  const [stile, setStile] = useState<CSSProperties | null>(null)
  useLayoutEffect(() => {
    const r = document.querySelector('[data-schermo]')?.getBoundingClientRect()
    const da: CSSProperties = r && r.width > 0 ? { left: r.left, top: r.top, width: r.width, height: r.height, background: '#f2efe6' } : { left: '25%', top: '25%', width: '50%', height: '50%', background: '#f2efe6' }
    setStile({ position: 'fixed', ...da })
    const f = requestAnimationFrame(() =>
      requestAnimationFrame(() => setStile({ position: 'fixed', left: 0, top: 0, width: '100vw', height: '100vh', background: '#000', transition: 'all 0.5s cubic-bezier(0.5, 0, 0.2, 1)' })),
    )
    return () => cancelAnimationFrame(f)
  }, [])
  return stile ? <div aria-hidden="true" className="pointer-events-none z-[70]" style={stile} /> : null
}
