import { useEffect, useRef, useState, type ReactNode } from 'react'

// Un menu a tendina per le azioni che servono di rado (aprire un file dal
// dispositivo, scollegare la cartella o il server): in testata, una accanto
// all'altra, erano sei pulsanti di stili diversi, e sul telefono mezzo
// schermo. Il contenuto resta montato anche chiuso: «Apri un film» ha un
// selettore di file che deve sopravvivere alla tendina che si chiude.
export default function MenuAltro({ etichetta = '⋯ Altro', children }: { etichetta?: string; children: ReactNode }) {
  const [aperto, setAperto] = useState(false)
  const qui = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!aperto) return
    const fuori = (e: MouseEvent) => {
      if (!qui.current?.contains(e.target as Node)) setAperto(false)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAperto(false)
    }
    document.addEventListener('mousedown', fuori)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', fuori)
      document.removeEventListener('keydown', esc)
    }
  }, [aperto])
  return (
    <div ref={qui} className="relative">
      <button type="button" aria-expanded={aperto} aria-haspopup="true" onClick={() => setAperto((a) => !a)} className="btn-ghost">
        {etichetta}
      </button>
      <div
        role="group"
        aria-label="Altre azioni"
        hidden={!aperto}
        // Scelta un'azione la tendina si chiude (il contenuto resta montato).
        onClick={() => setAperto(false)}
        className="absolute right-0 z-30 mt-2 w-64 space-y-1 rounded-xl border border-theatre-700 bg-theatre-950 p-2 shadow-2xl [&>*]:w-full [&>*]:justify-start"
      >
        {children}
      </div>
    </div>
  )
}
