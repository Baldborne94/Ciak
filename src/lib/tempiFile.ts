import type { Capitolo } from './capitoli'
import type { SigleEpisodio } from './theIntroDb'

export type IndiceFile = SigleEpisodio & {
  durata: number
  fonti?: { inizio: string | null; finale: string | null }
}

// Un capitolo numerato non indica la fine della storia. Per l'apertura
// serve anche un confine successivo: mai inventare una durata.
const apertura = /^(opening( credits| theme)?|intro|op|sigla( iniziale)?|titoli di testa)(\s*\d+)?$/i
const chiusura = /^(ending( credits| theme)?|end credits|credits|ed|outro|sigla finale|titoli di coda)(\s*\d+)?$/i

export function tempiFile(d: number, capitoli: Capitolo[], indice: IndiceFile | null, online?: SigleEpisodio | null): SigleEpisodio {
  const copia = indice && Math.abs(indice.durata - d) <= 1 ? indice : null
  const valida = (s: SigleEpisodio['inizio']) => s && Number.isFinite(s.da) && s.da >= 0 &&
    Number.isFinite(s.a) && s.da < d / 2 && s.a < d && s.a - s.da >= 4 && s.a - s.da <= 240 ? s : null
  const coda = (da?: number) => da !== undefined && Number.isFinite(da) &&
    da >= Math.max(d * 0.65, d - 600) && da < d - 2 ? { da } : null
  const i = capitoli.findIndex(c => apertura.test(c.nome.trim()))
  const dopo = i >= 0 ? capitoli[i+1] : null
  const inizio = dopo && valida({ da: capitoli[i].inizio, a: dopo.inizio })
  const finale = capitoli.find(c => chiusura.test(c.nome.trim()) && coda(c.inizio))
  const audio = valida(copia?.inizio ?? null)
  const esterna = valida(online?.inizio ?? null)
  // La musica comune può interrompersi a metà sigla (Chainsaw Man).
  // Completiamo solo se gli attacchi coincidono, mai fra edizioni diverse.
  const parziale = copia?.fonti?.inizio === 'audio' && audio && esterna &&
    Math.abs(audio.da - esterna.da) <= 2 && esterna.a > audio.a + 5 && esterna.a <= audio.a + 60
  return {
    inizio: inizio || (parziale ? esterna : audio) || esterna,
    finale: coda(finale?.inizio) ?? coda(copia?.finale?.da) ?? coda(online?.finale?.da),
  }
}
