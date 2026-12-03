import { useEffect, useRef, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'

export interface VoceMenu {
  to: string
  label: string
  // Solo il percorso esatto, non quelli sotto: «/streaming» non deve sembrare
  // aperto anche dentro la Salute.
  end?: boolean
}

// Una voce della barra in alto che si apre in un elenco: «🎬 Videoteca ▾»,
// «Le mie liste ▾», «Scopri ▾». Si apre passandoci sopra col mouse o al clic
// (col dito e con la tastiera), si chiude con Esc, uscendo, o cambiando pagina.
// Il pulsante si accende quando si è in una delle sue pagine: altrimenti,
// dentro la Salute, la barra non direbbe più dove si è.
export default function MenuATendina({ etichetta, voci, attivo }: { etichetta: string; voci: VoceMenu[]; attivo: boolean }) {
  const [aperto, setAperto] = useState(false)
  const { pathname } = useLocation()
  const radice = useRef<HTMLLIElement>(null)
  // Col mouse la tendina è già aperta dal passaggio sopra: il clic che segue
  // la richiudeva subito. Col mouse il clic apre e basta; col dito e con la
  // tastiera apre e chiude.
  const puntatore = useRef('')

  useEffect(() => setAperto(false), [pathname])

  // Un clic altrove la chiude: aperta col dito non c'è un «uscire col mouse».
  useEffect(() => {
    if (!aperto) return
    const fuori = (e: PointerEvent) => {
      if (!radice.current?.contains(e.target as Node)) setAperto(false)
    }
    document.addEventListener('pointerdown', fuori)
    return () => document.removeEventListener('pointerdown', fuori)
  }, [aperto])

  return (
    <li
      ref={radice}
      className="relative"
      onMouseEnter={() => setAperto(true)}
      onMouseLeave={() => setAperto(false)}
      onKeyDown={(e) => e.key === 'Escape' && setAperto(false)}
    >
      <button
        type="button"
        onPointerDown={(e) => (puntatore.current = e.pointerType)}
        onClick={() => {
          const colMouse = puntatore.current === 'mouse'
          puntatore.current = ''
          setAperto((a) => colMouse || !a)
        }}
        aria-haspopup="true"
        aria-expanded={aperto}
        aria-current={attivo ? 'page' : undefined}
        className={`flex items-center gap-1 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
          attivo ? 'bg-theatre-800 text-projector' : 'text-zinc-400 hover:text-zinc-100'
        }`}
      >
        {etichetta}
        <span className="text-xs" aria-hidden="true">▾</span>
      </button>
      {aperto && (
        <ul className="absolute left-0 top-full z-40 min-w-[11rem] overflow-hidden rounded-lg border border-theatre-800 bg-theatre-900 py-1 shadow-reel">
          {voci.map((v) => (
            <li key={v.to}>
              <NavLink
                to={v.to}
                end={v.end}
                onClick={() => setAperto(false)}
                className={({ isActive }) =>
                  `block whitespace-nowrap px-4 py-2 text-sm transition ${
                    isActive ? 'bg-theatre-800 text-projector' : 'text-zinc-300 hover:bg-theatre-800 hover:text-zinc-100'
                  }`
                }
              >
                {v.label}
              </NavLink>
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}
