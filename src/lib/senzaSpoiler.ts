import { epKey } from './episodes'
import type { Episode } from './types'

// Modalità senza spoiler: la trama e il fotogramma di un episodio non ancora
// visto raccontano proprio ciò che si vuole scoprire guardandolo. Si nascondono
// finché non li si chiede, uno per uno.
//
// Un episodio è nascosto se la modalità è accesa, non è visto, non è già stato
// rivelato a mano, e ha davvero qualcosa da nascondere: senza trama né
// fotogramma un «Mostra la trama» sarebbe un pulsante che non mostra niente.
//
// `visti` e `rivelati` usano la chiave di `epKey` («stagione-episodio»): la
// stessa del resto della sezione, così un episodio rivelato resta rivelato
// tornando alla sua stagione.
export function episodiNascosti(
  episodi: Pick<Episode, 'episodeNumber' | 'overview' | 'stillPath'>[],
  stagione: number,
  { attivo, visti, rivelati }: { attivo: boolean; visti: ReadonlySet<string>; rivelati: ReadonlySet<string> },
): Set<number> {
  const nascosti = new Set<number>()
  if (!attivo) return nascosti
  for (const e of episodi) {
    const chiave = epKey(stagione, e.episodeNumber)
    if (visti.has(chiave) || rivelati.has(chiave)) continue
    if (!e.overview && !e.stillPath) continue
    nascosti.add(e.episodeNumber)
  }
  return nascosti
}
