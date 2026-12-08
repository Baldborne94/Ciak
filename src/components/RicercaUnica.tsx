import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Modal from './Modal'
import { useAuth } from '../lib/auth'
import { useProfiloBambini } from '../lib/useProfiloBambini'
import { listAll } from '../lib/userTitles'
import { copiaArchivio, useCopieVideoteca } from '../lib/copieVideoteca'
import { searchMulti, posterUrl } from '../lib/tmdb'
import { logFailure } from '../lib/logFailure'
import { EVENTO_CERCA_OVUNQUE, nelCatalogo, nellaVideoteca, nellArchivio, nellePagine, type Risultato } from '../lib/ricercaUnica'
import { comeRisultati, leggiAperti } from '../lib/apertiDiRecente'
import type { MediaItem, UserTitle } from '../lib/types'

// La ricerca unica (vedi ricercaUnica.ts): Ctrl+K (⌘K sul Mac) da ogni
// pagina, o il 🔎 nella barra in alto. Le frecce scorrono i risultati, Invio
// apre quello scelto.

const ATTESA_CATALOGO_MS = 300

export default function RicercaUnica() {
  const { user } = useAuth()
  const [aperta, setAperta] = useState(false)
  const { pathname } = useLocation()
  const bambini = useProfiloBambini()

  useEffect(() => {
    const tasto = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setAperta((a) => !a)
      }
    }
    const apri = () => setAperta(true)
    window.addEventListener('keydown', tasto)
    window.addEventListener(EVENTO_CERCA_OVUNQUE, apri)
    return () => {
      window.removeEventListener('keydown', tasto)
      window.removeEventListener(EVENTO_CERCA_OVUNQUE, apri)
    }
  }, [])
  // Scelto un risultato si cambia pagina: la finestra si chiude da sé.
  useEffect(() => setAperta(false), [pathname])

  // Col profilo bambini niente ricerca: mostrerebbe l'archivio e il catalogo interi.
  if (!aperta || !user || bambini) return null
  return <Finestra userId={user.id} onChiudi={() => setAperta(false)} />
}

function Finestra({ userId, onChiudi }: { userId: string; onChiudi: () => void }) {
  const [domanda, setDomanda] = useState('')
  const [archivio, setArchivio] = useState<UserTitle[]>([])
  const [catalogo, setCatalogo] = useState<{ per: string; risultati: MediaItem[] }>({ per: '', risultati: [] })
  const campo = useRef<HTMLInputElement>(null)
  const lista = useRef<HTMLUListElement>(null)
  // La videoteca dalla copia dell'ultima lettura: c'è subito, senza rete.
  const { versione } = useCopieVideoteca(userId)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `versione` cambia quando arriva la copia
  const videoteca = useMemo(() => copiaArchivio(userId)?.dati ?? [], [userId, versione])

  useEffect(() => campo.current?.focus(), [])
  useEffect(() => {
    listAll(userId).then(setArchivio, logFailure('Ricerca unica: archivio'))
  }, [userId])
  // Il catalogo dalla rete, dopo una pausa nella scrittura.
  const q = domanda.trim()
  useEffect(() => {
    if (q.length < 2) return
    let vivo = true
    const t = setTimeout(() => {
      searchMulti(q).then((r) => vivo && setCatalogo({ per: q, risultati: r }), logFailure('Ricerca unica: catalogo'))
    }, ATTESA_CATALOGO_MS)
    return () => {
      vivo = false
      clearTimeout(t)
    }
  }, [q])

  // Prima di scrivere, gli ultimi titoli aperti: quasi sempre è lì che si va.
  const aperti = useMemo(() => comeRisultati(leggiAperti()), [])

  const gruppi = useMemo(() => {
    if (q.length < 2) return aperti.length > 0 ? [{ nome: 'Aperti di recente', risultati: aperti }] : []
    const pagine = nellePagine(q)
    const inVideoteca = nellaVideoteca(videoteca, q)
    const inArchivio = nellArchivio(archivio, q).filter((r) => !inVideoteca.some((v) => v.chiave === r.chiave))
    const gia = new Set([...inVideoteca, ...inArchivio].map((r) => r.chiave))
    const inCatalogo = catalogo.per === q ? nelCatalogo(catalogo.risultati, gia) : []
    return [
      { nome: 'Pagine', risultati: pagine },
      { nome: 'Nella videoteca', risultati: inVideoteca },
      { nome: 'Nel tuo archivio', risultati: inArchivio },
      { nome: 'Nel catalogo', risultati: inCatalogo },
    ].filter((g) => g.risultati.length > 0)
  }, [q, videoteca, archivio, catalogo, aperti])

  // Le frecce passano dal campo ai risultati e fra i risultati.
  const scorri = (e: ReactKeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    const voci = [...(lista.current?.querySelectorAll<HTMLAnchorElement>('a[href]') ?? [])]
    if (voci.length === 0) return
    e.preventDefault()
    const i = voci.indexOf(document.activeElement as HTMLAnchorElement)
    if (i < 0) return voci[e.key === 'ArrowDown' ? 0 : voci.length - 1].focus()
    const dopo = i + (e.key === 'ArrowDown' ? 1 : -1)
    if (dopo < 0) campo.current?.focus()
    else voci[Math.min(dopo, voci.length - 1)].focus()
  }

  return (
    <Modal title="Cerca ovunque" onClose={onChiudi}>
      <div onKeyDown={scorri}>
        <input
          ref={campo}
          type="search"
          value={domanda}
          onChange={(e) => setDomanda(e.target.value)}
          aria-label="Cerca un titolo nella videoteca, nell’archivio e nel catalogo"
          placeholder="Un film, una serie, una pagina…"
          className="input-cine w-full"
        />
        {q.length >= 2 && gruppi.length === 0 && (
          <p role="status" className="mt-4 text-sm text-zinc-400">
            {catalogo.per === q ? `Nessun titolo con «${q}».` : `Cerco «${q}»…`}
          </p>
        )}
        <ul ref={lista} className="mt-4 max-h-[60vh] space-y-4 overflow-y-auto">
          {gruppi.map((g) => (
            <li key={g.nome}>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-[0.2em] text-projector/80">{g.nome}</h3>
              <ul aria-label={g.nome} className="space-y-1">
                {g.risultati.map((r) => (
                  <li key={r.chiave}>
                    <Voce r={r} />
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        <p className="mt-3 hidden text-xs text-zinc-500 sm:block">↑ ↓ per scegliere · Invio per aprire · Esc per chiudere · Ctrl+K da ogni pagina</p>
      </div>
    </Modal>
  )
}

function Voce({ r }: { r: Risultato }) {
  const poster = r.poster ? posterUrl(r.poster, 'w185') : null
  return (
    <Link
      to={r.href}
      aria-label={`${r.titolo}: ${r.azione}`}
      className="flex items-center gap-3 rounded-lg p-1.5 transition hover:bg-white/5 focus:bg-white/10 focus:outline-none"
    >
      {r.icona ? (
        <span aria-hidden="true" className="flex h-12 w-8 shrink-0 items-center justify-center text-xl">
          {r.icona}
        </span>
      ) : (
        <span className="h-12 w-8 shrink-0 overflow-hidden rounded bg-theatre-800">{poster && <img src={poster} alt="" className="h-full w-full object-cover" />}</span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-zinc-100">{r.titolo}</span>
        <span className="block truncate text-xs text-zinc-400">{r.sotto}</span>
      </span>
      <span className="shrink-0 text-xs text-projector">{r.azione}</span>
    </Link>
  )
}
