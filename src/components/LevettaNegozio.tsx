import { useRef, useState, type PointerEvent } from 'react'
import { comandiDaLevetta, RAGGIO } from '../lib/levetta'
import type { Comandi } from '../lib/negozio'

// La levetta per camminare nella Cineteca col dito: si appoggia il pollice e
// lo si spinge (vedi levetta.ts). Il dito resta suo anche uscendo dal
// cerchio, finché non si stacca.

const FERMO: Comandi = { avanti: 0, lato: 0, gira: 0 }

export default function LevettaNegozio({ onMuovi }: { onMuovi: (c: Comandi) => void }) {
  const centro = useRef<{ x: number; y: number } | null>(null)
  const [pomello, setPomello] = useState({ x: 0, y: 0 })

  const sposta = (e: PointerEvent<HTMLDivElement>) => {
    if (!centro.current) return
    const { comandi, x, y } = comandiDaLevetta(e.clientX - centro.current.x, e.clientY - centro.current.y)
    setPomello({ x, y })
    onMuovi(comandi)
  }
  const lascia = () => {
    centro.current = null
    setPomello({ x: 0, y: 0 })
    onMuovi(FERMO)
  }

  return (
    <div
      role="group"
      aria-label="Levetta per camminare"
      data-testid="levetta"
      className="absolute bottom-6 left-6 flex touch-none select-none items-center justify-center rounded-full border border-white/25 bg-black/40 backdrop-blur-sm"
      style={{ width: RAGGIO * 2 + 44, height: RAGGIO * 2 + 44 }}
      onPointerDown={(e) => {
        e.stopPropagation()
        const r = e.currentTarget.getBoundingClientRect()
        centro.current = { x: r.left + r.width / 2, y: r.top + r.height / 2 }
        e.currentTarget.setPointerCapture?.(e.pointerId)
        sposta(e)
      }}
      onPointerMove={sposta}
      onPointerUp={lascia}
      onPointerCancel={lascia}
    >
      <div
        aria-hidden="true"
        className="h-11 w-11 rounded-full border border-white/40 bg-white/30 shadow-lg"
        style={{ transform: `translate(${pomello.x}px, ${pomello.y}px)`, transition: centro.current ? 'none' : 'transform 150ms ease-out' }}
      />
    </div>
  )
}
