import { useEffect, useRef, type ReactNode } from 'react'

// Centered overlay that can't be clipped by any ancestor's overflow.
// Accessibile: ruolo dialog, chiusura con Esc, focus spostato dentro al modale
// all'apertura e trappola del focus con Tab (non esce dal dialog).
export default function Modal({
  title,
  onClose,
  children,
  largo = false,
  nudo = false,
  velo = true,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  // Per ciò che non sta in una colonna stretta (la custodia aperta del negozio).
  largo?: boolean
  // Senza riquadro né testata: ciò che c'è dentro è l'oggetto stesso (la
  // custodia presa dallo scaffale), non il contenuto di una finestra. Restano
  // il ruolo di dialogo, Esc, la trappola del focus e il clic fuori che chiude.
  nudo?: boolean
  // Senza il velo scuro (solo `nudo`): la custodia che torna sullo scaffale si
  // vede posare al suo posto, non in una stanza buia.
  velo?: boolean
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  // onClose spesso è una funzione inline (cambia a ogni render del genitore):
  // la teniamo in una ref così l'effetto sotto gira UNA volta sola al montaggio
  // e non ruba il focus a ogni battitura.
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    const panel = panelRef.current
    const focusablesSelector =
      'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])'

    // Sposta il focus sul primo elemento interattivo (o sul pannello stesso),
    // una sola volta all'apertura.
    const initial = panel?.querySelectorAll<HTMLElement>(focusablesSelector)
    ;(initial && initial.length ? initial[0] : panel)?.focus()

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onCloseRef.current()
        return
      }
      if (e.key !== 'Tab' || !panel) return
      const items = panel.querySelectorAll<HTMLElement>(focusablesSelector)
      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      // Cicla il focus tra primo e ultimo elemento, senza uscire dal dialog.
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
    // Eseguito una sola volta: niente dipendenze (onClose letto via ref).
  }, [])

  return (
    // Una finestra più alta dello schermo scorre: centrata col flex, la parte
    // che sbordava (sopra e sotto) restava fuori, irraggiungibile. Il `m-auto`
    // del pannello la centra quando ci sta, e la lascia scorrere quando no.
    <div className={`fixed inset-0 z-[100] flex overflow-y-auto ${nudo ? `${velo ? 'bg-black/75' : 'bg-black/0'} p-2 transition-colors duration-500` : 'bg-black/60 p-4'}`} onClick={onClose}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={nudo ? 'm-auto focus:outline-none' : `m-auto w-full ${largo ? 'max-w-2xl' : 'max-w-sm'} rounded-2xl border border-theatre-700 bg-theatre-900 p-5 shadow-reel focus:outline-none`}
        onClick={(e) => e.stopPropagation()}
      >
        {!nudo && (
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-lg tracking-wide text-zinc-100">{title}</h3>
            <button onClick={onClose} aria-label="Chiudi" className="text-zinc-500 hover:text-zinc-200">
              ✕
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  )
}
