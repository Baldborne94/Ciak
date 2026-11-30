import type { ReactNode } from 'react'
import { nomeLingua } from '../lib/sottotitoli'
import { testoSpostamento } from '../lib/sceltaSottotitoli'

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
  sincronia?: { spostamento: number; onSposta: (passi: number | null) => void; auto?: ReactNode } | null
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
          <span className="min-w-[7.5rem] text-center tabular-nums">{testoSpostamento(sincronia.spostamento)}</span>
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
