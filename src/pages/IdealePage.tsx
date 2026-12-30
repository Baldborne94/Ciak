import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { Loader } from '../components/States'
import { useAuth } from '../lib/auth'
import { useElencoVideoteca } from '../lib/useElencoVideoteca'
import { daRiconoscere } from '../lib/saluteVideoteca'
import { senzaExtra } from '../lib/fileVideo'
import { listAll } from '../lib/userTitles'
import { logFailure } from '../lib/logFailure'
import { posterUrl } from '../lib/tmdb'
import { corrispondeRicerca } from '../lib/ricercaLista'
import { confrontaIdeale } from '../lib/videotecaIdeale'
import type { UserTitle } from '../lib/types'

export default function IdealePage() {
  const { user } = useAuth()
  const elenco = useElencoVideoteca(user)
  const { video, nonRiproducibili, archivio, carica, caricando, scansione, letture } = elenco
  const collegato = elenco.casaCollegata || elenco.cartella !== null
  const [titoli, setTitoli] = useState<UserTitle[] | null>(null)
  const [errore, setErrore] = useState(false)
  const [vista, setVista] = useState('Mancanti')
  const [filtro, setFiltro] = useState('Tutti')
  const [query, setQuery] = useState('')
  const [limite, setLimite] = useState(48)

  useEffect(() => {
    if (!user || !collegato) return
    let vivo = true
    listAll(user.id).then(dati => {
      if (vivo) { setTitoli(dati); setErrore(false) }
    }).catch(e => {
      logFailure('Voti per la videoteca ideale')(e)
      if (vivo) setErrore(true)
    })
    return () => { vivo = false }
  }, [user, collegato, letture])

  useEffect(() => {
    if (!collegato || caricando || scansione) return
    // Rileggere il catalogo non forza una scansione delle librerie sul NAS.
    const rileggi = () => {
      if (!document.hidden && navigator.onLine) void carica()
    }
    const timer = window.setInterval(rileggi, 300_000)
    document.addEventListener('visibilitychange', rileggi)
    window.addEventListener('online', rileggi)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', rileggi)
      window.removeEventListener('online', rileggi)
    }
  }, [collegato, caricando, scansione, carica])

  const righe = useMemo(() => confrontaIdeale(titoli ?? [], [...video, ...senzaExtra(nonRiproducibili).visibili], archivio),
    [titoli, video, nonRiproducibili, archivio])
  const incerti = useMemo(() => daRiconoscere(video, archivio).length, [video, archivio])
  const presenti = righe.filter(r => r.presente).length
  const mancanti = righe.length - presenti
  const percentuale = righe.length ? Math.round(100 * presenti / righe.length) : 0
  const risultati = righe.filter(({ film, presente, storico }) =>
    (vista === 'Mancanti' ? !presente : vista === 'Presenti' ? presente : storico)
    && (filtro === 'Tutti' || (filtro === 'Preferiti' ? film.is_favorite : film.personal_rating === Number(filtro)))
    && corrispondeRicerca(query, [film.title]))
  const pronto = titoli && elenco.archivioPronto && (elenco.caricato || elenco.copiaDel)
  const occupato = caricando || !!scansione
  return <>
    <PageHeader eyebrow="Videoteca" title="La mia videoteca ideale" subtitle="I tuoi film preferiti e quelli a cui hai dato almeno 4 stelle.">
      <Link to="/streaming" className="btn-ghost">← Videoteca</Link>
      {collegato && <button className="btn-primary" disabled={occupato} onClick={() => void elenco.aggiorna()}>
        {occupato ? 'Aggiornamento…' : 'Aggiorna ora'}
      </button>}
    </PageHeader>
    {!collegato ? <Link to="/streaming" className="btn-primary">Collega Jellyfin o una cartella</Link> : <>
      {elenco.errore && <p role="alert">{elenco.errore} L’elenco potrebbe essere incompleto.</p>}
      {elenco.cartellaDaRiaprire && <Link className="text-projector" to="/streaming">Riapri la cartella per verificare i file</Link>}
      {elenco.copiaDel && <p role="status">Ultima copia del {new Date(elenco.copiaDel).toLocaleString('it-IT')}</p>}
      {errore ? <p role="alert">Non riesco a leggere i tuoi voti. Riprova con Aggiorna ora.</p> :
        !pronto ? occupato || (!titoli && navigator.onLine) ? <Loader /> : <p>Elenco non disponibile. Riprova con Aggiorna ora.</p> :
        !righe.length ? <p>Aggiungi un film ai preferiti o assegnagli almeno quattro stelle per iniziare.</p> : <>
          <section className="mb-6 rounded-xl border border-theatre-800 bg-theatre-900 p-5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-2xl">{presenti} film {presenti === 1 ? 'presente' : 'presenti'} su {righe.length}</h2>
              <strong className="text-projector">{percentuale}%</strong>
            </div>
            <progress aria-label="Completamento" className="my-3 h-2 w-full accent-projector" value={presenti} max={righe.length} />
            <p className="text-sm text-zinc-400">Controllo ogni 5 minuti a pagina aperta. I nuovi film compaiono dopo l’indicizzazione e il riconoscimento.
            </p>
            {incerti > 0 && <Link className="text-projector" to="/streaming/salute">
              File da riconoscere ({incerti}) · Un film mancante potrebbe essere già sul disco
            </Link>}
          </section>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {['Mancanti', 'Presenti', 'Da verificare'].map((nome, i) =>
              <button key={nome} aria-pressed={vista === nome} className={vista === nome ? 'btn-primary' : 'btn-ghost'}
                onClick={() => { setVista(nome); setLimite(48) }}>
                {nome} · {[mancanti, presenti, righe.filter(r => r.storico).length][i]}
              </button>)}
            <input className="min-w-0 rounded-lg bg-theatre-800 p-2" type="search" aria-label="Cerca un film" placeholder="Cerca un film" value={query} onChange={e => { setQuery(e.target.value); setLimite(48) }} />
            <select className="rounded-lg bg-theatre-800 p-2" aria-label="Filtra per voto" value={filtro} onChange={e => { setFiltro(e.target.value); setLimite(48) }}>
              <option>Tutti</option><option>Preferiti</option>
              {[5, 4.5, 4].map(v => <option key={v} value={v}>{v.toLocaleString('it')} stelle</option>)}
            </select>
          </div>
          {vista === 'Da verificare' && <p className="mb-4">Inclusi nei mancanti. Avevano un file abbinato che ora non risulta presente. Potrebbe essere stato rinominato.</p>}
          <p role="status" className="mb-3 text-sm text-zinc-400">{risultati.length === 1 ? '1 risultato' : risultati.length ? risultati.length + ' risultati' : 'Nessun film con questi filtri.'}</p>
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
            {risultati.slice(0, limite).map(({ film }) => {
              const poster = posterUrl(film.poster_path, 'w185')
              return <li key={'movie-' + film.tmdb_id}>
                <Link to={'/title/movie/' + film.tmdb_id} className="block hover:text-projector">
                  <div className="mb-2 grid aspect-[2/3] place-items-center overflow-hidden rounded-lg bg-theatre-800">
                    {poster ? <img loading="lazy" src={poster} alt="" className="h-full w-full object-cover" /> : <span aria-hidden="true">🎬</span>}
                  </div>
                  <span className="line-clamp-2 text-sm font-medium">{film.title}</span>
                  <span className="text-sm text-projector">{film.is_favorite && '♥ '}{film.personal_rating ? '★ ' + film.personal_rating.toLocaleString('it') : 'Senza voto'}</span>
                </Link>
              </li>
            })}
          </ul>
          {risultati.length > limite && <button className="btn-ghost mt-5" onClick={() => setLimite(limite + 48)}>Mostra altri film</button>}
        </>}
    </>}
  </>
}
