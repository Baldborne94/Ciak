import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useProfiloBambini } from '../lib/useProfiloBambini'
import { barraNascosta, EVENTO_APRI_MENU, VOCI_BARRA } from '../lib/barraInBasso'

// La barra in basso del telefono e del tablet (vedi barraInBasso.ts): sotto i
// 1280 pixel, dove la barra in alto è ridotta al menu. Le voci di tutti i
// giorni a portata di pollice, «Altro» per il menu intero. Toccare la voce
// della pagina in cui si è riporta in cima, come nelle app.
//
// Sta sopra lo spazio del gesto di sistema (`safe-area-inset-bottom`): sui
// telefoni senza tasti la riga in fondo è del sistema.

export default function BarraInBasso() {
  const { user } = useAuth()
  const bambini = useProfiloBambini()
  const { pathname } = useLocation()
  if (!user || bambini || barraNascosta(pathname)) return null

  return (
    <nav
      aria-label="Barra di navigazione"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-theatre-800/80 bg-theatre-950/95 backdrop-blur xl:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <ul className="mx-auto flex max-w-xl">
        {VOCI_BARRA.map((v) => {
          const attiva = v.attiva(pathname)
          return (
            <li key={v.to} className="flex-1">
              <Link
                to={v.to}
                aria-current={attiva ? 'page' : undefined}
                onClick={() => {
                  if (attiva) window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
                className={`flex h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition ${attiva ? 'text-projector' : 'text-zinc-400 active:text-zinc-100'}`}
              >
                <span aria-hidden="true" className={`text-xl leading-none transition-transform ${attiva ? 'scale-110' : ''}`}>
                  {v.icona}
                </span>
                {v.etichetta}
              </Link>
            </li>
          )
        })}
        <li className="flex-1">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event(EVENTO_APRI_MENU))}
            className="flex h-16 w-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-zinc-400 transition active:text-zinc-100"
          >
            <span aria-hidden="true" className="text-xl leading-none">
              ☰
            </span>
            Altro
          </button>
        </li>
      </ul>
    </nav>
  )
}
