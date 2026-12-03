import { useLocation, useNavigate } from 'react-router-dom'
import { paginaInterna, puoTornare } from '../lib/tornaIndietro'

// «← Indietro» in cima alle pagine interne, su ogni schermo (vedi
// tornaIndietro.ts): torna alla pagina di prima, o alla Sala se non ce n'è una
// di Ciak. Al computer prima non c'era, e in fondo alle schede un «← Torna
// alla ricerca» fisso portava alla ricerca anche arrivando dalla Sala.
export default function TornaIndietro() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  if (!paginaInterna(pathname)) return null
  return (
    <button
      type="button"
      aria-label="Torna alla pagina di prima"
      onClick={() => (puoTornare(window.history.state) ? navigate(-1) : navigate('/'))}
      className="-ml-2 mb-3 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm text-zinc-400 transition hover:text-zinc-100"
    >
      <span aria-hidden="true">←</span> Indietro
    </button>
  )
}
