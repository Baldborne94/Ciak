import { useRef, useState, type ReactNode } from 'react'
import { nomeLingua } from '../lib/sottotitoli'
import { spostamentoDaTesto, spostamentoInCampo, testoSpostamento } from '../lib/sceltaSottotitoli'

// Sotto il lettore: quali sottotitoli ci sono (o perché no), la scelta anche
// senza aprire il CC, e «Prova un altro» per una traccia fuori sincrono.
export default function RigaSottotitoli({
  testo,
  nomi,
  chiavi,
  scelto,
  onScegli,
  altri,
  onProvaAltro,
  sincronia = null,
}: {
  testo: string
  nomi: string[]
  // Una per traccia, per React: l'indirizzo della traccia.
  chiavi: string[]
  scelto: number
  onScegli: (indice: number) => void
  // Le tracce trovate online che hanno un altro candidato da provare.
  altri: { chiave: string; lingua: string | null }[]
  onProvaAltro: (chiave: string) => void
  // Con un sottotitolo in vista: quanto è spostato e come cambiarlo (passi di
  // un quarto di secondo, null per rimetterlo a zero). null se sono spenti.
  // `auto`: la sincronia automatica (SincronizzaDaSolo), accanto a G e H.
  // `onImposta`: uno spostamento scritto a mano, in secondi.
  sincronia?: { spostamento: number; onSposta: (passi: number | null) => void; onImposta?: (secondi: number) => void; auto?: ReactNode } | null
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <p className="text-zinc-300">💬 {testo}</p>
      {nomi.length > 0 && (
        <label className="flex items-center gap-2 text-zinc-400">
          Mostra
          <select
            value={scelto}
            onChange={(e) => onScegli(Number(e.target.value))}
            className="rounded-lg border border-theatre-700 bg-theatre-950 px-2 py-1 text-zinc-100"
          >
            <option value={-1}>Nessun sottotitolo</option>
            {nomi.map((nome, i) => (
              <option key={chiavi[i]} value={i}>
                {nome}
              </option>
            ))}
          </select>
        </label>
      )}
      {sincronia && (
        <span className="flex items-center gap-1 text-zinc-400">
          <button type="button" onClick={() => sincronia.onSposta(-1)} className="btn-ghost px-2 py-1" title="Tasto G">
            ◀ Sottotitoli prima
          </button>
          {sincronia.onImposta ? (
            <SpostamentoScritto spostamento={sincronia.spostamento} onImposta={sincronia.onImposta} />
          ) : (
            <span className="min-w-[7.5rem] text-center tabular-nums">{testoSpostamento(sincronia.spostamento)}</span>
          )}
          <button type="button" onClick={() => sincronia.onSposta(1)} className="btn-ghost px-2 py-1" title="Tasto H">
            Sottotitoli dopo ▶
          </button>
          {sincronia.spostamento !== 0 && (
            <button type="button" onClick={() => sincronia.onSposta(null)} className="btn-ghost px-2 py-1">
              Rimetti in sincrono
            </button>
          )}
          {sincronia.auto}
        </span>
      )}
      {altri.map((t) => (
        <button key={t.chiave} type="button" onClick={() => onProvaAltro(t.chiave)} className="btn-ghost px-3 py-1.5">
          {nomeLingua(t.lingua)} fuori sincrono? Prova un altro
        </button>
      ))}
    </div>
  )
}

// Quanto sono spostati, e toccandolo lo si scrive: «-30», «prima 30», «+1,5».
// Coi soli pulsanti, trenta secondi erano centoventi clic. Invio o uscire dal
// campo lo applica, Esc lo lascia com'era; un testo che non è un numero si
// dice sotto, senza toccare la sincronia.
function SpostamentoScritto({ spostamento, onImposta }: { spostamento: number; onImposta: (secondi: number) => void }) {
  const [testo, setTesto] = useState<string | null>(null)
  // Esc chiude il campo: l'uscita che ne segue non deve applicare ciò che c'era scritto.
  const annullato = useRef(false)
  const sbagliato = testo !== null && testo.trim() !== '' && spostamentoDaTesto(testo) === null
  const applica = () => {
    if (testo === null || annullato.current) return
    const secondi = testo.trim() === '' ? null : spostamentoDaTesto(testo)
    if (secondi !== null) onImposta(secondi)
    if (secondi !== null || testo.trim() === '') setTesto(null)
  }
  if (testo === null) {
    return (
      <button
        type="button"
        onClick={() => {
          annullato.current = false
          setTesto(spostamentoInCampo(spostamento))
        }}
        title="Scrivi di quanto spostarli"
        aria-label={`Spostamento dei sottotitoli: ${testoSpostamento(spostamento)}. Scrivilo`}
        className="min-w-[7.5rem] rounded-lg px-2 py-1 text-center tabular-nums underline decoration-dotted underline-offset-4 hover:bg-theatre-800 hover:text-zinc-100"
      >
        {testoSpostamento(spostamento)} ✎
      </button>
    )
  }
  return (
    <span className="relative">
      <input
        autoFocus
        value={testo}
        onChange={(e) => setTesto(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={applica}
        onKeyDown={(e) => {
          if (e.key === 'Enter') applica()
          if (e.key === 'Escape') {
            e.stopPropagation()
            annullato.current = true
            setTesto(null)
          }
        }}
        inputMode="decimal"
        aria-label="Spostamento dei sottotitoli in secondi (meno vuol dire prima)"
        aria-invalid={sbagliato || undefined}
        aria-describedby="spostamento-aiuto"
        placeholder="-30 o +1,5"
        className={`w-28 rounded-lg border bg-theatre-950 px-2 py-1 text-center tabular-nums text-zinc-100 ${sbagliato ? 'border-curtain' : 'border-theatre-700'}`}
      />
      <span id="spostamento-aiuto" className="absolute left-0 top-full z-10 mt-1 whitespace-nowrap text-xs text-zinc-500">
        {sbagliato ? 'Scrivi un numero di secondi, es. -30 o +1,5' : 'secondi · meno = prima · Invio'}
      </span>
    </span>
  )
}
