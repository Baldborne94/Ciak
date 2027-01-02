import { segnalaCopia, segnalaDatiFreschi } from '../lib/offlineState'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useElencoVideoteca } from '../lib/useElencoVideoteca'
import { cercaCofanetti, reparti } from '../lib/corsia/cofanetti'
import { useCofanetti } from '../lib/corsia/useCofanetti'
import { catalogo, type FilmCorsia } from '../lib/corsia/catalogo'
import { statoPerLettore } from '../lib/maratona'
import CorsiaPage from './CorsiaPage'

const Esperimento97 = lazy(() => import('./Esperimento97'))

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
  const posizione = useLocation()
  const ritorno = posizione.state?.corsia
  const negozio = new URLSearchParams(posizione.search).get('negozio') === '1997' || !!ritorno?.negozio
  const [campione, sperimenta] = useState<boolean>(!!ritorno?.campione)
  const [ripiano, sposta] = useState<number>(ritorno?.ripiano ?? 0)
  const [demo, mostraDemo] = useState(false)
  const [pagina, cambia] = useState<number>(ritorno?.pagina ?? 0)
  const [query, filtra] = useState<string>(ritorno?.query ?? '')
  const [film, aggiorna] = useState<FilmCorsia[]>([])
  const [inMano, prendi] = useState(false)
  const { video, archivio, copiaDel, caricato, caricando, archivioPronto } = elenco
  useEffect(() => {
    if (copiaDel && !caricando) segnalaCopia(copiaDel)
    else if (caricato && !copiaDel) segnalaDatiFreschi()
  }, [copiaDel, caricato, caricando])
  const nuovi = useMemo(() => catalogo(video, archivio), [video, archivio])
  useEffect(() => {
    // La copia è già navigabile. Non spostare gli indici con una custodia in mano
    // e non ricreare il contesto WebGL se il NAS conferma gli stessi film.
    if (inMano || !archivioPronto || (!caricato && !copiaDel)) return
    aggiorna((precedenti) => {
      return precedenti.length === nuovi.length &&
        precedenti.every((f, i) => {
          const n = nuovi[i]
          return (
            f.id === n.id &&
            f.titolo === n.titolo &&
            f.chiave === n.chiave &&
            f.cartella === n.cartella &&
            f.stagione === n.stagione &&
            f.numero === n.numero &&
            f.file === n.file &&
            f.poster === n.poster &&
            f.supporto === n.supporto &&
            f.anno === n.anno &&
            f.minuti === n.minuti
          )
        })
        ? precedenti
        : nuovi
    })
  }, [nuovi, archivioPronto, caricato, copiaDel, inMano])
  const proposte = useCofanetti(film, user?.id, negozio)
  const [scaffale, disponi] = useState<FilmCorsia[]>([])
  useEffect(() => {
    if (!inMano) disponi(proposte)
  }, [inMano, proposte])
  const campionario = useMemo(() => cercaCofanetti(scaffale, query), [scaffale, query])
  const ultimo = Math.max(0, Math.ceil(campionario.length / 8) - 1)
  const attuale = Math.min(ultimo, ripiano)
  const otto = useMemo(() => campionario.slice(attuale * 8, attuale * 8 + 8), [campionario, attuale])
  const sale = useMemo(() => reparti(campionario, !!query), [campionario, query])
  const pagine = sale.length
  const indice = Math.max(0, Math.min(pagina, pagine - 1))
  const gruppo = sale[indice]?.titoli ?? []
  const passaggio = useMemo(
    () => ({ indice, totale: pagine, cambia, nomi: sale.map((s) => s.nome) }),
    [indice, pagine, sale],
  )
  const collegato = elenco.casaCollegata || elenco.cartella !== null
  function avvia(f: FilmCorsia, posa: number[], prova: boolean) {
    navigate('/streaming/' + f.id + (prova ? '?prova=1' : ''), {
      state: {
        ...statoPerLettore(f, undefined),
        corsia: { pagina: indice, posa, query, campione, ripiano: attuale, ...(negozio && { negozio }) },
      },
    })
  }
  const ricerca = (
    <form
      className="flex items-center gap-1"
      onSubmit={(e) => {
        e.preventDefault()
        const testo = String(new FormData(e.currentTarget).get('q') ?? '').trim()
        if (testo !== query) {
          cambia(0)
          sposta(0)
          filtra(testo)
        }
      }}
    >
      <input
        name="q"
        type="search"
        defaultValue={query}
        placeholder="Titolo, episodio, file…"
        aria-label="Cerca in tutte le corsie"
        className="w-36 rounded bg-white/10 p-1"
      />
      <button className="p-1 text-projector">Cerca</button>
      {query && (
        <button
          type="button"
          className="p-1"
          onClick={(e) => {
            const campo = e.currentTarget.form?.elements.namedItem('q')
            if (campo instanceof HTMLInputElement) campo.value = ''
            filtra('')
            cambia(0)
            sposta(0)
          }}
        >
          Azzera
        </button>
      )}
    </form>
  )
  if (collegato && !demo && query && scaffale.length && !campionario.length)
    return (
      <section className="p-6">
        <p role="status">Nessun risultato per «{query}».</p>
        {ricerca}
      </section>
    )
  const personale97 = collegato && !demo
  if (negozio && (!personale97 || campionario.length))
    return (
      <Suspense fallback={<p role="status">Apro il negozio…</p>}>
        <Esperimento97
          key={query}
          video={video}
          aperta={inMano}
          film={personale97 ? campionario : undefined}
          avviaFilm={avvia}
          inMano={prendi}
          posa={ritorno?.negozio && query === ritorno.query ? ritorno.posa : undefined}
          extra={personale97 && ricerca}
        />
      </Suspense>
    )
  const prova = (
    <>
      {!negozio && (
        <Link className="text-projector p-1" to="/streaming/corsia?negozio=1997">
          Negozio 1997 · Beta
        </Link>
      )}
      <button className="text-projector p-1" onClick={() => sperimenta(true)}>
        Scaffale campione
      </button>
    </>
  )
  if (campione) {
    const personale = collegato && !demo
    const esci = (
      <button
        className="p-1 text-projector"
        onClick={() => {
          sperimenta(false)
        }}
      >
        Torna alla corsia 1997
      </button>
    )
    if (personale && !otto.length)
      return (
        <section className="p-6">
          <p role="status">{caricando ? 'Preparo lo scaffale…' : 'Nessun titolo riconosciuto.'}</p>
          {esci}
        </section>
      )
    return (
      <CorsiaPage
        key={'campione' + attuale + query}
        campione
        film={personale ? otto : undefined}
        avviaFilm={avvia}
        inMano={prendi}
        extra={
          <>
            {personale && ricerca}
            {personale && ultimo > 0 && (
              <select
                className="bg-black max-w-48"
                aria-label="Scaffale"
                value={attuale}
                onChange={(e) => sposta(Number(e.target.value))}
              >
                {Array.from({ length: ultimo + 1 }, (_, i) => (
                  <option key={i} value={i}>
                    {i + 1} · {campionario[i * 8].titolo}
                  </option>
                ))}
              </select>
            )}
            {esci}
          </>
        }
      />
    )
  }
  if (!collegato || demo)
    return (
      <CorsiaPage
        extra={
          <>
            {prova}
            {collegato ? (
              <button onClick={() => mostraDemo(false)}>I miei film</button>
            ) : (
              <Link to="/streaming">Collega videoteca</Link>
            )}
          </>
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
              ? 'Preparo film ed episodi…'
              : elenco.cartellaDaRiaprire
                ? 'Riapri la cartella da Videoteca.'
                : 'Nessun titolo riconosciuto disponibile. Controlla la Videoteca.')}
        </p>
        <div className="flex flex-wrap gap-3">
          {prova}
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
      key={'corsia' + query}
      passaggio={passaggio}
      film={gruppo}
      inMano={prendi}
      avviaFilm={avvia}
      posa={
        indice === ritorno?.pagina && query === ritorno?.query && !ritorno?.campione
          ? ritorno.posa
          : undefined
      }
      extra={
        <>
          {ricerca}
          {prova}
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
                  {i + 1} · {sale[i].nome}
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
