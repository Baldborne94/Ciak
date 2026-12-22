import { useState } from 'react'
import SezioneSalute from './SezioneSalute'
import { logFailure } from '../lib/logFailure'
import type { VoceStreaming } from '../lib/streaming'

// «Righe di file spariti» nella Salute della videoteca: ciò che Ciak ricorda
// di file che non ci sono più (vedi righeOrfane). Non toglie niente dal disco,
// solo dal database: la videoteca si apre più in fretta, soprattutto da fuori
// casa. Si dimenticano tutte insieme, dopo una conferma, perché una per una,
// a migliaia, non le sceglierebbe nessuno.

function provenienza(id: string): string {
  if (id.startsWith('jf-')) return 'server di casa'
  if (id.startsWith('loc-')) return 'cartella del PC'
  return 'Google Drive di una volta'
}

export default function RigheDimenticabili({ orfane, dimentica, dimenticando }: { orfane: VoceStreaming[] | null; dimentica: () => Promise<void>; dimenticando: boolean }) {
  const [fatto, setFatto] = useState<string | null>(null)
  const [errore, setErrore] = useState<string | null>(null)
  const voci = orfane ?? []

  async function conferma() {
    const quante = voci.length
    if (!window.confirm(`Dimenticare ${quante === 1 ? 'la riga' : `le ${quante} righe`} di file che non ci sono più? I file sul disco non si toccano; se uno torna, Ciak lo riconosce di nuovo.`)) return
    setErrore(null)
    try {
      await dimentica()
      setFatto(quante === 1 ? 'Dimenticata una riga.' : `Dimenticate ${quante} righe.`)
    } catch (e) {
      logFailure('Righe di file spariti')(e)
      setErrore('Non sono riuscito a dimenticarle: riprova fra poco.')
    }
  }

  return (
    <SezioneSalute
      id="salute-righe"
      tono="occasione"
      icona="🧹"
      titolo="Righe di file spariti"
      spiegazione="Ciak ricorda il titolo di ogni file che ha visto passare, anche dopo che è stato spostato, rinominato o cancellato, e le scarica tutte a ogni apertura della videoteca. Quelle con un «visto», un punto di ripresa o un titolo scelto a mano restano."
      tuttoBene={fatto ?? 'Nessuna riga in più'}
      voci={voci}
      attesa={orfane === null ? 'Aspetto di aver letto tutta la videoteca…' : null}
      chiave={(v) => v.drive_file_id}
      sopra={
        voci.length > 0 || errore ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            {voci.length > 0 && (
              <button type="button" className="btn-primary px-3 py-1" disabled={dimenticando} onClick={() => void conferma()}>
                {dimenticando ? 'Dimentico…' : `🧹 Dimentica ${voci.length === 1 ? 'la riga' : `le ${voci.length} righe`}`}
              </button>
            )}
            {errore && (
              <span role="alert" className="text-amber-300">
                {errore}
              </span>
            )}
          </div>
        ) : null
      }
    >
      {(v) => (
        <span className="min-w-0">
          <span className="block truncate text-zinc-100">{v.nome_file ?? v.drive_file_id}</span>
          <span className="text-xs text-zinc-500">
            {[v.titolo, provenienza(v.drive_file_id)].filter(Boolean).join(' · ')}
          </span>
        </span>
      )}
    </SezioneSalute>
  )
}
