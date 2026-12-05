import type { Vicino } from '../lib/useViciniNelLettore'

// Nella barra del lettore, gli episodi accanto, sempre a portata: non solo «il
// prossimo» a fine episodio, ma anche tornare a quello prima. In una maratona
// (una saga, una raccolta di corti) gli stessi pulsanti vanno al film accanto.
const nome = (v: Vicino) => (v.tipo === 'film' ? 'Film' : 'Episodio')

export default function PulsantiEpisodi({
  precedente,
  prossimo,
  onPrecedente,
  onProssimo,
}: {
  precedente: Vicino | null
  prossimo: Vicino | null
  onPrecedente: () => void
  onProssimo: () => void
}) {
  return (
    <>
      {precedente && (
        <button
          type="button"
          onClick={onPrecedente}
          aria-label={`${nome(precedente)} precedente: ${precedente.etichetta}`}
          title={`${nome(precedente)} precedente (${precedente.etichetta}) · P`}
          className="rounded-md px-2 py-1 text-zinc-100 transition hover:bg-white/10"
        >
          ⏮
        </button>
      )}
      {prossimo && (
        <button
          type="button"
          onClick={onProssimo}
          aria-label={`${nome(prossimo)} successivo: ${prossimo.etichetta}`}
          title={`${nome(prossimo)} successivo (${prossimo.etichetta}) · N`}
          className="rounded-md px-2 py-1 text-zinc-100 transition hover:bg-white/10"
        >
          ⏭
        </button>
      )}
    </>
  )
}
