import { segnalaCopia, segnalaDatiFreschi } from '../lib/offlineState'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useElencoVideoteca } from '../lib/useElencoVideoteca'
import { catalogo, capienza, type FilmCorsia } from '../lib/corsia/catalogo'
import { statoPerLettore } from '../lib/maratona'
import CorsiaPage from './CorsiaPage'

export default function CorsiaNasPage() {
  const { user } = useAuth()
  useEffect(() => {
    // Al primo accesso scarichiamo le texture mentre leggiamo i titoli.
    const risorse = ['/corsia-materiali.webp', '/corsia-vhs.webp'].map((href) => {
      const link = document.createElement('link')
      link.rel = 'preload'
      link.as = 'image'
      link.href = href
      if (href.endsWith('vhs.webp')) link.crossOrigin = 'anonymous'
      document.head.append(link)
      return link
    })
    return () => risorse.forEach((link) => link.remove())
  }, [])
  return <CorsiaPersonale key={user?.id} user={user} />
}

function CorsiaPersonale({ user }: { user: ReturnType<typeof useAuth>['user'] }) {
  const elenco = useElencoVideoteca(user)
  const navigate = useNavigate()
  const ritorno = useLocation().state?.corsia
  const [demo, mostraDemo] = useState(false)
  const [pagina, cambia] = useState<number>(ritorno?.pagina ?? 0)
  const [film, aggiorna] = useState<FilmCorsia[]>([])
  const [inMano, prendi] = useState(false)
  const { video, archivio, copiaDel, caricato, caricando, archivioPronto } = elenco
  useEffect(() => {
    if (copiaDel && !caricando) segnalaCopia(copiaDel)
    else if (caricato && !copiaDel) segnalaDatiFreschi()
  }, [copiaDel, caricato, caricando])
  const nuovi = useMemo(() => catalogo(video, archivio), [video, archivio])
  useEffect(() => {
    // La copia è già navigabile. Non spostare gli indici con una VHS in mano
    // e non ricreare il contesto WebGL se il NAS conferma gli stessi film.
    if (inMano || !archivioPronto || (!caricato && !copiaDel)) return
    aggiorna((precedenti) => {
      return precedenti.length === nuovi.length &&
        precedenti.every((f, i) => {
          const n = nuovi[i]
          return f.id === n.id && f.titolo === n.titolo && f.file === n.file && f.poster === n.poster
        })
        ? precedenti
        : nuovi
    })
  }, [nuovi, archivioPronto, caricato, copiaDel, inMano])
  const pagine = Math.ceil(film.length / capienza)
  const indice = Math.max(0, Math.min(pagina, pagine - 1))
  const gruppo = useMemo(() => film.slice(indice * capienza, (indice + 1) * capienza), [film, indice])
  const collegato = elenco.casaCollegata || elenco.cartella !== null
  function avvia(f: FilmCorsia, posa: number[], prova: boolean) {
    navigate('/streaming/' + f.id + (prova ? '?prova=1' : ''), {
      state: { ...statoPerLettore(f, undefined), corsia: { pagina: indice, posa } },
    })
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
  if (!gruppo.length)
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
      inMano={prendi}
      avviaFilm={avvia}
      posa={indice === ritorno?.pagina ? ritorno.posa : undefined}
      extra={
        <>
          {copiaDel && <span>Copia salvata</span>}
          {caricando && <span role="status">Aggiorno…</span>}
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
