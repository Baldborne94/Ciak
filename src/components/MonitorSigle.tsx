import { useEffect, useState } from 'react'
import { useAuth } from '../lib/auth'
import { elencaStreaming, formattaTempo } from '../lib/streaming'
import { logFailure } from '../lib/logFailure'

interface Riga {
  indice: number
  motivi: string[]
  campione: boolean
  corretto: boolean
  corrette?: string[]
  inizio?: { da: number; a: number } | null
  finale?: { da: number } | null
}

interface Stato {
  totale: number
  analizzati: number
  sigle: number
  code: number
  entrambi: number
  errori: number
  ambigui: number
  campioni: number
  corretti: number
  daVerificare: number
  inAttesa: number
  aggiornato: number
  ultimo: number
  dettagli: Riga[]
}

const filtri = ['Da verificare', 'Corretti', 'Campionati'] as const
const numero = (n: number) => n.toLocaleString('it-IT')
const ora = (ms: number) => new Date(ms).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' })

export default function MonitorSigle() {
  const { user } = useAuth()
  return user ? <Rapporto key={user.id} utente={user.id} /> : null
}

function Rapporto({ utente }: { utente: string }) {
  const [stato, setStato] = useState<Stato | null>()
  const [errore, setErrore] = useState(false)
  const [aperto, setAperto] = useState(false)
  const [nomi, setNomi] = useState<string[]>([])
  const [filtro, setFiltro] = useState<typeof filtri[number]>('Da verificare')
  const [cerca, setCerca] = useState('')
  const [limite, setLimite] = useState(10)
  const [giro, setGiro] = useState(0)
  const [carico, setCarico] = useState(true)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    let elenco: string[] | undefined
    let timer: ReturnType<typeof setTimeout>
    async function aggiorna() {
      try {
        if (document.visibilityState === 'hidden') return
        if (aperto && !elenco) {
          const voci = await elencaStreaming(utente)
          elenco = [...new Set(voci.flatMap(v => v.media_type === 'tv' && v.nome_file ? [v.nome_file] : []))]
        }
        if (signal.aborted) return
        const res = await fetch('/api/stato-sigle', {
          method: 'POST', body: JSON.stringify(elenco ?? []), signal, cache: 'no-store',
        })
        if (!res.ok && res.status !== 404) throw Error(String(res.status))
        const dati = res.status === 404 ? null : await res.json()
        if (signal.aborted) return
        setNomi(elenco ?? [])
        setStato(dati)
        setErrore(false)
      } catch (e) {
        if (!signal.aborted) {
          setErrore(true)
          logFailure('Monitoraggio delle sigle')(e)
        }
      } finally {
        if (!signal.aborted) {
          setCarico(false)
          timer = setTimeout(aggiorna, 60000)
        }
      }
    }
    setCarico(true)
    void aggiorna()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [utente, aperto, giro])

  const righe = stato?.dettagli.filter(r => (filtro === 'Corretti' ? r.corretto :
    filtro === 'Campionati' ? r.campione : r.motivi.length > 0) &&
    nomi[r.indice]?.toLowerCase().includes(cerca.trim().toLowerCase())) ?? []
  const percentuale = stato?.totale ? 100 * stato.analizzati / stato.totale : 0
  const vecchio = stato && Date.now() - stato.aggiornato > 30 * 60000

  return (
    <section aria-label="Monitoraggio delle sigle" className="rounded-xl border border-theatre-800 bg-theatre-900/60 p-5 md:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl tracking-wide text-zinc-100">Sigle e titoli di coda</h2>
        <button type="button" className="text-sm text-amber-300 disabled:text-zinc-400" disabled={carico}
          onClick={() => setGiro(n => n+1)}>{carico ? 'Controllo…' : 'Aggiorna dati'}</button>
      </div>
      {errore && <p role="alert" className="mt-3 text-sm text-amber-300">Aggiornamento non riuscito. Riprova tra poco.</p>}
      {stato === null && <p className="mt-3 text-sm text-zinc-400">Nessun rapporto disponibile sul NAS.</p>}
      {stato && <>
        <div className="mt-5 flex items-baseline justify-between gap-2 text-sm text-zinc-300">
          <span>{numero(stato.analizzati)} di {numero(stato.totale)} file analizzati</span>
          <strong className="text-amber-300">{percentuale.toLocaleString('it-IT', { maximumFractionDigits: 1 })}%</strong>
        </div>
        <progress aria-label="File analizzati" className="mt-2 h-2 w-full accent-amber-400"
          value={stato.analizzati} max={stato.totale || 1} />
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          {([['Sigle iniziali', stato.sigle], ['Titoli di coda', stato.code], ['Entrambi', stato.entrambi],
            ['Da verificare', stato.daVerificare], ['Campioni audio e video', stato.campioni],
            ['File corretti', stato.corretti], ['File con errori', stato.errori], ['Nomi duplicati', stato.ambigui]] as const)
            .map(([label, valore]) => <div key={label} className="rounded-lg bg-black/20 p-3">
              <dt className="text-xs text-zinc-400">{label}</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums text-zinc-100">{numero(valore)}</dd>
            </div>)}
        </dl>
        <p className="mt-4 text-sm text-zinc-400">Rapporto del {ora(stato.aggiornato)} · {numero(stato.inAttesa)} in attesa di riesame</p>
        {stato.ultimo > 0 && <p className="text-xs text-zinc-400">Ultimo file indicizzato il {ora(stato.ultimo)}</p>}
        {vecchio && <p role="status" className="mt-2 text-sm text-amber-300">Rapporto non aggiornato da oltre 30 minuti.</p>}
        <p className="mt-3 text-xs text-zinc-400">I conteggi riguardano il NAS. Un campione indica un controllo automatico, senza garanzia che il taglio sia esatto.</p>
        <button type="button" aria-expanded={aperto} onClick={() => setAperto(!aperto)}
          className="mt-4 text-sm font-medium text-amber-300">{aperto ? 'Nascondi episodi' : 'Mostra episodi della mia videoteca'}</button>
        {aperto && <div className="mt-4">
          <div className="flex flex-wrap gap-2">
            {filtri.map(f => <button key={f} type="button" aria-pressed={filtro===f}
              className="rounded-full border border-theatre-800 px-3 py-1 text-sm text-zinc-300 aria-pressed:bg-amber-300 aria-pressed:text-black"
              onClick={() => { setFiltro(f); setLimite(10) }}>{f}</button>)}
          </div>
          <input type="search" aria-label="Cerca episodio" placeholder="Cerca per nome del file" value={cerca}
            onChange={e => { setCerca(e.target.value); setLimite(10) }}
            className="mt-3 w-full rounded-lg border border-theatre-800 bg-black/20 px-3 py-2 text-sm text-white" />
          {!carico && !errore && !righe.length && <p className="mt-3 text-sm text-zinc-400">Nessun episodio corrispondente nella tua videoteca.</p>}
          <ul className="divide-y divide-theatre-800 text-sm">
            {righe.slice(0,limite).map(r => <li key={r.indice} className="py-3">
              <p className="break-all font-medium text-zinc-100">{nomi[r.indice]}</p>
              {r.motivi.length > 0 && <p className="text-amber-300">{r.motivi.join(' · ')}</p>}
              <p className="text-zinc-400">
                {r.inizio && <>Sigla {formattaTempo(r.inizio.da)} – {formattaTempo(r.inizio.a)} </>}
                {r.finale && <>Coda {formattaTempo(r.finale.da)}</>}
              </p>
              {r.corretto && <p className="text-emerald-300">Correzione applicata alla {r.corrette?.map(c=>c==='inizio'?'sigla':'coda').join(' e alla ')}</p>}
            </li>)}
          </ul>
          {righe.length>limite && <button type="button" className="text-sm text-amber-300" onClick={()=>setLimite(n=>n+10)}>Mostra altri</button>}
        </div>}
      </>}
    </section>
  )
}
