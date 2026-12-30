import { useMemo, useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useElencoVideoteca } from '../lib/useElencoVideoteca'
import { catalogo, capienza, type FilmCorsia } from '../lib/corsia/catalogo'
import { statoPerLettore } from '../lib/maratona'
import CorsiaPage from './CorsiaPage'

export default function CorsiaNasPage() {
  const { user } = useAuth()
  const elenco = useElencoVideoteca(user)
  const navigate = useNavigate()
  const ritorno = useLocation().state?.corsia
  const [demo, mostraDemo] = useState(false)
  const [pagina, cambia] = useState<number>(ritorno?.pagina ?? 0)
  const film = useMemo(() => catalogo(elenco.video, elenco.archivio), [elenco.video, elenco.archivio])
  const pagine = Math.ceil(film.length / capienza)
  const indice = Math.max(0, Math.min(pagina, pagine - 1))
  const gruppo = useMemo(() => film.slice(indice * capienza, (indice + 1) * capienza), [film, indice])
  const collegato = elenco.casaCollegata || elenco.cartella !== null
  function avvia(f: FilmCorsia, posa: number[]) {
    navigate('/streaming/' + f.id, { state: { ...statoPerLettore(f, undefined), corsia: { pagina: indice, posa } } })
  }
  if (!collegato || demo)
    return (
      <CorsiaPage
        extra={
          collegato ? (
            <button onClick={() => mostraDemo(false)}>I miei film</button>
          ) : (
            <Link to="/streaming">Collega videoteca</Link>
          )
        }
      />
    )
  if (!elenco.caricato || !elenco.archivioPronto || !gruppo.length || elenco.caricando)
    return (
      <section className="space-y-5 py-10">
        <h1 className="font-display text-4xl">Corsia 1997</h1>
        <p role="status">
          {elenco.errore ||
            (elenco.caricando
              ? 'Preparo gli scaffali con i tuoi film…'
              : elenco.cartellaDaRiaprire
                ? 'Riapri la cartella da Videoteca.'
                : 'Nessun film riconosciuto disponibile. Controlla la Videoteca.')}
        </p>
        <div className="flex flex-wrap gap-3">
          <Link to="/streaming" className="btn-primary">
            Videoteca
          </Link>
          <button className="btn-ghost" onClick={() => mostraDemo(true)}>
            Apri demo
          </button>
        </div>
      </section>
    )
  return (
    <CorsiaPage
      key={indice}
      film={gruppo}
      avviaFilm={avvia}
      posa={indice === ritorno?.pagina ? ritorno.posa : undefined}
      extra={
        <>
          {elenco.errore && <span>Elenco parziale</span>}
          {pagine > 1 && (
            <select
              className="bg-black"
              aria-label="Corsia"
              value={indice}
              onChange={(e) => cambia(Number(e.target.value))}
            >
              {Array.from({ length: pagine }, (_, i) => (
                <option key={i} value={i}>
                  Corsia {i + 1} / {pagine}
                </option>
              ))}
            </select>
          )}
          <button onClick={() => mostraDemo(true)}>Demo</button>
        </>
      }
    />
  )
}
