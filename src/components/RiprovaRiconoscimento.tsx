import { useState } from 'react'

// Fra i «da sistemare»: i file che TMDB non ha riconosciuto si cercano di
// nuovo tutti insieme, invece di premere ✎ su ognuno. Dopo aver copiato
// centinaia di film nuovi, o quando il catalogo non rispondeva mentre Ciak li
// cercava, la maggior parte si riconosce da sola. Dice com'è andata.
export default function RiprovaRiconoscimento({ quanti, riprovando, onRiprova }: { quanti: number; riprovando: boolean; onRiprova: () => Promise<number> }) {
  const [esito, setEsito] = useState<string | null>(null)
  if (quanti === 0 && !esito) return null
  async function riprova() {
    setEsito(null)
    try {
      const trovati = await onRiprova()
      setEsito(trovati === 0 ? 'Nessuno riconosciuto: per questi serve il ✎.' : trovati === 1 ? 'Riconosciuto 1 titolo.' : `Riconosciuti ${trovati} titoli.`)
    } catch {
      setEsito('Il catalogo non risponde: riprova fra poco.')
    }
  }
  return (
    <span className="mt-2 flex flex-wrap items-center gap-3">
      {quanti > 0 && (
        <button type="button" onClick={() => void riprova()} disabled={riprovando} className="btn-ghost px-3 py-1 text-sm">
          {riprovando ? 'Li cerco su TMDB…' : `🔎 Riprova a riconoscerli (${quanti})`}
        </button>
      )}
      {esito && (
        <span role="status" className="text-zinc-300">
          {esito}
        </span>
      )}
    </span>
  )
}
